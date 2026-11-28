import { Vault, TFile, Notice } from 'obsidian';
import { AinoteApi, ApiError } from './api';
import { StateManager } from './state';
import { 
	AinoteSettings, 
	SyncStats, 
	ExportedNote, 
	AinoteNoteItem,
	RENDER_VERSION,
	UPDATE_SUFFIX
} from './types';
import { 
	nowMs, 
	isoMsk, 
	sanitize, 
	targetDirRel, 
	uniquePath, 
	atomicWrite, 
	pruneEmptyDirs,
	folderLabel,
	folderSegments,
	sha256
} from './utils';
import { getBody, render, looksWhitespaceStripped } from './markdown';

export class SyncEngine {
	constructor(
		private vault: Vault,
		private api: AinoteApi,
		private state: StateManager,
		private settings: AinoteSettings,
		private log: (msg: string) => void
	) {}

	async initialize(): Promise<void> {
		const files = await this.api.listFiles();
		const state = this.state.initialize();
		
		for (const file of files) {
			state.existing[String(file.id)] = file.updateTime || null;
		}
		
		this.log(`INIT baseline=${state.baseline_msk}; ${files.length} existing AINOTE notes recorded (not exported)`);
	}

	async run(newOnly: boolean = false): Promise<SyncStats> {
		if (!this.state.getState()) {
			await this.initialize();
			return { 
				new: 0, 
				updated: 0, 
				sibling: 0, 
				unchanged: 0, 
				skipped_existing: 0, 
				missing_file: 0,
				moved: 0,
				move_skipped: 0
			};
		}

		const targetDir = this.settings.targetFolder;
		if (!(await this.vault.adapter.exists(targetDir))) {
			await this.vault.adapter.mkdir(targetDir);
		}

		const base = this.state.getBaseline();
		const existing = this.state.getAllExisting();
		const exported = this.state.getAllExported();

		const allItems: Record<string, AinoteNoteItem> = {};
		const allFiles = await this.api.listFiles();
		for (const item of allFiles) {
			allItems[String(item.id)] = item;
		}

		const items = allFiles.filter(i => {
			const created = i.createTime || 0;
			const updated = i.updateTime || 0;
			return Math.max(created, updated) >= base;
		});

		await this.rekeyExported(allItems, exported);

		const folders = await this.api.folderMap();
		const foldersTyped: Record<string, string[]> = {};
		for (const [k, v] of Object.entries(folders)) {
			foldersTyped[k] = folderSegments(v);
		}

		const wantsMove = (rec: ExportedNote, nid: string): boolean => {
			const want = targetDirRel(this.settings.targetFolder, foldersTyped[nid] || []);
			const current = rec.path.substring(0, rec.path.lastIndexOf('/'));
			return current !== want && rec.move_skipped_to !== want;
		};

		const idsInWindow = new Set(items.map(i => String(i.id)));
		const recheck: string[] = [];
		for (const [k, v] of Object.entries(exported)) {
			if ((v.pending_content || v.rekeyed || (v.render_version || 1) !== RENDER_VERSION || wantsMove(v, k))
				&& !idsInWindow.has(k)) {
				recheck.push(k);
			}
		}
		items.push(...recheck.map(k => allItems[k]).filter(x => x));

		const stats: SyncStats = {
			new: 0,
			updated: 0,
			sibling: 0,
			unchanged: 0,
			skipped_existing: 0,
			missing_file: 0,
			moved: 0,
			move_skipped: 0
		};

		const taken = new Set<string>();
		for (const v of Object.values(exported)) {
			taken.add(v.path);
		}

		items.sort((a, b) => (a.createTime || 0) - (b.createTime || 0));

		for (const it of items) {
			const nid = String(it.id);
			const upd = it.updateTime || 0;
			const created = it.createTime || 0;
			const rec = exported[nid];
			const seg = foldersTyped[nid] || [];
			const wantDir = targetDirRel(this.settings.targetFolder, seg);

			let reason: string;
			if (!rec) {
				if (nid in existing) {
					if (newOnly || upd <= (existing[nid] || 0)) {
						stats.skipped_existing++;
						continue;
					}
					reason = 'existing note modified after baseline';
				} else if (Math.max(created, upd) < base) {
					continue;
				} else {
					reason = 'new note';
				}
			} else {
				const nameChanged = it.name !== rec.ainote_title;
				const needsMove = wantsMove(rec, nid);
				if (upd <= rec.ainote_update 
					&& !nameChanged 
					&& !rec.pending_content
					&& !rec.rekeyed 
					&& (rec.render_version || 1) === RENDER_VERSION 
					&& !needsMove) {
					stats.unchanged++;
					continue;
				}
				reason = 'update';
			}

			const { content, type: ctype } = await this.api.readContent(nid);
			if (ctype === "10" && looksWhitespaceStripped(content)) {
				this.log(`API body for ${it.name} looks whitespace-stripped (AINOTE contentText quirk); exporting as-is`);
			}

			const bodyData = getBody(content, ctype, it);
			const text = render(it, folderLabel(seg), bodyData.body, bodyData.ctype, bodyData.api_content_empty);
			const newHash = sha256(text);

			if (!rec) {
				const date = new Date((created || upd)).toISOString().split('T')[0].replace(/-/g, '');
				const noteDir = `${this.settings.targetFolder}/${seg.map(s => s.replace(/[\\/:*?"<>|]/g, '-')).join('/')}`;
				const path = await uniquePath(this.vault, noteDir, `${date} - ${sanitize(it.name || '')}`, taken);

				if (!(await this.vault.adapter.exists(noteDir))) {
					await this.vault.adapter.mkdir(noteDir);
				}

				const mtime = await atomicWrite(this.vault, path, text);
				exported[nid] = {
					path,
					ainote_title: it.name,
					ainote_update: upd,
					ainote_created: created,
					exported_at_msk: isoMsk(nowMs()),
					file_mtime: mtime,
					file_sha: newHash,
					pending_content: bodyData.api_content_empty,
					render_version: RENDER_VERSION,
					body_source: bodyData.body_source
				};
				taken.add(path);
				stats.new++;
				this.log(`NEW ${path} (${reason}, body=${bodyData.body_source})${bodyData.api_content_empty ? ' [body empty -> summary]' : ''}`);
				continue;
			}

			const path = rec.path;
			if (rec.pending_content 
				&& bodyData.api_content_empty 
				&& upd <= rec.ainote_update
				&& it.name === rec.ainote_title
				&& !rec.rekeyed
				&& (rec.render_version || 1) === RENDER_VERSION
				&& !wantsMove(rec, nid)) {
				stats.unchanged++;
				continue;
			}

			if (!(await this.vault.adapter.exists(path))) {
				stats.missing_file++;
				this.log(`SKIP ${path}: exported file no longer exists; not recreating`);
				rec.ainote_update = upd;
				if (wantsMove(rec, nid)) {
					rec.move_skipped_to = wantDir;
				}
				continue;
			}

			const stat = await this.vault.adapter.stat(path);
			const existing_file = this.vault.getAbstractFileByPath(path);
			const curHash = existing_file instanceof TFile 
				? sha256(await this.vault.read(existing_file))
				: '';
			const userEdited = stat && stat.mtime > rec.file_mtime + 1000 && curHash !== rec.file_sha;

			const onlyMove = upd <= rec.ainote_update 
				&& it.name === rec.ainote_title
				&& !rec.pending_content
				&& (rec.render_version || 1) === RENDER_VERSION;

			if (wantsMove(rec, nid)) {
				const oldRel = rec.path;
				if (userEdited) {
					rec.move_skipped_to = wantDir;
					stats.move_skipped++;
					this.log(`MOVE SKIPPED ${oldRel}: AINOTE folder is now ${folderLabel(seg)} but file was edited in Obsidian`);
					if (onlyMove) {
						delete rec.rekeyed;
						continue;
					}
				} else {
					const newDir = targetDirRel(this.settings.targetFolder, seg);
					if (!(await this.vault.adapter.exists(newDir))) {
						await this.vault.adapter.mkdir(newDir);
					}
					const basename = path.substring(path.lastIndexOf('/') + 1, path.length - 3);
					const takenCopy = new Set(taken);
					takenCopy.delete(oldRel);
					const newPath = await uniquePath(this.vault, newDir, basename, takenCopy);
					
					await this.vault.adapter.rename(path, newPath);
					rec.path = newPath;
					taken.delete(oldRel);
					taken.add(rec.path);
					delete rec.move_skipped_to;
					
					if (rec.siblings) {
						const newSibs: string[] = [];
						for (const sibRel of rec.siblings) {
							if (await this.vault.adapter.exists(sibRel)) {
								const sibBase = sibRel.substring(sibRel.lastIndexOf('/') + 1, sibRel.length - 3);
								const nsp = await uniquePath(this.vault, newDir, sibBase, taken);
								await this.vault.adapter.rename(sibRel, nsp);
								newSibs.push(nsp);
								taken.add(nsp);
							}
						}
						rec.siblings = newSibs;
					}
					
					await pruneEmptyDirs(this.vault, this.settings.targetFolder, oldRel.substring(0, oldRel.lastIndexOf('/')));
					stats.moved++;
					this.log(`MOVE ${oldRel} -> ${rec.path} (AINOTE folder ${folderLabel(seg) || '/'})`);
				}
			} else if (rec.move_skipped_to && rec.move_skipped_to !== wantDir) {
				delete rec.move_skipped_to;
			}

			if (newHash === rec.file_sha) {
				rec.ainote_update = upd;
				rec.ainote_title = it.name;
				rec.render_version = RENDER_VERSION;
				rec.body_source = bodyData.body_source;
				delete rec.rekeyed;
				stats.unchanged++;
				continue;
			}

			if (userEdited && !this.settings.overwriteLocalEdits) {
				const stem = path.substring(0, path.length - 3);
				const sib = `${stem}${UPDATE_SUFFIX}.md`;
				
				await atomicWrite(this.vault, sib, text);
				if (!rec.siblings) {
					rec.siblings = [];
				}
				if (!rec.siblings.includes(sib)) {
					rec.siblings.push(sib);
				}
				stats.sibling++;
				this.log(`CONFLICT ${rec.path} was edited in Obsidian; wrote AINOTE update to ${sib}`);
			} else {
				rec.file_mtime = await atomicWrite(this.vault, path, text);
				rec.file_sha = newHash;
				stats.updated++;
				const nameNote = it.name !== rec.ainote_title ? ` (AINOTE title now ${it.name}; filename kept)` : '';
				this.log(`UPDATE ${rec.path} (body=${bodyData.body_source})${nameNote}`);
			}

			rec.ainote_update = upd;
			rec.ainote_title = it.name;
			rec.exported_at_msk = isoMsk(nowMs());
			rec.pending_content = bodyData.api_content_empty;
			rec.ainote_created = created;
			rec.render_version = RENDER_VERSION;
			rec.body_source = bodyData.body_source;
			delete rec.rekeyed;
		}

		this.state.updateLastRun();
		this.log(`RUN done: ${Object.entries(stats).map(([k, v]) => `${k}=${v}`).join(', ')}`);
		return stats;
	}

	private async rekeyExported(
		allItems: Record<string, AinoteNoteItem>, 
		exported: Record<string, ExportedNote>
	): Promise<void> {
		for (const oldId of Object.keys(exported)) {
			if (oldId in allItems) continue;
			
			const rec = exported[oldId];
			const cands = Object.values(allItems).filter(i => {
				const iid = String(i.id);
				return !(iid in exported) 
					&& !(iid in this.state.getAllExisting())
					&& Math.abs((i.createTime || 0) - (rec.ainote_created || -1e15)) <= 2000;
			});

			if (cands.length === 1) {
				const newId = String(cands[0].id);
				exported[newId] = exported[oldId];
				delete exported[oldId];
				if (!exported[newId].previous_ids) {
					exported[newId].previous_ids = [];
				}
				exported[newId].previous_ids.push(oldId);
				exported[newId].rekeyed = true;
				this.log(`REKEY ${rec.path}: AINOTE id changed (temporary local id -> server id)`);
			}
		}
	}
}
