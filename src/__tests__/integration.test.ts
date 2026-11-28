// Mock obsidian module
jest.mock('obsidian', () => ({
	Plugin: class {},
	Notice: class {},
	addIcon: jest.fn(),
}), { virtual: true });

import { StateManager } from '../state';
import { AinoteSettings, DEFAULT_SETTINGS } from '../types';

describe('Settings and State separation', () => {
	it('should not overwrite sync state when saving settings', async () => {
		// Simulate the data.json structure
		const mockData: any = {
			targetFolder: 'Inbox/AINOTE',
			apiHost: '127.0.0.1',
			apiPort: 46588,
			autoSync: true,
			syncIntervalMinutes: 15,
			syncState: {
				version: 1,
				baseline_ms: 1000000000000,
				baseline_msk: '2001-09-09T01:46:40+00:00',
				existing: { 'note1': 1000000010000 },
				exported: {},
				last_run_msk: '2001-09-09T01:46:50+00:00'
			}
		};

		// Simulate plugin load
		let storage = { ...mockData };
		const stateManager = new StateManager();

		// Load settings (should not include syncState)
		const { syncState, ...settingsData } = storage;
		const settings = Object.assign({}, DEFAULT_SETTINGS, settingsData);
		
		// Load state separately
		if (storage.syncState) {
			stateManager.setState(storage.syncState);
		}

		// Verify settings don't have syncState
		expect((settings as any).syncState).toBeUndefined();
		expect(stateManager.getState()?.baseline_ms).toBe(1000000000000);

		// Simulate sync that updates state
		const state = stateManager.getState();
		if (state) {
			state.last_run_msk = '2001-09-09T02:00:00+00:00';
			state.existing['note2'] = 1000000020000;
		}

		// Change a setting
		settings.syncIntervalMinutes = 30;

		// Save both together (unified persist)
		const persist = () => {
			storage = { ...settings };
			const currentState = stateManager.getState();
			if (currentState) {
				storage.syncState = currentState;
			}
		};

		persist();

		// Reload and verify state was not rolled back
		const reloadedState = storage.syncState;
		expect(reloadedState.last_run_msk).toBe('2001-09-09T02:00:00+00:00');
		expect(reloadedState.existing['note2']).toBe(1000000020000);
		expect(storage.syncIntervalMinutes).toBe(30);
	});
});
