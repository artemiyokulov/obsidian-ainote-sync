import { NOTE_TYPE_RICH } from './types';

const PAGE_RE = /^#{1,2} 第(\d+)页[ \t]*$/gm;
const HW_OCR_RE = /^# 手写OCR[ \t]*$/m;
const PAGE_META_RE = /^---[ \t]*\n(?:[A-Za-z_][\w]*:[^\n]*\n)+---[ \t]*\n?/gms;

function cleanPage(text: string): string {
	text = text.replace(PAGE_META_RE, '');
	const lines: string[] = [];
	for (const line of text.split('\n')) {
		const match = line.match(/^(#{1,6})\s+(.*)$/);
		if (match) {
			const hashes = '#'.repeat(Math.min(match[1].length + 3, 6));
			lines.push(`${hashes} ${match[2]}`);
		} else {
			lines.push(line.trimEnd());
		}
	}
	let out = lines.join('\n');
	out = out.replace(/\n{3,}/g, '\n\n');
	return out.trim();
}

export interface PageInfo {
	pageNo: number | null;
	text: string;
}

export function splitApiContent(content: string): { main: string; pages: PageInfo[] } {
	const text = content.replace(/\r\n/g, '\n');
	const hwMatch = text.match(HW_OCR_RE);
	let main: string;
	let hwPart: string;
	
	if (hwMatch && hwMatch.index !== undefined) {
		main = text.substring(0, hwMatch.index);
		hwPart = text.substring(hwMatch.index + hwMatch[0].length);
	} else {
		PAGE_RE.lastIndex = 0;
		const pageMatch = PAGE_RE.exec(text);
		if (pageMatch && pageMatch.index !== undefined) {
			main = text.substring(0, pageMatch.index);
			hwPart = text.substring(pageMatch.index);
		} else {
			main = text;
			hwPart = '';
		}
	}

	const pages: PageInfo[] = [];
	if (hwPart.trim()) {
		PAGE_RE.lastIndex = 0;
		const matches: RegExpExecArray[] = [];
		let match: RegExpExecArray | null;
		while ((match = PAGE_RE.exec(hwPart)) !== null) {
			matches.push(match);
		}
		
		if (matches.length > 0) {
			if (matches[0].index > 0) {
				const prefix = hwPart.substring(0, matches[0].index).trim();
				if (prefix) {
					pages.push({ pageNo: null, text: cleanPage(prefix) });
				}
			}
			
			for (let i = 0; i < matches.length; i++) {
				const match = matches[i];
				const pageNo = parseInt(match[1], 10);
				const start = match.index + match[0].length;
				const end = i + 1 < matches.length ? matches[i + 1].index : hwPart.length;
				const pageText = cleanPage(hwPart.substring(start, end));
				if (pageText) {
					pages.push({ pageNo, text: pageText });
				}
			}
		} else {
			const cleaned = cleanPage(hwPart);
			if (cleaned) {
				pages.push({ pageNo: null, text: cleaned });
			}
		}
	}

	return { main: main.trim(), pages };
}

function looksLikeHtml(text: string): boolean {
	return /<(p|div|br|h[1-6]|ul|ol|li|span|strong|b|em|img|table|a)\b[^>]*>/i.test(text);
}

class Html2Md {
	private out: string[] = [];
	private lists: Array<[string, number]> = [];
	private href: string | null = null;
	private blockText: number[] = [];
	private readonly BLOCK = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'blockquote', 'table', 'tr', 'pre']);
	private readonly HEAD = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

	private text(): string {
		return this.out.join('');
	}

	private newline(): void {
		if (this.out.length && !this.text().endsWith('\n')) {
			this.out.push('\n');
		}
	}

	private blankline(): void {
		const t = this.text();
		if (t && !t.endsWith('\n\n')) {
			this.out.push(t.endsWith('\n') ? '\n' : '\n\n');
		}
	}

	handleStartTag(tag: string, attrs: Record<string, string>): void {
		if (this.HEAD.has(tag)) {
			this.newline();
			const level = parseInt(tag[1], 10);
			this.out.push('#'.repeat(level) + ' ');
		} else if (this.BLOCK.has(tag)) {
			this.newline();
			this.blockText.push(this.out.length);
		} else if (tag === 'br') {
			this.out.push('\n');
		} else if (tag === 'strong' || tag === 'b') {
			this.out.push('**');
		} else if (tag === 'em' || tag === 'i') {
			this.out.push('*');
		} else if (tag === 's' || tag === 'del' || tag === 'strike') {
			this.out.push('~~');
		} else if (tag === 'code') {
			this.out.push('`');
		} else if (tag === 'ul' || tag === 'ol') {
			this.newline();
			if (this.lists.length === 0) {
				this.blankline();
			}
			this.lists.push([tag, 0]);
		} else if (tag === 'li') {
			this.newline();
			const depth = Math.max(this.lists.length - 1, 0);
			if (this.lists.length && this.lists[this.lists.length - 1][0] === 'ol') {
				this.lists[this.lists.length - 1][1]++;
				this.out.push('    '.repeat(depth) + `${this.lists[this.lists.length - 1][1]}. `);
			} else {
				this.out.push('    '.repeat(depth) + '- ');
			}
		} else if (tag === 'a') {
			this.href = attrs.href || null;
			this.out.push('[');
		} else if (tag === 'img') {
			this.out.push(`![${attrs.alt || ''}](${attrs.src || ''})`);
		} else if (tag === 'td' || tag === 'th') {
			this.out.push(' | ');
		} else if (tag === 'hr') {
			this.newline();
			this.out.push('---\n');
		}
	}

	handleEndTag(tag: string): void {
		if (tag === 'strong' || tag === 'b') {
			this.out.push('**');
		} else if (tag === 'em' || tag === 'i') {
			this.out.push('*');
		} else if (tag === 's' || tag === 'del' || tag === 'strike') {
			this.out.push('~~');
		} else if (tag === 'code') {
			this.out.push('`');
		} else if (tag === 'ul' || tag === 'ol') {
			if (this.lists.length) {
				this.lists.pop();
			}
			this.newline();
			if (this.lists.length === 0) {
				this.blankline();
			}
		} else if (tag === 'a') {
			this.out.push(`](${this.href || ''})`);
			this.href = null;
		} else if (this.BLOCK.has(tag)) {
			const begin = this.blockText.pop();
			if (begin !== undefined) {
				const inner = this.out.slice(begin).join('');
				if (!inner.trim()) {
					this.out.splice(begin, this.out.length - begin, '\n');
				} else {
					this.newline();
				}
			}
		} else if (this.HEAD.has(tag) || tag === 'li') {
			this.newline();
		}
	}

	handleData(data: string): void {
		if (data.trim() || (this.out.length && !this.text().endsWith('\n'))) {
			this.out.push(data);
		}
	}

	getMarkdown(): string {
		let md = this.out.join('').replace(/\u00a0/g, ' ');
		md = md.replace(/[ \t]+\n/g, '\n');
		md = md.replace(/\n{3,}/g, '\n\n');
		return md.replace(/^\n+|\n+$/g, '') + '\n';
	}
}

function simpleHtmlParse(html: string): Html2Md {
	const parser = new Html2Md();
	const tagRe = /<\/?([a-z][a-z0-9]*)\b([^>]*)>/gi;
	let lastIndex = 0;
	
	for (const match of html.matchAll(tagRe)) {
		if (match.index! > lastIndex) {
			parser.handleData(html.substring(lastIndex, match.index));
		}
		
		const tagName = match[1].toLowerCase();
		const isClosing = match[0][1] === '/';
		
		if (isClosing) {
			parser.handleEndTag(tagName);
		} else {
			const attrs: Record<string, string> = {};
			const attrStr = match[2];
			const attrRe = /([a-z][a-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*))/gi;
			for (const attrMatch of attrStr.matchAll(attrRe)) {
				attrs[attrMatch[1].toLowerCase()] = attrMatch[2] || attrMatch[3] || attrMatch[4] || '';
			}
			parser.handleStartTag(tagName, attrs);
		}
		
		lastIndex = match.index! + match[0].length;
	}
	
	if (lastIndex < html.length) {
		parser.handleData(html.substring(lastIndex));
	}
	
	return parser;
}

export function toMarkdown(text: string): string {
	if (!looksLikeHtml(text)) {
		return text;
	}
	const parser = simpleHtmlParse(text);
	return parser.getMarkdown();
}

export function looksWhitespaceStripped(text: string): boolean {
	const t = text.trim();
	return t.length >= 40 && !/\s/.test(t);
}

export interface NoteBody {
	body: string;
	ctype: string;
	body_source: string;
	api_content_empty: boolean;
}

export function getBody(content: string, ctype: string, item: { name?: string; summary?: string }): NoteBody {
	const { main, pages } = splitApiContent(content);
	const mainMd = main ? toMarkdown(main).trim() : '';
	
	const sections: string[] = [];
	const summary = (item.summary || '').trim();
	if (summary) {
		sections.push('## Заметка\n\n' + summary);
	}
	
	if (pages.length > 0) {
		const hw = ['## Рукописный ввод'];
		for (const page of pages) {
			hw.push((page.pageNo ? `### Страница ${page.pageNo}\n\n` : '') + page.text);
		}
		sections.push(hw.join('\n\n'));
	}
	
	if (mainMd) {
		const title = ctype === NOTE_TYPE_RICH ? '## Текст заметки' : '## Транскрипция';
		sections.push(title + '\n\n' + mainMd);
	}
	
	const body = sections.length > 0 ? sections.join('\n\n') + '\n' : '';
	return {
		body,
		ctype,
		body_source: 'api',
		api_content_empty: !content.trim()
	};
}

export function render(
	item: { id: string; name?: string; createTime?: number; updateTime?: number },
	folder: string,
	body: string,
	contentType: string,
	pending: boolean
): string {
	const fm = [
		'---',
		'source: ainote',
		`ainote_id: ${yq(item.id)}`,
		`ainote_title: ${yq(item.name)}`,
		`created: ${isoLocal(item.createTime)}`,
		`updated: ${isoLocal(item.updateTime)}`,
		`ainote_folder: ${yq(folder)}`,
		`ainote_type: ${yq(contentType)}`,
		'---',
		''
	];
	
	let text = fm.join('\n');
	if (pending) {
		text += '> [!note] AINOTE API returned no body text for this note yet; the bridge will refresh this file when it becomes available.\n\n';
	}
	text += body.endsWith('\n') ? body : body + '\n';
	return text;
}

function yq(v: any): string {
	return JSON.stringify(v === null || v === undefined ? '' : String(v));
}

function isoLocal(ms: number | null | undefined): string {
	if (!ms) return '';
	const date = new Date(ms);
	return date.toISOString().replace(/\.\d{3}Z$/, '+03:00');
}
