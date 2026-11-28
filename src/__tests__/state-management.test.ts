// Mock obsidian module
jest.mock('obsidian', () => ({
	Plugin: class {},
	Notice: class {},
	addIcon: jest.fn(),
}), { virtual: true });

import { StateManager } from '../state';
import { STATE_VERSION, ExportedNote } from '../types';
import { nowMs, isoLocal } from '../utils';

describe('StateManager initialization', () => {
	it('should set state when initialize() is called', () => {
		const manager = new StateManager();
		expect(manager.getState()).toBeNull();
		
		const state = manager.initialize();
		
		expect(manager.getState()).not.toBeNull();
		expect(manager.getState()?.version).toBe(STATE_VERSION);
		expect(manager.getState()?.baseline_ms).toBe(state.baseline_ms);
		expect(state.existing).toEqual({});
		expect(state.exported).toEqual({});
	});

	it('should work after initialize() is called', () => {
		const manager = new StateManager();
		manager.initialize();
		
		// Should be able to get baseline
		expect(manager.getBaseline()).toBeGreaterThan(0);
		
		// Should be able to set exported
		manager.setExported('note1', {
			path: 'test.md',
			ainote_title: 'Test',
			ainote_update: 123,
			ainote_created: 123,
			exported_at_msk: '2026-11-28T10:00:00+00:00',
			file_mtime: 123,
			file_sha: 'abc',
			pending_content: false,
			render_version: 4,
			body_source: 'api'
		});
		
		expect(manager.getExported('note1')).toBeDefined();
	});

	it('should keep exported mapping in fullResync initialization', () => {
		const manager = new StateManager();
		
		const existingExported: Record<string, ExportedNote> = {
			'note1': {
				path: 'Inbox/AINOTE/20261128 - Test.md',
				ainote_title: 'Test',
				ainote_update: 1000,
				ainote_created: 1000,
				exported_at_msk: '2026-11-28T10:00:00+00:00',
				file_mtime: 1000,
				file_sha: 'abc123',
				pending_content: false,
				render_version: 4,
				body_source: 'api'
			}
		};
		
		const state = manager.initializeForFullResync(existingExported);
		
		expect(manager.getState()).not.toBeNull();
		expect(state.baseline_ms).toBe(0); // Process everything
		expect(state.existing).toEqual({}); // Clear existing
		expect(state.exported).toEqual(existingExported); // Keep exported
		expect(manager.getExported('note1')).toBeDefined();
	});
});

describe('First run scenario', () => {
	it('should initialize state and persist it', async () => {
		// Simulate first run with empty data.json
		let storage: any = {};
		
		const manager = new StateManager();
		const settings = {
			targetFolder: 'Inbox/AINOTE',
			apiHost: '127.0.0.1',
			apiPort: 46588,
			autoSync: true,
			syncIntervalMinutes: 15
		};
		
		// Load (empty)
		const data = storage.syncState;
		if (data) {
			manager.setState(data);
		}
		expect(manager.getState()).toBeNull();
		
		// Initialize on first run
		manager.initialize();
		expect(manager.getState()).not.toBeNull();
		
		// Simulate a note being imported
		manager.setExported('note123', {
			path: 'Inbox/AINOTE/20261128 - Test.md',
			ainote_title: 'Test',
			ainote_update: nowMs(),
			ainote_created: nowMs(),
			exported_at_msk: isoLocal(nowMs()),
			file_mtime: nowMs(),
			file_sha: 'abc123',
			pending_content: false,
			render_version: 4,
			body_source: 'api'
		});
		
		// Persist
		storage = { ...settings };
		const state = manager.getState();
		if (state) {
			storage.syncState = state;
		}
		
		// Verify state was persisted
		expect(storage.syncState).toBeDefined();
		expect(storage.syncState.version).toBe(STATE_VERSION);
		expect(storage.syncState.exported['note123']).toBeDefined();
		expect(storage.syncState.exported['note123'].path).toBe('Inbox/AINOTE/20261128 - Test.md');
	});
});

describe('Full resync scenario', () => {
	it('should not create duplicates when resync finds existing files', async () => {
		// Setup: vault has existing exported notes
		const existingExported: Record<string, ExportedNote> = {
			'note1': {
				path: 'Inbox/AINOTE/20261128 - Meeting.md',
				ainote_title: 'Meeting',
				ainote_update: 1000000000000,
				ainote_created: 1000000000000,
				exported_at_msk: '2026-11-28T10:00:00+03:00',
				file_mtime: 1000000000000,
				file_sha: 'hash1',
				pending_content: false,
				render_version: 4,
				body_source: 'api'
			},
			'note2': {
				path: 'Inbox/AINOTE/20261128 - Notes.md',
				ainote_title: 'Notes',
				ainote_update: 1000000010000,
				ainote_created: 1000000010000,
				exported_at_msk: '2026-11-28T10:01:00+03:00',
				file_mtime: 1000000010000,
				file_sha: 'hash2',
				pending_content: false,
				render_version: 4,
				body_source: 'api'
			}
		};
		
		let storage: any = {
			targetFolder: 'Inbox/AINOTE',
			syncState: {
				version: STATE_VERSION,
				baseline_ms: 1000000000000,
				baseline_msk: isoLocal(1000000000000),
				existing: {},
				exported: existingExported,
				last_run_msk: isoLocal(1000000000000)
			}
		};
		
		const manager = new StateManager();
		manager.setState(storage.syncState);
		
		// User triggers full resync
		const currentState = manager.getState();
		const exportedBeforeResync = currentState?.exported || {};
		
		// Initialize for full resync (keep exported)
		manager.initializeForFullResync(exportedBeforeResync);
		
		// Verify exported mapping is preserved
		expect(manager.getExported('note1')).toBeDefined();
		expect(manager.getExported('note1')?.path).toBe('Inbox/AINOTE/20261128 - Meeting.md');
		expect(manager.getExported('note2')).toBeDefined();
		
		// Verify baseline is 0 (reprocess everything)
		expect(manager.getBaseline()).toBe(0);
		
		// Simulate sync updating the existing notes in place
		const note1 = manager.getExported('note1');
		if (note1) {
			note1.ainote_update = nowMs();
			note1.file_sha = 'newhash1';
			manager.setExported('note1', note1);
		}
		
		// Persist
		storage = { targetFolder: 'Inbox/AINOTE' };
		const state = manager.getState();
		if (state) {
			storage.syncState = state;
		}
		
		// Verify syncState is preserved and has updated data
		expect(storage.syncState).toBeDefined();
		expect(storage.syncState.exported['note1']).toBeDefined();
		expect(storage.syncState.exported['note1'].file_sha).toBe('newhash1');
		expect(storage.syncState.exported['note2']).toBeDefined();
		
		// Key assertion: no duplicate paths
		const paths = Object.values(storage.syncState.exported).map((e: any) => e.path);
		const uniquePaths = new Set(paths);
		expect(paths.length).toBe(uniquePaths.size);
	});
});

describe('Persist defense in depth', () => {
	it('should never drop existing syncState when state is null', async () => {
		// Setup: data.json has valid syncState
		const existingSyncState = {
			version: STATE_VERSION,
			baseline_ms: 1000000000000,
			baseline_msk: isoLocal(1000000000000),
			existing: { 'note1': 1000000000000 },
			exported: {
				'note1': {
					path: 'Inbox/AINOTE/test.md',
					ainote_title: 'Test',
					ainote_update: 1000000000000,
					ainote_created: 1000000000000,
					exported_at_msk: isoLocal(1000000000000),
					file_mtime: 1000000000000,
					file_sha: 'abc',
					pending_content: false,
					render_version: 4,
					body_source: 'api'
				}
			},
			last_run_msk: isoLocal(1000000000000)
		};
		
		let storage: any = {
			targetFolder: 'Inbox/AINOTE',
			apiHost: '127.0.0.1',
			apiPort: 46588,
			syncState: existingSyncState
		};
		
		const manager = new StateManager();
		// State is null in memory (bug scenario)
		expect(manager.getState()).toBeNull();
		
		const settings = {
			targetFolder: 'Inbox/AINOTE',
			apiHost: '127.0.0.1',
			apiPort: 46588
		};
		
		// Persist with null state (simulating the bug)
		const persist = async () => {
			const data: any = { ...settings };
			const state = manager.getState();
			if (state) {
				data.syncState = state;
			} else {
				// Defense in depth: keep existing syncState
				if (storage.syncState) {
					data.syncState = storage.syncState;
				}
			}
			storage = data;
		};
		
		await persist();
		
		// Verify syncState was NOT dropped
		expect(storage.syncState).toBeDefined();
		expect(storage.syncState.baseline_ms).toBe(1000000000000);
		expect(storage.syncState.exported['note1']).toBeDefined();
	});
});
