import { App, Modal, Notice, Setting, TFile } from 'obsidian';
import { getCachedFrontmatter } from '../services/frontmatter';
import type { TemplateProperty } from '../services/templates';

export class CreateNoteModal extends Modal {
	private useTemplate = false;
	private templatePath: string;
	private propertyValues: Record<string, unknown> = {};
	private propertiesEl!: HTMLElement;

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
		this.contentEl.createEl('p', {
			text: `Choose whether to make “${this.file.basename}” a resource.`,
		});

		let templateSetting: Setting | null = null;
		new Setting(this.contentEl)
			.setName('Create a resource')
			.setDesc(
				this.templates.length === 0
					? 'No template found in the configured folder.'
					: 'Use a template to add resource properties.',
			)
			.addToggle((toggle) => {
				toggle
					.setDisabled(this.templates.length === 0)
					.setValue(this.useTemplate)
					.onChange((value) => {
						this.useTemplate = value;
						templateSetting?.settingEl.toggle(value);
						this.renderProperties();
					});
			});

		const setting = new Setting(this.contentEl)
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
						this.renderProperties();
					});
			});
		templateSetting = setting;
		setting.settingEl.toggle(false);

		this.propertiesEl = this.contentEl.createDiv();

		new Setting(this.contentEl)
			.addButton((button) =>
				button
					.setButtonText('Keep as note')
					.onClick(() => this.close()),
			)
			.addButton((button) =>
				button
					.setButtonText('Create resource')
					.setCta()
					.setDisabled(this.templates.length === 0)
					.onClick(() => void this.submit()),
			);
	}

	private renderProperties() {
		this.propertiesEl.empty();
		if (!this.useTemplate) return;

		const template = this.templates.find(
			(item) => item.path === this.templatePath,
		);
		if (!template) return;

		const existing = getCachedFrontmatter(this.app, this.file);
		this.propertyValues = {};

		for (const property of this.getProperties(template)) {
			const value = existing[property.key] ?? property.value ?? null;
			this.propertyValues[property.key] = value;
			const setting = new Setting(this.propertiesEl).setName(property.key);

			if (property.kind === 'checkbox') {
				setting.addToggle((toggle) =>
					toggle
						.setValue(this.toBoolean(value))
						.onChange((next) => {
							this.propertyValues[property.key] = next;
						}),
				);
				continue;
			}

			setting.addText((text) => {
				text
					.setValue(this.formatValue(value, property.kind))
					.setPlaceholder(property.kind === 'list' ? 'a, b, c' : '');
				if (property.kind === 'number') text.inputEl.type = 'number';
				text.onChange((raw) => {
					this.propertyValues[property.key] = this.parseValue(
						raw,
						property.kind,
					);
				});
			});
		}
	}

	private formatValue(value: unknown, kind: string): string {
		if (value == null) return '';
		if (kind === 'list' && Array.isArray(value)) {
			return value.join(', ');
		}
		if (typeof value === 'string') return value;
		if (typeof value === 'number' || typeof value === 'boolean') {
			return String(value);
		}
		return '';
	}

	private parseValue(raw: string, kind: string): unknown {
		if (kind === 'list') {
			return raw
				.split(',')
				.map((item) => item.trim())
				.filter(Boolean);
		}
		if (kind === 'number') {
			return raw.trim() === '' ? null : Number(raw);
		}
		return raw === '' ? null : raw;
	}

	private toBoolean(value: unknown): boolean {
		if (typeof value === 'boolean') return value;
		if (typeof value === 'number') return value !== 0;
		if (typeof value === 'string') {
			return ['true', 'yes', 'on', '1', 'checked'].includes(
				value.trim().toLowerCase(),
			);
		}
		return false;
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
