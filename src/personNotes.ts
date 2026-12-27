import { App, normalizePath, TFile, TFolder } from "obsidian";
import { t } from "./i18n";
import { FamilyGraph, Person } from "./model";
import { renderPersonTemplate } from "./personTemplate";
import type { FamilyTreeSettings } from "./settings";

export type CreatePersonResult =
	| { status: "created"; file: TFile }
	| { status: "exists"; path: string }
	| { status: "template-error"; reason: "missing" | "not-markdown" | "read" | "invalid"; error?: unknown };

/** Prepare content before writing, and never replace an existing person note. */
export async function createPersonNote(app: App, person: Person, graph: FamilyGraph, settings: FamilyTreeSettings): Promise<CreatePersonResult> {
	const name = (person.linktext ?? person.fullName).replace(/[\\/:*?"<>|]/g, "");
	const folderSetting = settings.newPersonFolder.trim();
	const folder = normalizePath(folderSetting
		? folderSetting.replace(/\{\{(?:fullName|name)\}\}/g, () => name)
		: app.fileManager.getNewFileParent("").path);
	const path = normalizePath(folder ? `${folder}/${name}.md` : `${name}.md`);
	if (app.vault.getAbstractFileByPath(path)) return { status: "exists", path };

	let content: string;
	const templatePath = settings.newPersonTemplate.trim();
	if (templatePath) {
		const normalized = normalizePath(templatePath);
		const template = app.vault.getFileByPath(normalized) ?? app.vault.getFileByPath(`${normalized}.md`);
		if (!template) return { status: "template-error", reason: "missing" };
		if (template.extension !== "md") return { status: "template-error", reason: "not-markdown" };
		let source: string;
		try {
			source = await app.vault.read(template);
		} catch (error) {
			return { status: "template-error", reason: "read", error };
		}
		try {
			content = renderPersonTemplate(
				source, person, graph, settings,
				(other) => {
					const target = other.path ? app.vault.getFileByPath(other.path) : null;
					return target ? app.metadataCache.fileToLinktext(target, path, true) : other.linktext ?? other.fullName;
				},
				(link) => app.metadataCache.getFirstLinkpathDest(link, path)?.path ?? link.replace(/\.md$/, "")
			);
		} catch (error) {
			return { status: "template-error", reason: "invalid", error };
		}
	} else content = defaultPersonNote(person, graph, settings);

	if (folder && !(app.vault.getAbstractFileByPath(folder) instanceof TFolder)) await app.vault.createFolder(folder);
	return { status: "created", file: await app.vault.create(path, content) };
}

function defaultPersonNote(person: Person, graph: FamilyGraph, settings: FamilyTreeSettings): string {
	const g = graph;
	const f = settings.fields;
	const link = (id: string, uncertain: boolean) => {
		const other = g.persons.get(id)!;
		return `"[[${other.ghost ? other.linktext : other.fullName}]]${uncertain ? " ?" : ""}"`;
	};
	const list = (ids: Set<string>, uncertain: (other: string) => boolean) =>
		ids.size ? "\n" + [...ids].map((id) => `  - ${link(id, uncertain(id))}`).join("\n") : "";

	return [
		"---",
		`${f.birthDate}: `,
		`${f.birthPlace}: `,
		`${f.deathDate}: `,
		`${f.childOf}:${list(g.get(g.parents, person.id), (o) => g.isUncertain("parent", o, person.id))}`,
		`${f.parentOf}:${list(g.get(g.children, person.id), (o) => g.isUncertain("parent", person.id, o))}`,
		`${f.marriedTo}:${list(g.get(g.spouses, person.id), (o) => g.isUncertain("spouse", person.id, o))}`,
		`${f.siblings}:${list(g.get(g.siblings, person.id), (o) => g.isUncertain("sibling", person.id, o))}`,
		"tags:",
		`  - "#${settings.tag || "family-tree"}"`,
		`type: ${settings.typeValue || "family-tree"}`,
		"---",
		"",
		`# ${person.fullName}`,
		"",
		...t().newPerson.headings.flatMap((h) => [`## ${h}`, ""]),
	].join("\n");
}
