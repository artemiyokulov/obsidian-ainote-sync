import { splitApiContent, toMarkdown, getBody, render } from '../markdown';

describe('splitApiContent', () => {
	it('should split transcript and pages', () => {
		const content = 'транскрипт A\n\n# 第1页\n\nстраница 1\n\n# 第2页\n\nстраница 2';
		const result = splitApiContent(content);
		expect(result.main).toBe('транскрипт A');
		expect(result.pages).toHaveLength(2);
		expect(result.pages[0].pageNo).toBe(1);
		expect(result.pages[0].text).toBe('страница 1');
		expect(result.pages[1].pageNo).toBe(2);
		expect(result.pages[1].text).toBe('страница 2');
	});

	it('should handle handwriting OCR marker', () => {
		const content = 'транскрипт\n\n# 手写OCR\n\n## 第1页\n\nтекст';
		const result = splitApiContent(content);
		expect(result.main).toBe('транскрипт');
		expect(result.pages).toHaveLength(1);
		expect(result.pages[0].pageNo).toBe(1);
	});

	it('should handle no pages', () => {
		const content = 'только транскрипт';
		const result = splitApiContent(content);
		expect(result.main).toBe('только транскрипт');
		expect(result.pages).toHaveLength(0);
	});

	it('should clean page metadata', () => {
		const content = '# 第1页\n\n---\nversion: 1\nupdateSN: 123\n---\n\nтекст страницы';
		const result = splitApiContent(content);
		expect(result.pages[0].text).toBe('текст страницы');
		expect(result.pages[0].text).not.toContain('version');
	});
});

describe('toMarkdown', () => {
	it('should convert simple HTML to markdown', () => {
		const html = '<p>Hello <strong>world</strong></p>';
		const md = toMarkdown(html);
		expect(md).toContain('Hello **world**');
	});

	it('should convert lists', () => {
		const html = '<ul><li>Item 1</li><li>Item 2</li></ul>';
		const md = toMarkdown(html);
		expect(md).toContain('- Item 1');
		expect(md).toContain('- Item 2');
	});

	it('should handle headings', () => {
		const html = '<h1>Title</h1><h2>Subtitle</h2>';
		const md = toMarkdown(html);
		expect(md).toContain('# Title');
		expect(md).toContain('## Subtitle');
	});

	it('should handle links', () => {
		const html = '<a href="https://example.com">Link</a>';
		const md = toMarkdown(html);
		expect(md).toContain('[Link](https://example.com)');
	});

	it('should leave non-HTML text as-is', () => {
		const text = 'Plain text without HTML';
		const md = toMarkdown(text);
		expect(md).toBe(text);
	});

	it('should handle empty paragraphs as blank lines', () => {
		const html = '<p>First</p><p></p><p>Second</p>';
		const md = toMarkdown(html);
		expect(md).toContain('First');
		expect(md).toContain('Second');
	});
});

describe('getBody', () => {
	it('should build sectioned markdown with summary and transcript', () => {
		const item = { name: 'Встреча', summary: 'Итоги встречи' };
		const content = 'полный транскрипт разговора';
		const result = getBody(content, '20', item);
		
		expect(result.body).toContain('## Заметка');
		expect(result.body).toContain('Итоги встречи');
		expect(result.body).toContain('## Транскрипция');
		expect(result.body).toContain('полный транскрипт разговора');
	});

	it('should include handwriting section', () => {
		const item = { name: 'Запись', summary: '' };
		const content = 'транскрипт\n\n# 第1页\n\nрукописный текст';
		const result = getBody(content, '20', item);
		
		expect(result.body).toContain('## Рукописный ввод');
		expect(result.body).toContain('### Страница 1');
		expect(result.body).toContain('рукописный текст');
	});

	it('should use "Текст заметки" for rich notes', () => {
		const item = { name: 'Заметка', summary: '' };
		const content = 'текст заметки';
		const result = getBody(content, '10', item);
		
		expect(result.body).toContain('## Текст заметки');
		expect(result.ctype).toBe('10');
	});

	it('should handle empty content', () => {
		const item = { name: 'Пустая', summary: 'только саммари' };
		const content = '';
		const result = getBody(content, '20', item);
		
		expect(result.body).toContain('## Заметка');
		expect(result.body).toContain('только саммари');
		expect(result.api_content_empty).toBe(true);
	});
});

describe('render', () => {
	it('should render note with frontmatter', () => {
		const item = {
			id: 'note123',
			name: 'Тестовая заметка',
			createTime: 1000000000000,
			updateTime: 1000000010000
		};
		const folder = 'Работа/Проекты';
		const body = '## Заметка\n\nСодержимое';
		
		const result = render(item, folder, body, '20', false);
		
		expect(result).toContain('---');
		expect(result).toContain('source: ainote');
		expect(result).toContain('ainote_id: "note123"');
		expect(result).toContain('ainote_title: "Тестовая заметка"');
		expect(result).toContain('ainote_folder: "Работа/Проекты"');
		expect(result).toContain('ainote_type: "20"');
		expect(result).toContain('## Заметка');
	});

	it('should add pending notice when content is empty', () => {
		const item = {
			id: 'note456',
			name: 'Пустая',
			createTime: 1000000000000,
			updateTime: 1000000000000
		};
		const result = render(item, '', '', '20', true);
		
		expect(result).toContain('> [!note] AINOTE API returned no body text');
	});
});
