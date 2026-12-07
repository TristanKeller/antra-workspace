import { TFile } from "obsidian";
import AntraPlugin from "../main";
import { type Service } from "../types";
import { CreateNoteModal } from "./CreateNoteModal";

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
        const file = this.pendingFiles.shift();
        if (!file) return;
        if (this.plugin.app.vault.getAbstractFileByPath(file.path) !== file) {
            this.openNextModal();
            return;
        }

        this.activeModal = new CreateNoteModal(
            this.plugin.app,
            file,
            this.plugin.templateService.getTemplates(),
            (template) =>
                this.plugin.templateService.getTemplateProperties(template),
            (template, properties) =>
                this.plugin.templateService.applyTemplateToNote(
                    file,
                    template,
                    properties,
                ),
            () => {
                this.activeModal = null;
                this.openNextModal();
            }
        );
        this.activeModal.open();
    }
}