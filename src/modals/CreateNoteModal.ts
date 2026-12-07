import { App, Modal, Notice, Setting, SettingGroup, TFile } from 'obsidian';
import type { TemplateProperty } from '../services/templates';

type FileType = 'note' | 'resource';

export interface CreateNoteModalSettings {
	file: TFile;
	fileType: FileType;
	fileName: string;
	templates: TFile[];
	templatePath: string;
}

export class CreateNoteModal extends Modal {
	private settings: CreateNoteModalSettings;

	constructor(
		app: App,
		private file: TFile,
		private templates: TFile[],
		private onSubmit: (
			settings: CreateNoteModalSettings,
		) => Promise<void>,
		private onDismiss: () => void,
	) {
		super(app);
		this.settings = {
			file: this.file,
			fileType: 'note',
			fileName: this.file.basename,
			templates: this.templates,
			templatePath: templates[0]?.path ?? '',
		};
	}

	onOpen() {
		this.setTitle('New note created');

		new Setting(this.contentEl)
            .setName('Name')
			.addText(text => {
				text.setValue(this.settings.fileName)
					.setPlaceholder('Note name')
					.onChange((value) => {
						this.settings.fileName = value;
					}
				);
			});
		
		const templateGroup: SettingGroup = new SettingGroup(this.contentEl);
		let templateSetting: Setting | null = null;

		templateGroup.addSetting((setting) =>
			setting
				.setName('File type')
				.setDesc('Select the type of file to create.')
				.addDropdown((dropdown) => {
					for (const option of ['note', 'resource']) {
						if (option === 'resource' && this.templates.length === 0) continue;
						
						dropdown.addOption(option, option);
					}
					dropdown
						.setValue(this.settings.fileType)
						.onChange((value) => {
							this.settings.fileType = value as FileType;
							templateSetting?.settingEl.toggle(value === 'resource');
						});
				}
		));

		templateGroup.addSetting(setting => {
			setting
				.setName('Template')
				.setDesc('Select the template for this resource.')
				.addDropdown((dropdown) => {
					for (const template of this.templates) {
						dropdown.addOption(template.path, template.basename);
					}
					dropdown
						.setValue(this.settings.templatePath)
						.onChange((value) => {
							this.settings.templatePath = value;
						});
				});
			
			templateSetting = setting;
            setting.settingEl.toggle(this.settings.fileType === 'resource' && this.templates.length > 0);
		});

		new Setting(this.contentEl)
			.addButton((button) =>
				button
					.setButtonText('Cancel')
					.onClick(() => this.close()),
			)
			.addButton((button) =>
				button
					.setButtonText('Save changes')
					.setCta()
					.onClick(() => void this.submit()),
			);
	}

	private async submit() {
		const template = this.templates.find(
			(item) => item.path === this.settings.templatePath,
		);
		if (!template) {
			new Notice('Choose a template to create this resource.');
			return;
		}

		try {
			await this.onSubmit(this.settings);
			this.close();
		} catch (error) {
			const message =
				error instanceof Error ? error.message : 'Unknown error';
			new Notice(`Could not create resource: ${message}`);
		}
	}

	onClose() {
		this.contentEl.empty();
		this.onDismiss();
	}
}
