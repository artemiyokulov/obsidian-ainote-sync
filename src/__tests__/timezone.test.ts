// Mock obsidian module
jest.mock('obsidian', () => ({}), { virtual: true });

import { isoLocal } from '../utils';

describe('isoLocal timezone handling', () => {
	it('should produce ISO timestamp with local timezone offset', () => {
		const ms = 1700000000000; // 2023-11-14 22:13:20 UTC
		const result = isoLocal(ms);
		
		// Should be in format YYYY-MM-DDTHH:MM:SS±HH:MM
		expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
		
		// Time portion should match local time, not UTC
		const date = new Date(ms);
		const hours = String(date.getHours()).padStart(2, '0');
		const minutes = String(date.getMinutes()).padStart(2, '0');
		expect(result).toContain(`${hours}:${minutes}`);
		
		// Should NOT be UTC time with wrong offset
		expect(result).not.toBe('2023-11-14T22:13:20+03:00');
	});

	it('should use system timezone offset, not hardcoded MSK', () => {
		const ms = 1700000000000;
		const result = isoLocal(ms);
		
		const date = new Date(ms);
		const offset = -date.getTimezoneOffset();
		const offsetHours = Math.floor(Math.abs(offset) / 60);
		const offsetMinutes = Math.abs(offset) % 60;
		const offsetSign = offset >= 0 ? '+' : '-';
		const expectedOffset = `${offsetSign}${String(offsetHours).padStart(2, '0')}:${String(offsetMinutes).padStart(2, '0')}`;
		
		expect(result).toContain(expectedOffset);
	});

	it('should handle null/undefined', () => {
		expect(isoLocal(null)).toBe('');
		expect(isoLocal(undefined)).toBe('');
		expect(isoLocal(0)).toBe('');
	});
});
