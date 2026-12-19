# ConfigKit Coding Studio

ConfigKit Coding Studio is an in-site visual programming workspace at
[https://huynhw19.github.io/coding-studio.html](https://huynhw19.github.io/coding-studio.html).

## What it includes

- Blockly visual programming with Logic, Loops, Math, Text, Lists, Colour, Variables and Functions, plus ConfigKit stage and sprite blocks.
- Extension packs for **Project Data**, **Geometry & Utilities**, **Broadcast Events+**, **Sound Lab**, **Game Inventory** and **Dice & Probability**, alongside motion, pointer, collision, cloning, platformer physics, health/lives, scoring, drawing, animation and timing tools.
- **Sound Lab** adds 12 JavaScript stage blocks for tones, notes, chords, tempo, waveform, volume and rests. It uses the browser Web Audio API and creates audio only when a project runs.
- **Dice & Probability** adds eight JavaScript and Python expression blocks for inclusive random integers, random decimals, dice rolls, coin flips, percentage checks, random signs, random list selection and non-mutating list shuffles. Python output uses self-contained calls to the standard-library `random` module.
- **Data Storage** adds five blocks for saving, loading, checking, deleting and clearing key-value data. JavaScript uses browser local storage with a ConfigKit-specific key prefix; Python output uses a `project_storage` dictionary for the current run. Browser storage may be unavailable in private or restricted contexts, in which case JavaScript operations fail safely without crashing the project.
- **JSON & Structured Data** adds four JavaScript and Python blocks: convert a value to JSON text, parse JSON text (returning `null`/`None` for invalid JSON in JavaScript; Python uses `json.loads`), count list items and read an object's property names. These blocks make it easier to exchange structured project data without adding a separate dependency.
- **Game Inventory** adds seven blocks for adding, removing, checking, counting and reading collected items, with project save/restore support.
- JavaScript and Python code generation from the same block workspace. Python is generated for export; it is not executed in the browser.
- A JavaScript runner isolated in a sandboxed iframe with a restrictive Content Security Policy and a five-second run limit. Stage-specific blocks are routed to the built-in sprite stage runtime.
- A 400 × 300 sprite stage with costumes, sound uploads, drawing, collision checks, movement, scoring, health, lives and simple physics.
- Program output, code copy and code download.
- Browser-local project save/open, portable JSON import/export, and optional private ConfigKit Drive save/open.
- Multi-file HTML/CSS/JavaScript editing with a sandboxed preview, snapshots and short learning challenges.
- Starter projects and a responsive layout for desktop and mobile.

## Text Tools extension

The **Text Tools** source module (`extensions/text-tools.js`) defines six JavaScript and Python Blockly blocks: contains, starts with, ends with, replace all matching text, split text into lines, and join a list with newline separators. These are pure expressions and do not require browser permissions or network access. The module expects Blockly, `ConfigKitWorkspace`, and `ConfigKitToolbox` to be initialized before it runs.

## Project storage and privacy

Projects are saved locally in this browser when you use Save. You can export a portable JSON project file for backup or transfer. If you explicitly choose **Save to Drive**, the project is uploaded to your private ConfigKit Drive; **Open from Drive** retrieves it again. Live collaboration uses a temporary Supabase Realtime room, and anyone with its invite link can edit while connected. Share room links only with intended collaborators. Clearing browser site data can remove local-only projects.

Project Data values are part of the stage snapshot, so they travel with a saved or exported project. Keys are limited to 80 characters and stored string values to 2,000 characters.

The Blockly library is loaded from the unpkg CDN. An internet connection is required for the editor to initialize.

## Scope and runtime notes

Coding Studio is an original ConfigKit workspace powered by Blockly, not a fork of Scratch. JavaScript stage blocks control the built-in sprite stage. Ordinary JavaScript projects run in a sandboxed iframe; stage-specific scripts use the stage runtime so they can access sprites, drawing and game state. HTML/CSS/JavaScript previews run in a sandboxed iframe.

Python is code-generation only and is not executed in the browser. Some stage-specific Python generators are illustrative placeholders rather than a complete Python game runtime. The workspace does not currently provide Scratch's full event scheduler, sprite costume editor, or audio engine parity.


## ConfigKit Toolbox extension

The **ConfigKit Toolbox** extension adds eight Blockly blocks for project events and browser interactions:

- **When stop clicked** — run a script when the stage Stop button is pressed.
- **When any key / selected key pressed** — respond to any key or keys such as Delete, Backspace, Shift, Control, Alt, Enter, Escape, Tab, Space and the arrow keys.
- **Ask … and wait** — show a question prompt and return the entered text.
- **Show message** and **Confirm** — display a message or return a yes/no confirmation.
- **Redirect to website** — validate the address and allow only HTTP or HTTPS; ask for confirmation before leaving Coding Studio.
- **Current website URL** — read the current page address.
- **Wait seconds** — pause an asynchronous JavaScript script.

Keyboard events are ignored while a text field, select, or editable area has focus. The redirect block does not allow other URL schemes and always asks before navigation. JavaScript blocks run in the existing Coding Studio stage runtime; Python output is provided for export only.


## Blockly Custom Blocks extension

Enable **Blockly Custom Blocks** in the Coding Studio extension catalogue to add 39 original blocks:

- **Sprite identity and movement:** set/read sprite name and movement speed, face a random direction, move steps, turn left/right, go to stage centre, set X/Y, read direction and change/read size.
- **Visibility and game state:** test/toggle visibility, set/change/read health, read lives, and change the backdrop.
- **Stage and maths:** read stage width/height, round to decimal places, clamp a number, test evenness, calculate percentages, absolute values and range checks, and generate random X/Y values or booleans.
- **Text and time:** reverse text, count words, test whether text contains a phrase, and read the current date/time.
- **Timing:** wait for a random number of seconds.

Every block has JavaScript and Python generator registration. JavaScript blocks use the Coding Studio stage runtime; Python output is intended for export and may require adaptation for a separate Python runtime.

## Scratch Project Loader

Coding Studio can load a public Scratch project URL or a local Scratch 3 `.sb3` archive. URL loading uses the public Scratch project endpoint and offers the original project in Scratch's embedded player. Local SB3 loading reads `project.json` in the browser, enforces a 50 MB file limit, and keeps the original archive available for download; users can open it in TurboWarp for playback.

The loader also converts Scratch blocks (including nested inputs and next-block chains) into editable **Scratch Instruction** Blockly blocks. These preserve each source opcode and a compact summary of its fields/inputs as an editable visual inventory. This is a transparent compatibility representation, not a semantic one-to-one translation: Scratch event scheduling, extensions, costumes, sounds and unsupported block runtime behaviour remain in the original SB3 project and are not falsely represented as executable Blockly equivalents. The generated JavaScript/Python for these imported instruction blocks is descriptive comments only.


## JavaScript Extension Loader

The **Load JavaScript Extension** panel accepts a local `.js` file (up to 1 MB) or JavaScript pasted into the editor (up to 200 KB). The file is loaded as editable text and is not executed automatically.

- **Sandbox ON** is the default. It runs code in a separate iframe with scripts enabled, no same-origin permission, and a restrictive Content Security Policy that blocks network connections. This mode is a safe preview and cannot register Blockly blocks in the main workspace.
- **Sandbox OFF** runs the code directly in the Coding Studio page after two confirmation prompts. This is only for code the user wrote or fully trusts; it can access and modify the page and browser data available to it. Reload Coding Studio to clear changes made by an extension.

Treat imported JavaScript as untrusted. The sandbox is a defence-in-depth preview, not a guarantee that every possible browser risk is eliminated.
