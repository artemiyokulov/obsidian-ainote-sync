export interface AinoteSettings {
	targetFolder: string;
	apiHost: string;
	apiPort: number;
	autoSync: boolean;
	syncIntervalMinutes: number;
	syncOnStartup: boolean;
	callSyncEndpoint: boolean;
	includeFolders: string[];
	excludeFolders: string[];
	overwriteLocalEdits: boolean;
	includeTranscript: boolean;
	includeHandwriting: boolean;
	filenameDateFormat: string;
}

export const DEFAULT_SETTINGS: AinoteSettings = {
	targetFolder: 'Inbox/AINOTE',
	apiHost: '127.0.0.1',
	apiPort: 46588,
	autoSync: true,
	syncIntervalMinutes: 15,
	syncOnStartup: true,
	callSyncEndpoint: false,
	includeFolders: [],
	excludeFolders: [],
	overwriteLocalEdits: false,
	includeTranscript: true,
	includeHandwriting: true,
	filenameDateFormat: 'YYYYMMDD'
};

export interface AinoteNoteItem {
	id: string;
	name?: string;
	type: 'file' | 'folder';
	createTime?: number;
	updateTime?: number;
	summary?: string;
}

export interface AinoteFileContent {
	id: string;
	name?: string;
	type: string;
	content: string;
}

export interface AinoteApiResponse<T = any> {
	code: number;
	msg: string;
	data?: T;
}

export interface AinoteHealthData {
	enabled: boolean;
	status: string;
	service: string;
	capabilities?: string[];
}

export interface SyncState {
	version: number;
	baseline_ms: number;
	baseline_msk: string;
	existing: Record<string, number | null>;
	exported: Record<string, ExportedNote>;
	last_run_msk: string;
}

export interface ExportedNote {
	path: string;
	ainote_title?: string;
	ainote_update: number;
	ainote_created: number;
	exported_at_msk: string;
	file_mtime: number;
	file_sha: string;
	pending_content: boolean;
	render_version: number;
	body_source: string;
	previous_ids?: string[];
	rekeyed?: boolean;
	siblings?: string[];
	move_skipped_to?: string;
}

export interface SyncStats {
	new: number;
	updated: number;
	sibling: number;
	unchanged: number;
	skipped_existing: number;
	missing_file: number;
	moved: number;
	move_skipped: number;
}

export const STATE_VERSION = 1;
export const RENDER_VERSION = 4;
export const NOTE_TYPE_RICH = "10";
export const UPDATE_SUFFIX = " (AINOTE update)";
