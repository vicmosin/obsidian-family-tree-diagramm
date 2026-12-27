import { test } from "node:test";
import assert from "node:assert/strict";
import type { App } from "obsidian";
import { mockApp, TFile } from "./obsidian-mock";
import { MarkdownNoteSuggest } from "../src/noteSuggest";

test("template search matches vault note paths case-insensitively and persists the selected full path", () => {
	const app = mockApp("Inbox");
	const persona = new TFile("templates/template_persona.md");
	const other = new TFile("templates/place.md");
	app.files.set(persona.path, persona);
	app.files.set(other.path, other);
	const input = { value: "" };
	let saved = "";
	const suggest = new MarkdownNoteSuggest(app as unknown as App, input as HTMLInputElement, (path) => { saved = path; });
	assert.deepEqual(suggest.getSuggestions("PERSONA").map((file) => file.path), ["templates/template_persona.md"]);
	assert.deepEqual(suggest.getSuggestions("missing"), []);
	suggest.selectSuggestion(persona as never);
	assert.equal(saved, "templates/template_persona.md");
	assert.equal(input.value, "templates/template_persona.md");
});
