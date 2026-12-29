# PRM — Prepare, Roll, Memorize

PRM is a local-first workspace for running **Dungeons & Dragons 5.5** and **Call of Cthulhu 7th Edition**. Prepare sessions, connect clues and characters, and run encounters from the same campaign. Each game has its own SQLite library, images, history, and AI chats.

## Choose a game system

Choose a system on the home screen or use the switcher above **Settings** in the sidebar. Open the two libraries in separate tabs to work in both. Switching keeps each campaign in its original library.

| Library | Direct path | Rules and tools |
| --- | --- | --- |
| D&D 5.5 | `/systems/dnd55/` | Classes, levels, armor class, spell and monster sources, group initiative |
| Call of Cthulhu 7e | `/systems/coc7/` | Investigators, percentile checks, SAN, Luck, armor, DEX order and the Keeper screen |

In CoC, try the demo campaign or create a session and add a scene. Open its encounter, click an empty cell, then choose **Bestiary**, **Sanity**, or another rules category. The CoC reference opens on that tab. Search or switch tabs and insert the selected entry into the cell. Quick Rules lets you add a card, a section, or the whole set.

## Features

### Campaign Workspace

- Create, rename, complete, reopen, delete, export, and import campaigns.
- Keep campaign story, reusable notes, player characters, NPCs, locations, and factions together.
- Auto-save campaign edits with undo and redo support.
- Collapse long campaign sections while keeping data available.
- Reorder sessions from the campaign sidebar.
- Switch between campaign notes list view and graph view.
- Use mentions like `[Character Name]` to connect notes, scenes, entities, and graph nodes.
- Rename entities with an option to update bracketed mentions across the campaign.

### Sessions

- Create sessions manually or with an automatic date-based name.
- Rename, complete, reopen, delete, and auto-save sessions.
- Plan session scenes with structured fields:
  - scene summary
  - player goal
  - location
  - risk and pressure
  - success or failure outcome
- Add, collapse, and delete scenes.
- Keep session-level notes and scene-level notes.
- Track preparation checklist progress.
- Open or create linked combat encounters from scenes.
- Undo and redo session edits with keyboard shortcuts.

### Notes and Rich Text Editing

- Editable notes support lightweight markdown-style formatting.
- Supported note shortcuts:
  - `Ctrl+K` - add a character, NPC, or location mention
  - `Ctrl+B` - bold
  - `Ctrl+I` - italic
  - `Ctrl+]` - list
  - `Ctrl+[` - remove list
  - `Ctrl+1` to `Ctrl+6` - headings
  - `Ctrl+Q` - quote
- Mentions are rendered as inline links.
- `Ctrl+click` a mention to open the related entity in a modal.
- Multiple consecutive line breaks are preserved in editable fields.
- Copy formatted text for Word from supported note areas.
- Optional simplified notes mode hides note titles and focuses on plain note text.

### Characters, NPCs, Locations, and Factions

- Create and edit player characters, NPCs, locations, and factions.
- Store names, motivation, traits, descriptions, notes, and images. D&D adds race, class and level. CoC adds occupation, age, DEX, HP, SAN, Luck, key skills, injuries and mental state.
- Move entities between player characters and NPCs.
- Attach portraits or images from the image gallery.
- Collapse cards and note sections to keep large campaigns manageable.
- Open linked entities from mentions without leaving the current view.

### Campaign Graph

- Visualize campaign relationships generated from bracketed mentions.
- See campaign, session, scene, note, character, NPC, location, and unresolved mention nodes.
- Inspect node details and edit notes from the graph.
- Search the graph and switch between list and graph views.

### Combat Encounters

- Create encounter records linked to session scenes.
- Add monsters from the bestiary.
- Duplicate or delete monsters.
- Roll monster HP from available formulas.
- Track hit points, initiative, and combat participants.
- View encounters as a grid or focused monster preview.
- Import and export encounter data.
- Expand the board from its edges and drag panels to reposition them. Shrinking the grid asks for confirmation if panels would be removed. Pinch to zoom on Keeper images.
- In CoC, readied firearms get a +50 priority adjustment without changing base DEX. Armor reduces incoming damage.

### Bestiary

CoC uses its own catalog and custom creatures with percentile attacks, damage bonus, armor and SAN loss.

#### D&D catalog

- Browse local bestiary data from `database/bestiary`.
- Search monsters by name, type, and tags.
- Filter by source and favorites.
- Sort by challenge rating.
- View full monster stat blocks with traits, actions, reactions, legendary content, spells, saves, skills, speed, AC, HP, and ability modifiers.
- Open monster token images when available.
- Add monsters directly to an encounter.

### D&D Spells, Conditions, and Statuses

- Browse local spell data from `database/spells`.
- Search spells by name, level, school, and source.
- View spell cards with level, school, casting time, range, components, duration, source, and formatted entries.
- Resolve spell links inside monster and condition content.
- Browse conditions and statuses in a modal.
- Hover or click condition references from monster and spell text.

### Dice Tools

- Roll dice formulas from inline roll links and the dice calculator.
- Supports common dice expressions, modifiers, keep-highest syntax, averages, and critical indicators.

### Image Gallery

- Store campaign and general image assets locally.
- Supported categories include maps, scenes, tokens, characters, props, notes, and attachments.
- Upload images by selecting files or dragging them into the app.
- Create, rename, move, and delete subfolders.
- Rename, move, and delete images.
- Move selected files and folders between image categories or campaigns.
- Use protected `npc` and `players` folders for token and character categories.
- Attach gallery images to campaigns, characters, NPCs, locations, and scenes.

### AI Assistance

Open the assistant in a campaign or session. Connections are shared across systems. Each library keeps its own campaign prompts, conversations and changes. In CoC, the ruleset is fixed to CoC 7e.

Try `@bestiary create a marsh creature with DEX 65, armor 2 and a 45% bite`. Review and apply the draft. Then open a session and try `@encounter plan an ambush with that creature and an escape route`. Use its saved name in a new chat. Use `@rules` for rules questions and `@dice` for rolls.

Open **Settings → AI assistant** on localhost. The manager runs inside Settings and uses an external inference server. PRM does not install or start a model runtime.

1. In **AI connections**, enable Gemini or Ollama, or choose **Add connection**. The LM Studio template uses `http://127.0.0.1:1234/v1`. Enter the API base including the server's path prefix. OpenAI-compatible servers use `/models` and `/chat/completions` relative to this base. Ollama uses its native API at `http://127.0.0.1:11434/api` by default. Start the chosen server separately.
2. Save, then test the connection. If the server has no model listing, add the exact model ID manually. **My models → Configure → Test generation** sends a short test prompt to the selected compatible server. Check the server address before entering an optional API key. Changing the address clears a saved key.
3. Select a default under **My models**. Each browser remembers its choice. Existing chats keep their own selection. The model picker groups local and cloud entries and displays the connection name. A missing selection requires an explicit replacement. Local text generation works without Gemini credentials. Image generation still requires Gemini.
4. Use **Configure** for a per-model label, context limit and supported options. Ollama accepts a context size per request and starts from the legacy setting or 8192 tokens. The OpenAI-compatible context limit guides PRM's token budget. Configure the actual window on the server. Disable JSON mode if the endpoint rejects structured output options. PRM still validates changes proposed by the assistant.

Star frequently used models in the picker. Model settings let you archive Gemini entries and remove installed Ollama models. Removing a model from Ollama affects that server. If a prompt exceeds the configured context, review what is selected or raise the limit within the model’s capacity.

#### GGUF files and Hugging Face

Downloads default to `data/ai/models/`. If the data directory is a symlink or junction, new downloads default to `ai-models/` beside the link to avoid syncing large weights. The catalog shows the resolved destination and its disk space.

- **Catalog → Hugging Face** accepts a search term, `owner/repo` or a Hugging Face repository URL. Check the license, choose the quantization and files, and confirm the destination and available space. Memory estimates use the target machine's supplied free RAM, VRAM and KV cache costs. For restricted repositories, set `HF_TOKEN` in the server environment after obtaining access on Hugging Face.
- Downloads run on the backend and continue with Settings closed. The queue supports pause, resume, retry and cancel. On restart, pending downloads use the saved commit and actual partial file length. Completed entries show SHA-256 and whether Hub supplied a matching digest.
- **Catalog → GGUF library** accepts absolute server paths to existing files or directories. Scanning indexes files in place. Registered directories also appear in the download destination list. Removing entries keeps the files. Explicit disk deletion applies only to managed downloads.
- Select **Import into Ollama** to send the GGUF to an enabled Ollama server under a new tag. Ollama may use additional disk space. Downloading by Ollama tag is also available in **AI connections**. Keep that tab open during a native Ollama pull.
- For LM Studio, [import the GGUF](https://lmstudio.ai/docs/app/advanced/import-model) and enable its local server. For another compatible endpoint, deploy the file there and make it available via its chat API. Refresh PRM and link the matching model ID. Linking records the association without transferring data. A GGUF on disk alone cannot answer chat messages.
- Only configure trusted endpoints. Category labels affect grouping and do not enforce where a server processes prompts. PRM's server can also be reachable from the LAN. Keep it on a trusted network. Connection and file administration requires a same-origin browser session through localhost or the loopback IP.

- Save a Gemini API key from the app. It is written to the local `.env` file.
- Generate campaign story updates, notes, plot branches, scenes, outcomes, characters, NPCs, locations, and encounter suggestions.
- Configure which context is sent to AI.
- Review proposed changes in the diff, apply or dismiss them, and undo applied changes. Auto-apply is optional.
- Keep AI response history in the local SQLite database.
- Generate visual prompts for scenes.

Gemini requires a `GEMINI_API_KEY`.

### Import, Export, and Backups

- Export a single campaign as a JSON bundle.
- Export a single campaign archive with image assets.
- Export a full backup of the active library.
- Import campaign bundles or archives.
- Choose import strategies when importing full data.
- Campaign image assets can be moved to General or deleted when campaigns are removed, depending on settings.

### Settings

- Choose a light or dark theme separately for each library.
- Language selection.
- Simplified notes mode.
- Encounter view preferences.
- Language and model connections are shared. Campaign prompts and themes follow the selected library.

By default the API listens on 127.0.0.1. For a trusted LAN, set PRM_HOST to the intended interface address in .env. The campaign API has no user accounts. Keep it off public networks.

## Requirements

- Node.js 22.18+ (verified on 25.7.0)
- npm

## Running the App

The easiest way on Windows is:

```bat
run_project.bat
```

You can also run:

```bash
npm install
npm run project
```

The project launcher checks the local client files and starts the server. For development, `npm start` runs the watched server and Vite together.

## Useful Commands

```bash
npm test
npm run typecheck
npm run lint
npm run check:uk
```

`npm test` runs the main regression suite plus checks for archives, Drive, encounters, system isolation and CoC rules.

`npm run lint` runs ESLint and the Ukrainian encoding check.

`npm run check:uk` verifies that UTF-8 files with Ukrainian text were not damaged by replacement characters.

## Data Storage

The default storage root is `data/`. Set `PRM_DATA_DIR` to relocate it.

| Library | SQLite | Images | Reference data |
| --- | --- | --- | --- |
| D&D | `data/prm.sqlite` | `data/images/` | `database/` |
| CoC | `data/systems/coc7/coc7.sqlite` | `data/systems/coc7/images/` | `data/systems/coc7/database/` |

CoC initializes its bundled catalog locally. For D&D, the first launch starts `database:update`. Once the Bestiary bundle is ready, it starts `database:download-tokens` alongside the remaining downloads. When using the CLI directly, run both commands separately. Internet access is required. The workspace opens after both steps succeed. If a step fails, use **Update database** to retry. The local `database/.initialized` marker records successful setup. Existing installations without this marker also run setup once.

Reference databases are stored under:

```text
database/bestiary/
database/spells/
```

Export a `.prma.gz` backup separately for each system. To copy the entire installation, stop the server and copy the full data root, including SQLite sidecars, plus any customized D&D reference files. Raw databases may contain credentials. See [storage and archives](DATA_STRUCTURES.md).

## Project Structure

```text
server/      Express API (ESM TypeScript), SQLite storage layer, imports, exports, AI routes
src/         React application (Feature-Sliced Design: app, pages, widgets, features, entities, shared)
tests/       Node-based regression tests
scripts/     Local helper scripts
database/    Local D&D reference data
shared/      Game system registry, contracts and shared mechanics
data/        Local libraries and assets
```

## Technology

- React
- Vite
- Node.js 22.18+ (native TypeScript type-stripping + `node:sqlite`)
- Express
- SQLite (`node:sqlite` + FTS5)
- Local filesystem image assets
- Gemini, Ollama and OpenAI-compatible model connections

## Notes

This is a local workspace tool. It is designed to be customized for a GM’s campaign workflow, local reference data, and table-prep style.

For developers, see [Adding a game system](docs/game-systems.md) and [the project guide](AGENTS.md).
