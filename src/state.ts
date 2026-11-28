import { SyncState, STATE_VERSION, ExportedNote } from './types';
import { nowMs, isoLocal } from './utils';

export class StateManager {
	private state: SyncState | null = null;

	getState(): SyncState | null {
		return this.state;
	}

	setState(state: SyncState): void {
		this.state = state;
	}

	initialize(): SyncState {
		const base = nowMs();
		const state = {
			version: STATE_VERSION,
			baseline_ms: base,
			baseline_msk: isoLocal(base),
			existing: {},
			exported: {},
			last_run_msk: isoLocal(base)
		};
		this.state = state;
		return state;
	}

	initializeForFullResync(existingExported: Record<string, ExportedNote>): SyncState {
		// Full resync: reprocess all notes but keep exported mapping to update in place
		const state = {
			version: STATE_VERSION,
			baseline_ms: 0, // Process everything
			baseline_msk: isoLocal(0),
			existing: {},
			exported: existingExported, // Keep existing to avoid duplicates
			last_run_msk: isoLocal(nowMs())
		};
		this.state = state;
		return state;
	}

	updateLastRun(): void {
		if (this.state) {
			this.state.last_run_msk = isoLocal(nowMs());
		}
	}

	getExported(noteId: string): ExportedNote | undefined {
		return this.state?.exported[noteId];
	}

	setExported(noteId: string, record: ExportedNote): void {
		if (this.state) {
			this.state.exported[noteId] = record;
		}
	}

	getExisting(noteId: string): number | null | undefined {
		return this.state?.existing[noteId];
	}

	setExisting(noteId: string, updateTime: number | null): void {
		if (this.state) {
			this.state.existing[noteId] = updateTime;
		}
	}

	getAllExported(): Record<string, ExportedNote> {
		return this.state?.exported || {};
	}

	getAllExisting(): Record<string, number | null> {
		return this.state?.existing || {};
	}

	getBaseline(): number {
		return this.state?.baseline_ms || 0;
	}
}
