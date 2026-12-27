import { parseYaml, stringifyYaml } from "obsidian";
import { extractRelLinks, FamilyGraph, Person, RELATION_FIELDS } from "./model";
import type { FamilyTreeSettings } from "./settings";

type TemplateSettings = Pick<FamilyTreeSettings, "fields" | "typeValue" | "tag">;

const asList = (value: unknown): unknown[] => value == null || value === "" ? [] : Array.isArray(value) ? (value as unknown[]).slice() : [value];

/** Render a vault Markdown template without executing scripts or changing the template itself. */
export function renderPersonTemplate(
	template: string,
	person: Person,
	graph: FamilyGraph,
	settings: TemplateSettings,
	linkFor: (other: Person) => string = (other) => other.linktext ?? other.fullName,
	resolveLink: (link: string) => string = (link) => link.replace(/\.md$/, "")
): string {
	const source = template.replace(/^\uFEFF/, "");
	let body = source;
	let properties: Record<string, unknown> = {};
	if (/^---[ \t]*(?:\r?\n|$)/.test(source)) {
		const match = source.match(/^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m);
		if (!match) throw new Error("Unclosed template frontmatter");
		const parsed: unknown = parseYaml(match[1]);
		if (parsed != null && (typeof parsed !== "object" || Array.isArray(parsed))) {
			throw new Error("Template frontmatter must contain properties");
		}
		properties = (parsed ?? {}) as Record<string, unknown>;
		body = source.slice(match[0].length);
	}

	// Substitute after parsing YAML so names containing quotes or colons stay valid property values.
	const substitute = (value: unknown): unknown => {
		if (typeof value === "string") return value.replace(/\{\{title\}\}/g, () => person.fullName);
		if (Array.isArray(value)) return value.map(substitute);
		if (value && typeof value === "object" && !(value instanceof Date)) {
			return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, substitute(v)]));
		}
		return value;
	};
	properties = substitute(properties) as Record<string, unknown>;
	body = body.replace(/\{\{title\}\}/g, () => person.fullName);

	const relations = {
		childOf: [...graph.get(graph.parents, person.id)].map((id) => ({ id, uncertain: graph.isUncertain("parent", id, person.id) })),
		parentOf: [...graph.get(graph.children, person.id)].map((id) => ({ id, uncertain: graph.isUncertain("parent", person.id, id) })),
		marriedTo: [...graph.get(graph.spouses, person.id)].map((id) => ({ id, uncertain: graph.isUncertain("spouse", person.id, id) })),
		siblings: [...graph.get(graph.siblings, person.id)].map((id) => ({ id, uncertain: graph.isUncertain("sibling", person.id, id) })),
	};
	for (const field of RELATION_FIELDS) {
		const known = relations[field];
		if (!known.length) continue;
		const key = settings.fields[field];
		const existing = properties[key];
		const values = asList(existing);
		for (const { id, uncertain } of known) {
			const target = linkFor(graph.persons.get(id)!);
			const duplicate = extractRelLinks(values).some((link) =>
				resolveLink(link.link) === resolveLink(target) && (!link.uncertain || uncertain)
			);
			if (!duplicate) values.push(`[[${target}]]${uncertain ? " ?" : ""}`);
		}
		properties[key] = values;
	}

	// Keep the user's other type values, while ensuring this note remains a person in the diagram.
	const type = settings.typeValue || "family-tree";
	const types = asList(properties.type);
	if (!types.includes(type)) types.push(type);
	properties.type = types.length === 1 ? types[0] : types;
	const tag = settings.tag || "family-tree";
	const tags = typeof properties.tags === "string" ? properties.tags.split(/[\s,]+/).filter(Boolean) : asList(properties.tags);
	if (!tags.some((v) => typeof v === "string" && v.replace(/^#/, "").toLowerCase() === tag.toLowerCase())) tags.push(tag);
	properties.tags = tags;
	return `---\n${stringifyYaml(properties)}---\n${body}`;
}
