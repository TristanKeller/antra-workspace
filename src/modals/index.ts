import { FileManager, TFile } from "obsidian";
import AntraPlugin from "../main";
import { type Service } from "../types";
import { CreateNoteModal, type CreateNoteModalSettings } from "./CreateNoteModal";

export class ModalService implements Service {
    private pendingFiles: TFile[] = [];
    private activeModal: CreateNoteModal | null = null;

    constructor(public plugin: AntraPlugin, public getFolder: () => string) {}

    onLoad() {
        this.plugin.app.workspace.onLayoutReady(() => {
            this.plugin.registerEvent(
                this.plugin.app.vault.on('create', (file) => {
                    if (!(file instanceof TFile) || file.extension.toLowerCase() !== 'md') return;
                    this.pendingFiles.push(file);
                    this.openNextModal();
                }),
            );
        });
    }

    onUnload() {
        this.pendingFiles = [];
        this.activeModal?.close();
        this.activeModal = null;
        this.plugin.app.workspace.off('layout-ready', this.openNextModal);
    }

    private openNextModal() {
        if (this.activeModal) return;
        const file: TFile | undefined = this.pendingFiles.shift();
        if (!file) return;
        if (this.plugin.app.vault.getAbstractFileByPath(file.path) !== file) {
            this.openNextModal();
            return;
        }

        this.activeModal = new CreateNoteModal(
            this.plugin.app,
            file,
            this.plugin.templateService.getTemplates(),
            (settings: CreateNoteModalSettings) =>
                this.onModalSubmit(settings),
            () => {
                this.activeModal = null;
                this.openNextModal();
            }
        );
        this.activeModal.open();
    }

    private async onModalSubmit(settings: CreateNoteModalSettings) {
        const regex = new RegExp(`${settings.file.name}$`);
        const newPath = settings.file.path.replace(regex, `${settings.fileName}.${settings.file.extension}`);
        await this.plugin.app.fileManager.renameFile(settings.file, newPath);

        if (settings.fileType === 'resource' && settings.templates.length > 0 && settings.templatePath) {
            await this.plugin.templateService.applyTemplateToNote(
                settings.file,
                settings.templates.find((t) => t.path === settings.templatePath) ?? settings.templates[0]!
            );
        };
    }
}