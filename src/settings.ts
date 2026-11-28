import { App, PluginSettingTab, Setting, Notice } from 'obsidian';
import AinoteSyncPlugin from './main';
import { AinoteApi } from './api';

export class AinoteSyncSettingTab extends PluginSettingTab {
	plugin: AinoteSyncPlugin;

	constructor(app: App, plugin: AinoteSyncPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'Настройки AINOTE Sync' });

		new Setting(containerEl)
			.setName('Целевая папка')
			.setDesc('Папка в хранилище для импорта заметок AINOTE')
			.addText(text => text
				.setPlaceholder('Inbox/AINOTE')
				.setValue(this.plugin.settings.targetFolder)
				.onChange(async (value) => {
					this.plugin.settings.targetFolder = value || 'Inbox/AINOTE';
					await this.plugin.saveSettings();
				}));

		containerEl.createEl('h3', { text: 'API подключение' });

		new Setting(containerEl)
			.setName('Хост API')
			.setDesc('IP-адрес локального API AINOTE')
			.addText(text => text
				.setPlaceholder('127.0.0.1')
				.setValue(this.plugin.settings.apiHost)
				.onChange(async (value) => {
					this.plugin.settings.apiHost = value || '127.0.0.1';
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Порт API')
			.setDesc('Порт локального API AINOTE (по умолчанию 46588)')
			.addText(text => text
				.setPlaceholder('46588')
				.setValue(String(this.plugin.settings.apiPort))
				.onChange(async (value) => {
					const port = parseInt(value, 10);
					if (port > 0 && port <= 65535) {
						this.plugin.settings.apiPort = port;
						await this.plugin.saveSettings();
					}
				}));

		new Setting(containerEl)
			.setName('Автоопределение порта')
			.setDesc('Попытаться определить порт из конфига AINOTE')
			.addButton(button => button
				.setButtonText('Определить')
				.onClick(async () => {
					const port = AinoteApi.detectPort();
					this.plugin.settings.apiPort = port;
					await this.plugin.saveSettings();
					new Notice(`Обнаружен порт: ${port}`);
					this.display();
				}));

		new Setting(containerEl)
			.setName('Проверить соединение')
			.setDesc('Проверить доступность API AINOTE')
			.addButton(button => button
				.setButtonText('Проверить')
				.onClick(async () => {
					const api = new AinoteApi(this.plugin.settings.apiHost, this.plugin.settings.apiPort);
					const healthy = await api.checkHealth();
					if (healthy) {
						new Notice('✓ Соединение установлено');
					} else {
						new Notice('✗ AINOTE недоступен. Убедитесь, что приложение запущено.');
					}
				}));

		containerEl.createEl('h3', { text: 'Автосинхронизация' });

		new Setting(containerEl)
			.setName('Включить автосинхронизацию')
			.setDesc('Автоматически синхронизировать заметки по расписанию')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.autoSync)
				.onChange(async (value) => {
					this.plugin.settings.autoSync = value;
					await this.plugin.saveSettings();
					if (value) {
						this.plugin.startAutoSync();
					} else {
						this.plugin.stopAutoSync();
					}
				}));

		new Setting(containerEl)
			.setName('Интервал синхронизации (минуты)')
			.setDesc('Как часто проверять новые заметки')
			.addText(text => text
				.setPlaceholder('15')
				.setValue(String(this.plugin.settings.syncIntervalMinutes))
				.onChange(async (value) => {
					const interval = parseInt(value, 10);
					if (interval > 0) {
						this.plugin.settings.syncIntervalMinutes = interval;
						await this.plugin.saveSettings();
						if (this.plugin.settings.autoSync) {
							this.plugin.stopAutoSync();
							this.plugin.startAutoSync();
						}
					}
				}));

		new Setting(containerEl)
			.setName('Синхронизация при запуске')
			.setDesc('Запускать синхронизацию при загрузке Obsidian')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.syncOnStartup)
				.onChange(async (value) => {
					this.plugin.settings.syncOnStartup = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Вызывать /open-model/sync')
			.setDesc('Запрашивать у AINOTE синхронизацию с облаком перед импортом')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.callSyncEndpoint)
				.onChange(async (value) => {
					this.plugin.settings.callSyncEndpoint = value;
					await this.plugin.saveSettings();
				}));

		containerEl.createEl('h3', { text: 'Фильтры папок' });

		new Setting(containerEl)
			.setName('Включить папки')
			.setDesc('Импортировать только из этих папок AINOTE (оставьте пустым для импорта всех). Через запятую.')
			.addTextArea(text => text
				.setPlaceholder('Работа, Встречи')
				.setValue(this.plugin.settings.includeFolders.join(', '))
				.onChange(async (value) => {
					this.plugin.settings.includeFolders = value
						.split(',')
						.map(s => s.trim())
						.filter(s => s);
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Исключить папки')
			.setDesc('Не импортировать из этих папок AINOTE. Через запятую.')
			.addTextArea(text => text
				.setPlaceholder('Архив, Черновики')
				.setValue(this.plugin.settings.excludeFolders.join(', '))
				.onChange(async (value) => {
					this.plugin.settings.excludeFolders = value
						.split(',')
						.map(s => s.trim())
						.filter(s => s);
					await this.plugin.saveSettings();
				}));

		containerEl.createEl('h3', { text: 'Содержимое заметок' });

		new Setting(containerEl)
			.setName('Перезаписывать локальные правки')
			.setDesc('Если выключено, обновления AINOTE будут записаны в отдельный файл "(AINOTE update)"')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.overwriteLocalEdits)
				.onChange(async (value) => {
					this.plugin.settings.overwriteLocalEdits = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Включать транскрипции')
			.setDesc('Импортировать текст расшифровки аудиозаметок')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.includeTranscript)
				.onChange(async (value) => {
					this.plugin.settings.includeTranscript = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Включать рукописный ввод')
			.setDesc('Импортировать распознанный текст с рукописных страниц')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.includeHandwriting)
				.onChange(async (value) => {
					this.plugin.settings.includeHandwriting = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Формат даты в имени файла')
			.setDesc('Формат префикса даты (YYYYMMDD, YYYY-MM-DD и т.д.)')
			.addText(text => text
				.setPlaceholder('YYYYMMDD')
				.setValue(this.plugin.settings.filenameDateFormat)
				.onChange(async (value) => {
					this.plugin.settings.filenameDateFormat = value || 'YYYYMMDD';
					await this.plugin.saveSettings();
				}));

		containerEl.createEl('h3', { text: 'Дополнительно' });

		const statusDiv = containerEl.createDiv({ cls: 'ainote-sync-status' });
		if (this.plugin.lastSyncTime) {
			const time = new Date(this.plugin.lastSyncTime).toLocaleString('ru-RU');
			statusDiv.createEl('p', { 
				text: `Последняя синхронизация: ${time}`,
				cls: 'mod-success'
			});
		}
		if (this.plugin.lastSyncError) {
			statusDiv.createEl('p', { 
				text: `Ошибка: ${this.plugin.lastSyncError}`,
				cls: 'mod-warning'
			});
		}
	}
}
