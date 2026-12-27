import { test } from "node:test";
import assert from "node:assert/strict";
import type { App } from "obsidian";
import { parseYaml, mockApp, TFile, TFolder } from "./obsidian-mock";
import { DEFAULT_FIELDS, FamilyGraph, Person } from "../src/model";
import { DEFAULT_SETTINGS } from "../src/settings";
import { renderPersonTemplate } from "../src/personTemplate";
import { createPersonNote } from "../src/personNotes";

const person: Person = { id: "ghost:Jane Smith", fullName: "Jane Smith", name: "Jane Smith", linktext: "Jane Smith", ghost: true, gender: undefined };
const settings = () => ({ ...DEFAULT_SETTINGS, fields: { ...DEFAULT_FIELDS } });
const properties = (note: string) => parseYaml(note.match(/^---\n([\s\S]*?)\n---/)![1]) as Record<string, unknown>;

function family() {
	const graph = new FamilyGraph();
	graph.persons.set(person.id, person);
	for (const name of ["Parent", "Child", "Spouse", "Sibling"]) {
		graph.persons.set(name, { id: name, name, fullName: name, ghost: false, path: `${name}.md`, gender: undefined });
	}
	graph.addParent("Parent", person.id);
	graph.addParent(person.id, "Child", true);
	graph.addSpouses(person.id, "Spouse");
	graph.addSiblings(person.id, "Sibling", true);
	return graph;
}

test("templates keep user properties and body, merging all four known relationship types", () => {
	const template = '---\nbirth_date: "1900-01-02"\noccupation: Teacher\ncustom:\n  research: pending\nchild_of: "[[Another parent]]"\ntags: [research]\ntype: biography\n---\n# {{title}}\n\n## My sections\n';
	const result = renderPersonTemplate(template, person, family(), settings());
	assert.deepEqual(properties(result), {
		birth_date: "1900-01-02", occupation: "Teacher", custom: { research: "pending" },
		child_of: ["[[Another parent]]", "[[Parent]]"], parent_of: ["[[Child]] ?"],
		married_to: ["[[Spouse]]"], siblings: ["[[Sibling]] ?"],
		tags: ["research"], type: "biography",
	});
	assert.ok(result.endsWith("# Jane Smith\n\n## My sections\n"));
	assert.equal(template.includes("# {{title}}"), true, "source template remains untouched");
});

test("configured property names and person markers are respected", () => {
	const s = settings();
	s.fields.childOf = "parents";
	s.typeValue = "relative";
	s.tag = "people";
	const fm = properties(renderPersonTemplate('---\nparents:\n  - "[[Parent]]"\ntype: relative\ntags: "#people research"\n---\nBody', person, family(), s));
	assert.deepEqual(fm.parents, ["[[Parent]]"]);
	assert.equal(fm.child_of, undefined);
	assert.equal(fm.type, "relative");
	assert.equal(fm.tags, "#people research");
});

test("existing relation aliases resolving to the same file are not duplicated", () => {
	const result = renderPersonTemplate('---\nchild_of: "[[Parent alias|Dad]]"\n---\n', person, family(), settings(),
		(other) => other.fullName,
		(link) => link === "Parent alias" ? "Parent" : link);
	assert.deepEqual(properties(result).child_of, ["[[Parent alias|Dad]]"]);
});

test("a template's uncertainty does not hide a known certain relationship", () => {
	const fm = properties(renderPersonTemplate('---\nchild_of: "[[Parent]] ?"\n---\n', person, family(), settings()));
	assert.deepEqual(fm.child_of, ["[[Parent]] ?", "[[Parent]]"]);
});

test("body-only and empty templates work without adding built-in sections or blank properties", () => {
	const graph = new FamilyGraph();
	for (const body of ["", "# {{title}}\nPersonal sections\n"]) {
		const result = renderPersonTemplate(body, person, graph, settings());
		assert.equal(result, body.replace("{{title}}", person.fullName));
		assert.ok(result.endsWith(body.replace("{{title}}", person.fullName)));
		assert.equal(result.includes("Biography"), false);
	}
});

test("custom templates preserve absent, empty and custom type and tag properties", () => {
	for (const markers of [
		{},
		{ type: null, tags: [] },
		{ type: ["biography", "research"], tags: ["personal", "#sources"] },
		{ type: "biography", tags: "personal, sources" },
	]) {
		const source = `---\n${Object.entries(markers).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n")}\noccupation: Teacher\n---\n# {{title}}`;
		const result = renderPersonTemplate(source, person, family(), settings());
		const fm = properties(result);
		for (const key of ["type", "tags"]) {
			assert.equal(Object.hasOwn(fm, key), Object.hasOwn(markers, key));
			assert.deepEqual(fm[key], (markers as Record<string, unknown>)[key]);
		}
		assert.equal(fm.occupation, "Teacher");
		assert.deepEqual(fm.child_of, ["[[Parent]]"]);
	}
});

test("title substitution keeps YAML valid for punctuation and nested property values", () => {
	const named = { ...person, fullName: 'Jane: "Smith" $&' };
	const result = renderPersonTemplate('---\nname: "{{title}}"\naliases: ["{{title}}"]\ncustom:\n  person: "{{title}}"\n---\n# {{title}}', named, family(), settings());
	assert.equal(properties(result).name, named.fullName);
	assert.deepEqual(properties(result).aliases, [named.fullName]);
	assert.deepEqual(properties(result).custom, { person: named.fullName });
	assert.ok(result.endsWith(`# ${named.fullName}`));
});

test("CRLF frontmatter and BOM are supported, and the body is retained", () => {
	const result = renderPersonTemplate('\uFEFF---\r\noccupation: Teacher\r\n---\r\n# {{title}}\r\n', person, family(), settings());
	assert.equal(properties(result).occupation, "Teacher");
	assert.ok(result.endsWith("# Jane Smith\r\n"));
});

test("invalid YAML, non-property frontmatter and an unclosed block are rejected", () => {
	for (const source of ["---\ninvalid: [\n---\n", "---\n- list\n---\n", "---\ntext\n---\n", "---\nname: Jane\n"]) {
		assert.throws(() => renderPersonTemplate(source, person, family(), settings()));
	}
});

test("person notes use the default, literal or parametrized folder", async () => {
	for (const [defaultFolder, configured, expected] of [
		["Inbox", "", "Inbox/Jane Smith.md"],
		["/", "", "Jane Smith.md"],
		["Inbox", "People", "People/Jane Smith.md"],
		["Inbox", "People/{{name}}", "People/Jane Smith/Jane Smith.md"],
		["Inbox", "People/{{fullName}}", "People/Jane Smith/Jane Smith.md"],
		["Inbox", " /People/{{name}}/Notes/ ", "People/Jane Smith/Notes/Jane Smith.md"],
		["/", "{{name}}", "Jane Smith/Jane Smith.md"],
	] as const) {
		const app = mockApp(defaultFolder);
		const s = { ...settings(), newPersonFolder: configured };
		const result = await createPersonNote(app as unknown as App, person, family(), s);
		assert.equal(result.status, "created");
		const file = app.files.get(expected) as TFile;
		assert.ok(file, expected);
		assert.ok(file.content.includes("## Biography"), "built-in template is preserved");
		assert.equal(properties(file.content).type, "family-tree");
		assert.deepEqual(properties(file.content).tags, ["#family-tree"]);
		assert.deepEqual(properties(file.content).parent_of, ["[[Child]] ?"]);
		const folder = expected.slice(0, expected.lastIndexOf("/"));
		if (expected.includes("/")) assert.ok(app.files.get(folder) instanceof TFolder);
	}
});

test("fullName folder variable keeps the author's parenthesized surname convention", async () => {
	const app = mockApp("Inbox");
	const named = { ...person, name: "Susan Turner", fullName: "Susan Turner (Baker, Miller)", linktext: "Susan Turner (Baker, Miller)" };
	await createPersonNote(app as unknown as App, named, family(), { ...settings(), newPersonFolder: "People/{{fullName}}" });
	assert.ok(app.files.has("People/Susan Turner (Baker, Miller)/Susan Turner (Baker, Miller).md"));
});

test("creation reads a fresh vault template, merges relationships, and never modifies it", async () => {
	const app = mockApp("Inbox");
	const template = new TFile("Templates/Person.md");
	template.content = '---\noccupation: Teacher\n---\n# {{title}}\n## Research';
	app.files.set(template.path, template);
	const s = { ...settings(), newPersonTemplate: template.path, newPersonFolder: "People/{{name}}" };
	const result = await createPersonNote(app as unknown as App, person, family(), s);
	assert.equal(result.status, "created");
	const file = app.files.get("People/Jane Smith/Jane Smith.md") as TFile;
	assert.equal(properties(file.content).occupation, "Teacher");
	assert.equal(Object.hasOwn(properties(file.content), "type"), false);
	assert.equal(Object.hasOwn(properties(file.content), "tags"), false);
	assert.deepEqual(properties(file.content).child_of, ["[[Parent]]"]);
	assert.ok(file.content.endsWith("# Jane Smith\n## Research"));
	assert.ok(template.content.includes("{{title}}"));
});

test("a template path without .md resolves the existing Markdown note", async () => {
	const app = mockApp("Inbox");
	const template = new TFile("templates/template_persona.md");
	template.content = "---\nresearch_status: pending\n---\n## Sources\n";
	app.files.set(template.path, template);
	const result = await createPersonNote(app as unknown as App, person, family(), { ...settings(), newPersonTemplate: "templates/template_persona" });
	assert.equal(result.status, "created");
	const file = app.files.get("Inbox/Jane Smith.md") as TFile;
	assert.equal(properties(file.content).research_status, "pending");
	assert.deepEqual(properties(file.content).child_of, ["[[Parent]]"]);
});

test("template errors distinguish a missing note from invalid YAML", async () => {
	const app = mockApp("Inbox");
	const s = { ...settings(), newPersonTemplate: "templates/template_persona" };
	const missing = await createPersonNote(app as unknown as App, person, family(), s);
	assert.equal(missing.status, "template-error");
	if (missing.status === "template-error") assert.equal(missing.reason, "missing");
	const template = new TFile("templates/template_persona.md");
	template.content = "---\ninvalid: [\n---\n";
	app.files.set(template.path, template);
	const invalid = await createPersonNote(app as unknown as App, person, family(), s);
	assert.equal(invalid.status, "template-error");
	if (invalid.status === "template-error") assert.equal(invalid.reason, "invalid");
});

test("folder variables use the sanitized filename and replace repeated occurrences literally", async () => {
	const app = mockApp("Inbox");
	const named = { ...person, fullName: 'Jane: "Smith" $&', linktext: 'Jane: "Smith" $&' };
	const result = await createPersonNote(app as unknown as App, named, family(), { ...settings(), newPersonFolder: "People/{{name}}/{{name}}" });
	assert.equal(result.status, "created");
	assert.ok(app.files.has("People/Jane Smith $&/Jane Smith $&/Jane Smith $&.md"));
});

test("Obsidian's default folder is used literally, without expanding placeholders", async () => {
	const app = mockApp("Inbox/{{name}}");
	await createPersonNote(app as unknown as App, person, family(), settings());
	assert.ok(app.files.has("Inbox/{{name}}/Jane Smith.md"));
});

test("missing and invalid templates create neither notes nor person folders", async () => {
	for (const content of [undefined, "---\ninvalid: [\n---\n"]) {
		const app = mockApp("Inbox");
		if (content !== undefined) {
			const template = new TFile("Templates/Person.md");
			template.content = content;
			app.files.set(template.path, template);
		}
		const before = [...app.files.keys()];
		const result = await createPersonNote(app as unknown as App, person, family(), { ...settings(), newPersonTemplate: "Templates/Person.md", newPersonFolder: "People/{{name}}" });
		assert.equal(result.status, "template-error");
		assert.deepEqual([...app.files.keys()], before);
	}
});

test("an existing destination is never overwritten", async () => {
	const app = mockApp("People");
	const file = new TFile("People/Jane Smith/Jane Smith.md");
	file.content = "Existing research";
	app.files.set(file.path, file);
	const result = await createPersonNote(app as unknown as App, person, family(), { ...settings(), newPersonFolder: "People/{{name}}" });
	assert.deepEqual(result, { status: "exists", path: file.path });
	assert.equal(file.content, "Existing research");
});
