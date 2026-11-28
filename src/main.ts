import { Plugin, Notice, addIcon } from 'obsidian';
import { AinoteSettings, DEFAULT_SETTINGS } from './types';
import { AinoteSyncSettingTab } from './settings';
import { AinoteApi, ApiError } from './api';
import { StateManager } from './state';
import { SyncEngine } from './sync';

const AINOTE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <circle cx="50" cy="50" r="45" fill="currentColor" opacity="0.2"/>
  <path d="M 30 35 L 50 25 L 70 35 L 70 65 L 50 75 L 30 65 Z" fill="none" stroke="currentColor" stroke-width="3"/>
  <circle cx="50" cy="50" r="8" fill="currentColor"/>
</svg>`;

export default class AinoteSyncPlugin extends Plugin {
	settings: AinoteSettings;
	private statusBarItem: HTMLElement;
	private syncInterval: number | null = null;
	lastSyncTime: number | null = null;
	lastSyncError: string | null = null;
	private stateManager: StateManager;
	private logs: string[] = [];

	async onload() {
		await this.loadSettings();

		addIcon('ainote-sync', AINOTE_ICON);

		this.stateManager = new StateManager();
		await this.loadState();

		this.addRibbonIcon('ainote-sync', 'Синхронизировать AINOTE сейчас', async () => {
			await this.syncNow();
		});

		this.addCommand({
			id: 'sync-now',
			name: 'Синхронизировать AINOTE сейчас',
			callback: async () => {
				await this.syncNow();
			}
		});

		this.addCommand({
			id: 'full-resync',
			name: 'Полная пересинхронизация AINOTE',
			callback: async () => {
				await this.fullResync();
			}
		});

		this.statusBarItem = this.addStatusBarItem();
		this.updateStatusBar();

		this.addSettingTab(new AinoteSyncSettingTab(this.app, this));

		if (this.settings.autoSync) {
			this.startAutoSync();
		}

		if (this.settings.syncOnStartup) {
			setTimeout(() => this.syncNow(), 2000);
		}
	}

	onunload() {
		this.stopAutoSync();
	}

	async loadSettings() {
		const data = await this.loadData() || {};
		// Extract only settings fields, ignore syncState
		const { syncState: _syncState, ...settingsData } = data;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, settingsData);
	}

	async saveSettings() {
		await this.persist();
	}

	async loadState() {
		const data = await this.loadData();
		if (data && data.syncState) {
			this.stateManager.setState(data.syncState);
		}
	}

	async saveState() {
		await this.persist();
	}

	private async persist() {
		// Always write current settings + current state together
		const data: any = { ...this.settings };
		const state = this.stateManager.getState();
		if (state) {
			data.syncState = state;
		} else {
			// Defense in depth: never drop existing syncState
			const existing = await this.loadData();
			if (existing && existing.syncState) {
				data.syncState = existing.syncState;
			}
		}
		await this.saveData(data);
	}

	startAutoSync() {
		this.stopAutoSync();
		const intervalMs = this.settings.syncIntervalMinutes * 60 * 1000;
		this.syncInterval = window.setInterval(() => {
			this.syncNow();
		}, intervalMs);
	}

	stopAutoSync() {
		if (this.syncInterval !== null) {
			window.clearInterval(this.syncInterval);
			this.syncInterval = null;
		}
	}

	async syncNow(): Promise<void> {
		this.logs = [];
		const log = (msg: string) => {
			console.log('[AINOTE Sync]', msg);
			this.logs.push(msg);
		};

		try {
			new Notice('Синхронизация AINOTE...');
			
			const api = new AinoteApi(this.settings.apiHost, this.settings.apiPort);
			
			const healthy = await api.checkHealth();
			if (!healthy) {
				throw new ApiError('AINOTE недоступен. Убедитесь, что приложение запущено.');
			}

			if (this.settings.callSyncEndpoint) {
				log('Calling /open-model/sync...');
				await api.callSync();
			}

			const engine = new SyncEngine(
				this.app.vault,
				api,
				this.stateManager,
				this.settings,
				log
			);

			const stats = await engine.run(false);
			
			await this.saveState();

			this.lastSyncTime = Date.now();
			this.lastSyncError = null;
			this.updateStatusBar();

			const summary = `Готово: новых ${stats.new}, обновлено ${stats.updated}, перемещено ${stats.moved}`;
			log(summary);
			new Notice(summary);
			
			if (this.logs.length > 0) {
				console.log('[AINOTE Sync] Full log:\n' + this.logs.join('\n'));
			}
		} catch (error) {
			const msg = error instanceof Error ? error.message : String(error);
			this.lastSyncError = msg;
			this.updateStatusBar();
			log(`Error: ${msg}`);
			new Notice(`Ошибка синхронизации AINOTE: ${msg}`);
			console.error('[AINOTE Sync] Error:', error);
		}
	}

	async fullResync(): Promise<void> {
		const confirmed = await this.confirmFullResync();
		if (!confirmed) return;

		this.logs = [];
		const log = (msg: string) => {
			console.log('[AINOTE Sync]', msg);
			this.logs.push(msg);
		};

		try {
			new Notice('Полная пересинхронизация AINOTE...');
			
			log('Preparing full resync (keeping exported mapping to avoid duplicates)');
			const currentState = this.stateManager.getState();
			const existingExported = currentState?.exported || {};
			
			// Initialize new state with baseline=0 but keep exported mapping
			this.stateManager.initializeForFullResync(existingExported);
			
			const api = new AinoteApi(this.settings.apiHost, this.settings.apiPort);
			
			const healthy = await api.checkHealth();
			if (!healthy) {
				throw new ApiError('AINOTE недоступен. Убедитесь, что приложение запущено.');
			}

			if (this.settings.callSyncEndpoint) {
				log('Calling /open-model/sync...');
				await api.callSync();
			}

			const engine = new SyncEngine(
				this.app.vault,
				api,
				this.stateManager,
				this.settings,
				log
			);

			const stats = await engine.run(false);
			
			await this.saveState();

			this.lastSyncTime = Date.now();
			this.lastSyncError = null;
			this.updateStatusBar();

			const summary = `Полная пересинхронизация завершена: новых ${stats.new}, обновлено ${stats.updated}`;
			log(summary);
			new Notice(summary);
			
			if (this.logs.length > 0) {
				console.log('[AINOTE Sync] Full log:\n' + this.logs.join('\n'));
			}
		} catch (error) {
			const msg = error instanceof Error ? error.message : String(error);
			this.lastSyncError = msg;
			this.updateStatusBar();
			log(`Error: ${msg}`);
			new Notice(`Ошибка пересинхронизации AINOTE: ${msg}`);
			console.error('[AINOTE Sync] Error:', error);
		}
	}

	private async confirmFullResync(): Promise<boolean> {
		return new Promise((resolve) => {
			// eslint-disable-next-line @typescript-eslint/no-var-requires
			const modal = new (require('obsidian').Modal)(this.app);
			modal.titleEl.setText('Подтвердите полную пересинхронизацию');
			modal.contentEl.createEl('p', { 
				text: 'Это очистит состояние синхронизации и повторно проверит все заметки. Продолжить?' 
			});
			
			const buttonContainer = modal.contentEl.createDiv({ cls: 'modal-button-container' });
			
			buttonContainer.createEl('button', { text: 'Отмена' })
				.addEventListener('click', () => {
					modal.close();
					resolve(false);
				});
			
			buttonContainer.createEl('button', { text: 'Продолжить', cls: 'mod-cta' })
				.addEventListener('click', () => {
					modal.close();
					resolve(true);
				});
			
			modal.open();
		});
	}

	private updateStatusBar() {
		if (!this.statusBarItem) return;
		
		if (this.lastSyncTime) {
			const time = new Date(this.lastSyncTime);
			const timeStr = time.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
			this.statusBarItem.setText(`AINOTE: ${timeStr}`);
			this.statusBarItem.setAttribute('aria-label', `Последняя синхронизация: ${time.toLocaleString('ru-RU')}`);
		} else {
			this.statusBarItem.setText('AINOTE: —');
		}
		
		if (this.lastSyncError) {
			this.statusBarItem.addClass('mod-warning');
			this.statusBarItem.setAttribute('aria-label', `Ошибка: ${this.lastSyncError}`);
		} else {
			this.statusBarItem.removeClass('mod-warning');
		}
	}
}
