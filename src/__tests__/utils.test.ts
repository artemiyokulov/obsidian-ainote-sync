// Mock obsidian module
jest.mock('obsidian', () => ({}), { virtual: true });

import { sanitize, sanitizeFolder, folderSegments, folderLabel, targetDirRel } from '../utils';

describe('sanitize', () => {
	it('should sanitize basic names', () => {
		expect(sanitize('Встреча с клиентом')).toBe('Встреча с клиентом');
		expect(sanitize('файл/с/слешами')).toBe('файл-с-слешами');
		expect(sanitize('файл:двоеточие')).toBe('файл-двоеточие');
	});

	it('should remove invalid characters', () => {
		expect(sanitize('файл*с?звёздами')).toBe('файлсзвёздами');
		expect(sanitize('файл<>|quote"')).toBe('файлquote');
	});

	it('should remove control characters', () => {
		expect(sanitize('текст\x00\x1f\x7f')).toBe('текст');
	});

	it('should collapse whitespace', () => {
		expect(sanitize('много   пробелов')).toBe('много пробелов');
		expect(sanitize('  начало и конец  ')).toBe('начало и конец');
	});

	it('should trim dots and dashes', () => {
		expect(sanitize('...точки...')).toBe('точки');
		expect(sanitize('---тире---')).toBe('тире');
	});

	it('should respect maxlen', () => {
		const long = 'а'.repeat(150);
		expect(sanitize(long, 100).length).toBeLessThanOrEqual(100);
	});

	it('should return default for empty names', () => {
		expect(sanitize('')).toBe('Без названия');
		expect(sanitize(null)).toBe('Без названия');
		expect(sanitize('   ')).toBe('Без названия');
	});
});

describe('sanitizeFolder', () => {
	it('should sanitize folder names', () => {
		expect(sanitizeFolder('Работа/Проекты')).toBe('Работа-Проекты');
	});

	it('should reject dot folders', () => {
		expect(sanitizeFolder('.')).toBe('Без названия');
		expect(sanitizeFolder('..')).toBe('Без названия');
	});
});

describe('folderSegments', () => {
	it('should split string paths', () => {
		expect(folderSegments('a/b/c')).toEqual(['a', 'b', 'c']);
		expect(folderSegments('single')).toEqual(['single']);
	});

	it('should handle array input', () => {
		expect(folderSegments(['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
	});

	it('should filter empty segments', () => {
		expect(folderSegments(['a', '', 'b'])).toEqual(['a', 'b']);
		expect(folderSegments('a//b')).toEqual(['a', 'b']);
	});

	it('should handle empty input', () => {
		expect(folderSegments('')).toEqual([]);
		expect(folderSegments([])).toEqual([]);
	});
});

describe('folderLabel', () => {
	it('should join segments with slashes', () => {
		expect(folderLabel(['a', 'b', 'c'])).toBe('a/b/c');
		expect(folderLabel(['single'])).toBe('single');
		expect(folderLabel([])).toBe('');
	});
});

describe('targetDirRel', () => {
	it('should build nested folder paths', () => {
		expect(targetDirRel('Inbox/AINOTE', ['x5', 'meetings']))
			.toBe('Inbox/AINOTE/x5/meetings');
	});

	it('should sanitize folder names', () => {
		expect(targetDirRel('Inbox/AINOTE', ['Проект: "A/B"', '..', '  ']))
			.toBe('Inbox/AINOTE/Проект- A-B/Без названия/Без названия');
	});

	it('should handle empty segments', () => {
		expect(targetDirRel('Inbox/AINOTE', []))
			.toBe('Inbox/AINOTE');
	});
});
