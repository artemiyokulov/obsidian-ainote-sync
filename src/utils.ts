import { TFile, Vault } from 'obsidian';
import * as crypto from 'crypto';

export function nowMs(): number {
	return Date.now();
}

export function isoMsk(ms: number | null | undefined): string {
	if (!ms) return '';
	const date = new Date(ms);
	return date.toISOString().replace(/\.\d{3}Z$/, '+03:00');
}

export function sanitize(name: string | null | undefined, maxlen: number = 100): string {
	let s = String(name || '');
	s = s.replace(/[\x00-\x1f\x7f]/g, ' ');
	s = s.replace(/[\\/:]/g, '-');
	s = s.replace(/[*?"<>|]/g, '');
	s = s.replace(/[#^\[\]]/g, '');
	s = s.replace(/\s+/g, ' ').trim().replace(/^[.\- ]+|[.\- ]+$/g, '');
	s = s.substring(0, maxlen).replace(/[.\- ]+$/, '');
	return s || 'Без названия';
}

export function sanitizeFolder(name: string): string {
	const s = sanitize(name, 80);
	return (s === '.' || s === '..') ? 'Без названия' : s;
}

export function folderSegments(v: string | string[]): string[] {
	if (typeof v === 'string') {
		v = v.split('/');
	}
	return v.filter(x => String(x).trim()).map(x => String(x));
}

export function folderLabel(segments: string[]): string {
	return segments.join('/');
}

export function targetDirRel(targetSubdir: string, segments: string[]): string {
	const parts = [targetSubdir, ...segments.map(sanitizeFolder)];
	return parts.join('/');
}

export function sha256(text: string): string {
	try {
		return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
	} catch {
		// Fallback for environments where crypto is not available
		return '';
	}
}

export async function uniquePath(
	vault: Vault,
	targetDir: string,
	stem: string,
	taken: Set<string>
): Promise<string> {
	let cand = `${targetDir}/${stem}.md`;
	let n = 2;
	while (await vault.adapter.exists(cand) || taken.has(cand)) {
		cand = `${targetDir}/${stem} (${n}).md`;
		n++;
	}
	return cand;
}

export async function atomicWrite(vault: Vault, path: string, text: string): Promise<number> {
	const existing = vault.getAbstractFileByPath(path);
	if (existing instanceof TFile) {
		await vault.modify(existing, text);
	} else {
		await vault.create(path, text);
	}
	const stat = await vault.adapter.stat(path);
	return stat?.mtime || 0;
}

export async function pruneEmptyDirs(vault: Vault, targetSubdir: string, relDir: string): Promise<void> {
	const root = targetSubdir;
	let d = relDir;
	while (d.startsWith(root + '/')) {
		try {
			const list = await vault.adapter.list(d);
			if (list.files.length === 0 && list.folders.length === 0) {
				await vault.adapter.rmdir(d, false);
			} else {
				break;
			}
		} catch {
			break;
		}
		const parent = d.substring(0, d.lastIndexOf('/'));
		if (parent === d) break;
		d = parent;
	}
}

export function yq(v: any): string {
	return JSON.stringify(v === null || v === undefined ? '' : String(v));
}
