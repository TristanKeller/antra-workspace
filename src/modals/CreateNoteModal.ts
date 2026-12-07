import { App, Modal, Notice, Setting, SettingGroup, TFile } from 'obsidian';
import { getCachedFrontmatter } from '../services/frontmatter';
import type { TemplateProperty } from '../services/templates';

type NoteType = 'note' | 'resource';

export class CreateNoteModal extends Modal {
	private noteType: NoteType = 'note';
	private templatePath: string;
	private propertyValues: Record<string, unknown> = {};

	constructor(
		app: App,
		private file: TFile,
		private templates: TFile[],
		private getProperties: (template: TFile) => TemplateProperty[],
		private onSubmit: (
			template: TFile,
			properties: Record<string, unknown>,
		) => Promise<void>,
		private onDismiss: () => void,
	) {
		super(app);
		this.templatePath = templates[0]?.path ?? '';
	}

	onOpen() {
		this.setTitle('New note created');

		new Setting(this.contentEl)
            .setName('Name')
			.addText(text => {
				text.setValue(this.file.basename)
					.setPlaceholder('Note name')
					.onChange((value) => {
						this.file.name = value;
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
						.setValue(this.noteType)
						.onChange((value) => {
							this.noteType = value as NoteType;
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
						.setValue(this.templatePath)
						.onChange((value) => {
							this.templatePath = value;
						});
				});
			
			templateSetting = setting;
            setting.settingEl.toggle(this.noteType === 'resource' && this.templates.length > 0);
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
					.setDisabled(this.templates.length === 0 || this.noteType !== 'resource')
					.onClick(() => void this.submit()),
			);
	}

	private async submit() {
		const template = this.templates.find(
			(item) => item.path === this.templatePath,
		);
		if (!template) {
			new Notice('Choose a template to create this resource.');
			return;
		}

		try {
			await this.onSubmit(template, this.propertyValues);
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
