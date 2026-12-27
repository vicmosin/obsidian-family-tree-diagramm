import { AbstractInputSuggest, App, TFile } from "obsidian";

/** Compatibility file search for settings on Obsidian before the declarative file control. */
export class MarkdownNoteSuggest extends AbstractInputSuggest<TFile> {
	constructor(app: App, input: HTMLInputElement, private onChoose: (path: string) => void) {
		super(app, input);
	}

	getSuggestions(query: string): TFile[] {
		const search = query.trim().toLowerCase();
		return this.app.vault.getMarkdownFiles()
			.filter((file) => file.path.toLowerCase().includes(search))
			.sort((a, b) => a.path.localeCompare(b.path));
	}

	renderSuggestion(file: TFile, el: HTMLElement): void {
		el.setText(file.path);
	}

	selectSuggestion(file: TFile): void {
		this.setValue(file.path);
		this.onChoose(file.path);
		this.close();
	}
}
