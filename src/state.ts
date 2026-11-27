import { SyncState, STATE_VERSION, ExportedNote } from './types';
import { nowMs, isoMsk } from './utils';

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
		return {
			version: STATE_VERSION,
			baseline_ms: base,
			baseline_msk: isoMsk(base),
			existing: {},
			exported: {},
			last_run_msk: isoMsk(base)
		};
	}

	updateLastRun(): void {
		if (this.state) {
			this.state.last_run_msk = isoMsk(nowMs());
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
