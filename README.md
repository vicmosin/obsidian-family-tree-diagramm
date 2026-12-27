# Family Tree Diagram

Build an interactive family tree, timeline and map from the person notes in your vault. Relationships are read from note properties, so your data stays plain Markdown.

![screenshot](docs/screenshot.png)

## How it reads your notes

A note is a person when it has `type: family-tree`, or the `#family-tree` tag plus at least one relation or date (so overview notes tagged `#family-tree` aren't drawn as people). Relations come from the frontmatter:

```yaml
birth_date: 1931-11-09
birth_place: "[[Leeds, England]]"
death_date: 2024-03-03
child_of: ["[[Walter Miller]]", "[[Alice Miller]]"]
parent_of: "[[Susan Turner (Baker, Miller)]]"
married_to: "[[Helen Miller (Clark)]]"
siblings:
  - "[[Nicholas Miller]]"
  - "[[Teresa Miller]]"
type: family-tree
gender: m        # optional; for Russian names it's guessed from the patronymic (…вич / …вна)
photo: "[[george.jpg]]"  # optional, otherwise the first image embedded in the note
```

- **One side is enough.** `parent_of` on the father implies `child_of` on the daughter, `married_to` works both ways, and so on.
- If a child lists only one parent and that parent has exactly one spouse, the child is drawn under the couple (can be turned off in settings).
- Siblings with no known parents are kept together under a hollow "unknown parents" dot.
- The part in parentheses in the note name is shown as previous/maiden surnames.
- People who are linked but have no note yet appear as dashed cards. **Click one to create its note**, pre-filled with the relations already known.

All property names are configurable in settings.

### Templates and folders for new person notes

To use your own Markdown template when clicking a person without a note, open **Settings → Family Tree Diagram → Diagram → Template for new people** and search for a note in your vault. Selecting a suggestion saves its full path. You can also enter a vault-relative path, such as `Templates/Person.md` or `Templates/Person` (`.md` is optional). Leave it empty to keep the built-in layout.

The selected template file is excluded from the tree, even if it contains the person type or tag, or a relationship links to it.

Your template defines the properties and sections. Known parents, children, spouses and siblings are merged into the configured relationship properties, retaining uncertain links (`?`) and any relationships already in the template. Properties receiving known relationships become lists. Other property values are retained, including `type` and `tags` exactly as supplied. No type or tag is added to custom templates. Body-only templates stay body-only when there are no known relationships to add. The built-in layout still includes the configured person type and tag. YAML is re-serialized in the created note, so YAML comments and formatting are not retained. The template file itself is never changed. If it is missing or its YAML is invalid, a message is shown and no note is created.

For example, a template can contain:

```markdown
---
aliases: []
birth_date:
occupation:
research_status: pending
---
# {{title}}

## Biography

## Sources
```

`{{title}}` optionally inserts the person's full name in the body and string property values. Quote it when using it in YAML, for example `name: "{{title}}"`. Templates are plain Markdown; Templates date/time expressions and Templater scripts are not evaluated.

**Folder for new people** accepts a vault-relative folder pattern. Use `{{fullName}}` for the complete note name, including parenthesized maiden/previous surnames, with unsafe filename characters removed:

| Folder setting | Created note |
| --- | --- |
| `People` | `People/Jane Smith.md` |
| `People/{{fullName}}` | `People/Jane Smith/Jane Smith.md` |
| `People/{{fullName}}/Notes` | `People/Jane Smith/Notes/Jane Smith.md` |

A leading `/` also refers to the vault root, so `/People/{{fullName}}` works. Leave the setting empty to use Obsidian's default new-note location. Folder patterns work with both custom and built-in templates. `{{name}}` is accepted as an alias for `{{fullName}}`. Both use the same filename as the created note. This follows the person model's `fullName` convention; its separate `name` field omits parenthesized surnames. Other note properties are not expanded in folder settings. This affects newly created notes; existing notes are not moved or overwritten.

### Uncertain links and approximate dates

Put a `?` (or "maybe", "possibly", "возможно", "предположительно"…) next to a link to mark it as unconfirmed. It's drawn dashed with a **?**, and isn't used to guess the second parent:

```yaml
parent_of:
  - "[[Susan Turner (Baker, Miller)]]"
  - "[[Son abroad]] ?"
```

Dates may be approximate: `около 1895` / `1895?` → **~1895**, `до 1941` → **<1941**, `после 1945` → **>1945**, `1890-е` → **1890-е**, `1890–1895` → **~1890**.

Two people who share a child but aren't `married_to` each other are joined by a dashed line.

## Languages

The plugin speaks **English, German and Russian**: menus, settings, messages, the data check and the built-in historical events. It follows Obsidian's own language (Settings → General → Language) and falls back to English for other languages. To choose another, use Settings → Family Tree Diagram → Language. Command names switch after Obsidian restarts.

Relationship labels have their own language setting, so a German interface can show Russian kinship terms and vice versa.

Notes can be written in any of the three languages. Approximate dates (`около 1895`, `um 1895`, `about 1895`, `1890-е`, `1890er`, `1890s`, `до/vor/before 1945`), uncertainty words (`возможно`, `vermutlich`, `maybe`, `?`) and gender values (`м/ж`, `m/w`, `m/f`) are understood in all of them.

## Relationship labels

Right-click your own card → **This is me** (or Settings → Me, or the command *Set current note as me*). Every card then shows how that person is related to you, in English (father, first cousin once removed, great-uncle, sister-in-law…), German (Vater, Cousine zweiten Grades, Großonkel, Schwägerin, Schwippschwager…) or Russian (отец, двоюродная тётя, троюродный брат, внучатый племянник, тесть, свекровь, золовка, сват…).

- Hover any card to highlight the chain of people connecting it to you.
- Right-click → **Show relationships to this person** to see the tree from someone else's point of view (✕ in the toolbar to go back).
- The tag button in the toolbar toggles labels. In code blocks use `labels: false`.
- Labels ending in **?** go through an uncertain link.

## Timeline

The calendar button in the toolbar (or the command **Open family timeline**) switches the view to lifelines on a time axis.

![timeline](docs/timeline.png)

- Each person is a bar from birth to death. Approximate dates fade out, people still alive end in an arrow at today, and someone with no death date who'd be over 105 gets a faded end.
- Circles on a bar are that person's children being born (hover for name and the parent's age).
- Move the mouse over the chart: a cursor shows the year and **everyone's age at that moment**.
- Historical events are shaded bands; edit them in Settings → Timeline (one per line, `1939-1945 World War II`). The built-in list matches the interface language until you change it.
- **By family** orders rows like the tree (generation by generation, couples together); **By birth** sorts by birth year.
- Focus mode, search, relationship labels and the right-click menu work the same as in the tree. People without any dates are listed under the chart.
- Embed: ```` ```family-timeline ```` with the same options as `family-tree` (`root`, `depth`, `height`, `labels`) plus `order: birth`.

## Map

The map button in the toolbar (or **Open family map**) shows where people were born ★, lived ⌂ and died †, with each person's route as a line (blue/pink; dashed if a place is uncertain).

```yaml
birth_place: "[[Leeds, England]]"            # links to place notes, or plain text
lived_in:
  - "[[Manchester]] 1949-1955"              # years are optional
  - "[[Liverpool]] 1956-1990"
death_place: "[[Toronto]]"
```

- **Coordinates live in place notes**, so they stay in your vault and travel with it. A place note is any note with `type: place` or with coordinates, in any folder:

  ```yaml
  ---
  type: place
  location: [53.8, -1.55]   # same format as the Map View plugin; `geo: 53.8, -1.55` also works
  aliases: [Loidis]         # former or other names; text and links using them find this note
  ---
  Notes about this place.
  ```

- A place is matched to its note by link, by file name or by alias, ignoring case. So `birth_place: Leeds` and `birth_place: "[[Leeds]]"` both find `Leeds.md` wherever it is.
- **Find coordinates for places** (command, the 📍 button on the map, or Settings → Map) looks places up on OpenStreetMap. You check each match before it's saved. Coordinates are written to the place's note, and places without a note get one: in **Folder for place notes** if you set it, otherwise in Obsidian's *Default location for new notes* (Settings → Files and links).
- Versions before 1.1.0 kept coordinates for places without a note in the plugin's data, which is lost if the plugin is removed. Run **Move remembered place coordinates into notes** (or the button in Settings → Map) once to turn them into place notes.
- When a value has a link plus text ("предположительно рядом [[Leeds, England]]", "maybe near [[Leeds, England]]"), only the link counts and the place is marked uncertain.
- Click a pin for everyone connected to that place (with relationship labels). The slider at the bottom shows only what happened up to a given year.
- **Online / offline:** the map uses OpenStreetMap tiles when there's a connection. Country borders are built into the plugin and drawn underneath, so without internet you still get borders, pins, names and routes (marked "Offline — built-in map").
- Embed with ```` ```family-map ````, same options as the other blocks.
- Privacy: only place names (when you press Search) and map-tile requests go to OpenStreetMap. Nothing about people leaves your vault. See [Network use](#network-use).

## Data check

Command **Check family tree data** lists:

- **Links written on one side only** (e.g. George says `parent_of: Susan` but Susan has no `child_of: George`), with a button that adds all the missing reverse links. Uncertain links stay uncertain, and text/list properties keep their format.
- **Suspicious dates**: died before birth, parent younger than 13 or very old at a child's birth, child born after a parent's death, born more than 105 years ago with no death date. Approximate dates are skipped.
- **Structure problems**: more than two parents, spouse also listed as parent/child, someone being their own ancestor.
- **People without a note** and **no birth date** (collapsed).

## Using it

- Ribbon icon / command **Open family tree** opens a full-tab view.
  - Drag to pan, wheel or pinch to zoom.
  - Click a card to open the note, Ctrl/Cmd+click to open it in a new tab, right-click for more (focus, relationships, "This is me").
  - The person toggle switches between **everyone** and **focus mode** (ancestors and descendants ±N generations, plus aunts/uncles and spouses).
  - Opening a person note highlights it in the tree (or re-centres the focus).
  - "Find person…" searches by name.
- Command **Show family tree of current person** opens the view focused on the active note.
- Right-click menu of any note (file explorer, the note's ⋯ menu, tab header, or inside the note text): **Show in family tree** on a person note, **Open family tree** on any other note.
- Embed in any note with a code block:

  ````
  ```family-tree
  root: [[George Miller]]
  depth: 2
  height: 500
  ```
  ````

  Without `root`, a block inside a person note focuses on that person; elsewhere it shows everyone (`root: all` forces everyone). In embeds use Ctrl/Cmd+wheel to zoom so normal scrolling still works.

## Installation

- **Community plugins:** Settings → Community plugins → Browse → search for "Family Tree Diagram" → Install → Enable.
- **Manual:** download `family-tree-diagram-<version>.zip` from the [latest release](https://github.com/vicmosin/obsidian-family-tree-diagramm/releases/latest), unzip it into `<vault>/.obsidian/plugins/` (it contains the `family-tree-diagram` folder), then enable the plugin under Settings → Community plugins.

## Network use

The tree, timeline, relationship labels and data check work fully offline. Only the map uses the network, and only these two OpenStreetMap services:

| Service | When | What is sent |
| --- | --- | --- |
| [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) (`tile.openstreetmap.org`) | While the map view is open and online | Requests for map images of the area you're looking at |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) (`nominatim.openstreetmap.org`) | Only when you press **Search** in *Find coordinates for places* | The place names listed in that dialog, one request per second |

No names, dates or other details about people are ever sent. Without a connection the map falls back to country borders bundled with the plugin. There is no telemetry, no account and nothing to pay for.

## Development

- `npm install`, then `npm run dev` rebuilds on change (symlink the folder into a test vault's plugins directory).
- `npm test` runs the parsing, layout, kinship and timeline tests.
- `npm run lint` runs [Obsidian's ESLint plugin](https://github.com/obsidianmd/eslint-plugin), the same checks the Community directory uses, including manifest validation, and stylelint with the directory's CSS checks (no duplicate properties, no `!important`, features supported by Obsidian's Chromium).

### Releasing

First run `npm version patch` (or `minor` / `major`), or edit `version` in `manifest.json`, `package.json` and `versions.json` on GitHub, and merge that into `main`. Then either:

- **On GitHub:** Actions → **Release Obsidian plugin** → **Run workflow** on `main`. When it finishes, open Releases, edit the new draft, add release notes and select **Publish release**. Publishing creates the version tag.
- **From the command line:** `git push --follow-tags` after `npm version`. The tag starts the same workflow.

The [release workflow](.github/workflows/release.yml) checks the tag matches the manifest, lints, tests, builds, attests the files and creates a draft release with `main.js`, `manifest.json`, `styles.css` and a zip for manual installs. If the release already exists, it replaces those files instead.

## License

[MIT](LICENSE) © Victor Mosin

The plugin bundles these open-source components:

- [Leaflet](https://leafletjs.com) (BSD-2-Clause): map rendering. Its stylesheet is included in `styles.css` with its license notice.
- [world-atlas](https://github.com/topojson/world-atlas) (ISC) with [Natural Earth](https://www.naturalearthdata.com) data (public domain): the offline country borders.
- [topojson-client](https://github.com/topojson/topojson-client) (ISC): reads the bundled borders.
- [dagre](https://github.com/dagrejs/dagre) (MIT): tree layout.

Map tiles and place search © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License.
