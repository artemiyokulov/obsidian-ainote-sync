import { requestUrl, RequestUrlParam } from 'obsidian';
import { 
	AinoteApiResponse, 
	AinoteHealthData, 
	AinoteNoteItem, 
	AinoteFileContent 
} from './types';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export class ApiError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ApiError';
	}
}

export class AinoteApi {
	private baseUrl: string;

	constructor(host: string, port: number) {
		this.baseUrl = `http://${host}:${port}`;
	}

	static detectPort(): number {
		const candidates = this.getConfigCandidates();
		for (const configPath of candidates) {
			try {
				if (fs.existsSync(configPath)) {
					const content = fs.readFileSync(configPath, 'utf-8');
					const data = JSON.parse(content);
					const port = parseInt(data.port, 10);
					if (port > 0 && port <= 65535) {
						return port;
					}
				}
			} catch {
				continue;
			}
		}
		return 46588;
	}

	private static getConfigCandidates(): string[] {
		const homeDir = os.homedir();
		const candidates: string[] = [];

		if (process.platform === 'win32') {
			const appdata = process.env.APPDATA;
			if (appdata) {
				candidates.push(path.join(appdata, 'AINOTE', 'config', 'open_model_config.json'));
				candidates.push(path.join(appdata, 'ainote', 'open_model_config.json'));
				candidates.push(path.join(appdata, 'doxent', 'open_model_config.json'));
			}
		} else if (process.platform === 'darwin') {
			candidates.push(path.join(homeDir, 'Library', 'Application Support', 'AINOTE', 'config', 'open_model_config.json'));
			candidates.push(path.join(homeDir, 'Library', 'Application Support', 'ainote', 'open_model_config.json'));
			candidates.push(path.join(homeDir, 'Library', 'Application Support', 'doxent', 'open_model_config.json'));
		} else {
			const xdgConfig = process.env.XDG_CONFIG_HOME || path.join(homeDir, '.config');
			candidates.push(path.join(xdgConfig, 'AINOTE', 'config', 'open_model_config.json'));
			candidates.push(path.join(xdgConfig, 'ainote', 'open_model_config.json'));
			candidates.push(path.join(xdgConfig, 'doxent', 'open_model_config.json'));
		}

		candidates.push(path.join(homeDir, 'AINOTE', 'config', 'open_model_config.json'));
		candidates.push(path.join(homeDir, 'ainote', 'open_model_config.json'));

		return candidates;
	}

	private async apiGet<T = any>(apiPath: string, query?: Record<string, any>): Promise<T> {
		const params = new URLSearchParams();
		if (query) {
			for (const [key, value] of Object.entries(query)) {
				if (value !== null && value !== undefined) {
					params.append(key, String(value));
				}
			}
		}
		
		const url = `${this.baseUrl}${apiPath}${params.toString() ? '?' + params.toString() : ''}`;
		
		try {
			const response = await requestUrl({
				url,
				method: 'GET',
				throw: false
			});

			const data: AinoteApiResponse<T> = response.json;
			
			if (data.code !== 200) {
				throw new ApiError(`${apiPath}: code=${data.code} msg=${data.msg}`);
			}
			
			return data.data as T;
		} catch (error) {
			if (error instanceof ApiError) {
				throw error;
			}
			throw new ApiError(`${apiPath}: request failed: ${error.message}`);
		}
	}

	async checkHealth(): Promise<boolean> {
		try {
			const data = await this.apiGet<AinoteHealthData>('/open-model-note/health');
			return data.enabled && data.status === 'ok';
		} catch {
			return false;
		}
	}

	async folderMap(): Promise<Record<string, string[]>> {
		const result: Record<string, string[]> = {};
		const stack: Array<[string, string[]]> = [['0', []]];
		const seen = new Set<string>();

		while (stack.length > 0) {
			const [pid, pathSegs] = stack.pop()!;
			if (seen.has(pid)) continue;
			seen.add(pid);

			const items = await this.apiGet<AinoteNoteItem[]>('/open-model-note/list', { parentId: pid }) || [];
			for (const item of items) {
				if (item.type === 'folder') {
					stack.push([String(item.id), [...pathSegs, String(item.name || '')]]);
				} else {
					result[String(item.id)] = pathSegs;
				}
			}
		}

		return result;
	}

	async listFiles(startMs?: number): Promise<AinoteNoteItem[]> {
		const items = await this.apiGet<AinoteNoteItem[]>('/open-model-note/fileList', 
			startMs ? { startTime: startMs } : undefined
		) || [];
		return items.filter(i => i.type === 'file');
	}

	async readContent(noteId: string): Promise<{ content: string; type: string }> {
		const data = await this.apiGet<AinoteFileContent>('/open-model-note/file/content', { id: noteId }) || {};
		return {
			content: data.content || '',
			type: data.type || ''
		};
	}

	async callSync(): Promise<void> {
		try {
			const response = await requestUrl({
				url: `${this.baseUrl}/open-model/sync`,
				method: 'POST',
				headers: {
					'Content-Type': 'application/json; charset=utf-8'
				},
				throw: false
			});

			const data: AinoteApiResponse = response.json;
			if (data.code !== 200) {
				throw new ApiError(`sync endpoint: code=${data.code} msg=${data.msg}`);
			}
		} catch (error) {
			if (error instanceof ApiError) {
				throw error;
			}
			throw new ApiError(`sync endpoint: request failed: ${error.message}`);
		}
	}
}
