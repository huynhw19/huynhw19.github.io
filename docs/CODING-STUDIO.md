# ✨ Welcome to ConfigKit Coding Studio

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Pair this reference with the latest project source and deployed experience. Check current availability and prerequisites before making changes.


**Your creative coding space. Your ideas. Your projects. Your rules.**

ConfigKit Coding Studio is an in-site visual programming and project-building workspace. It brings block-based coding, a sprite stage, JavaScript tools, project storage, and a multi-file web editor together in one place.

🚀 **Open the studio:** [ConfigKit Coding Studio](https://huynhw19.github.io/coding-studio.html)

This guide is designed to be friendly for first-time creators and useful for experienced builders too. Take your time, explore one tool at a time, and remember: every great project starts with an idea.

---

## 👑 The VIP tour: what can you create?

Coding Studio gives you several ways to build:

| Studio area | What it helps you do |
| --- | --- |
| **Blockly workspace** | Build programs by connecting visual blocks. |
| **Sprite stage** | Experiment with sprites, movement, drawing, collisions, and game state. |
| **JavaScript tools** | Generate and run supported JavaScript projects, or explore your own extensions. |
| **Python export** | Generate Python source from supported blocks for use in a separate Python environment. |
| **Scratch Project Loader** | Open public Scratch projects or inspect local SB3 files. |
| **Web editor** | Edit HTML, CSS, and JavaScript across multiple files and preview your work. |
| **Project storage** | Save projects in this browser, export portable files, or use ConfigKit Drive when available. |
| **Learning challenges** | Practise with starter projects and short challenges. |

The studio is powered by Blockly and includes original ConfigKit tools. It is **not a fork of Scratch**, and it does not claim to reproduce every Scratch feature.

## 🌟 Your first project: a friendly quick start

1. **Open Coding Studio.** Give the workspace a moment to load. The Blockly library is delivered through the unpkg CDN, so an internet connection is needed when the editor starts.
2. **Choose a starting point.** Try a starter project or begin with an empty workspace.
3. **Explore the toolbox.** Open a category and look through the available blocks. Start with simple movement, logic, maths, or text blocks.
4. **Build a small idea.** Connect a few blocks and see how changing their order changes the program.
5. **Try the stage.** Use the sprite and stage tools to experiment with movement and project behaviour.
6. **Save your work.** Use the available local save option, export a portable project, or choose ConfigKit Drive if you want to store it in your private account.
7. **Keep experimenting.** Make a copy or export a backup before trying major changes.

💡 **Creator tip:** Start small. Make one thing work, save it, and then add the next feature. You do not need to understand every block on your first visit.

## 🧩 Blockly: build with blocks

Blockly lets you create programs visually by connecting blocks instead of typing every line of code. The standard toolbox includes categories such as:

- **Logic** — conditions and decision-making.
- **Loops** — repeat actions.
- **Math** — calculations and number operations.
- **Text** — work with words and strings.
- **Lists** — keep collections of values.
- **Colour** — work with colour values.
- **Variables** — store information.
- **Functions** — organise reusable pieces of logic.

ConfigKit adds its own stage, sprite, project, and extension blocks. The exact blocks available depend on the extension packs enabled in the studio.

### JavaScript and Python output

The workspace can generate JavaScript and Python source from the same visual blocks.

- **JavaScript** is used for supported in-studio project execution. Stage-specific blocks are connected to the built-in sprite stage runtime.
- **Python** is provided as generated source for export. Coding Studio does not execute Python in the browser.
- Some stage-specific Python generators are illustrative placeholders. You may need to adapt generated Python for the libraries and runtime you choose.

Generated code is a starting point, not a promise that every block behaves identically in every programming language.

## 🎮 The sprite stage

The built-in stage is 400 × 300 and provides a place to experiment with sprites and game ideas.

Depending on the blocks and tools used, projects can work with:

- Sprite movement and position.
- Costumes and uploaded sounds.
- Drawing and simple animation.
- Collision checks.
- Scoring, health, and lives.
- Simple platform-style physics and timing.
- Project data and game inventory.

Stage-specific JavaScript blocks use the Coding Studio stage runtime so they can interact with sprites, drawing, and game state. Ordinary JavaScript projects use a sandboxed runner instead.

## 🧰 Extension collection: add more creative tools

Coding Studio includes a growing collection of original ConfigKit extension packs. Enable the relevant pack in the extension catalogue when you want to use its blocks.

### Project Data
Use project data blocks to work with values associated with a project. Project Data values are included in the stage snapshot so they can travel with a saved or exported project. Keys are limited to 80 characters and stored string values to 2,000 characters.

### Geometry & Utilities
A collection of helper tools for common geometry and utility operations. Explore the available blocks in the catalogue to see which helpers suit your project.

### Broadcast Events+
Extra event-style tools for organising interactions between parts of a project. Sprite `when I receive` blocks are registered before project scripts run, so a sender can reach a receiver even when that receiver belongs to another sprite. `broadcast and wait` waits for the receiving scripts to finish. Clicking a sprite in the stage sidebar opens that sprite's Code tab and its own Blockly workspace.

### Sound Lab 🎵
Sound Lab adds 12 JavaScript stage blocks for tones, notes, chords, tempo, waveform, volume, and rests. It uses the browser Web Audio API and creates audio only when a project runs.

### Dice & Probability 🎲
Eight JavaScript and Python expression blocks help with chance-based project logic:

- Inclusive random integers.
- Random decimal values.
- Dice rolls and coin flips.
- Percentage checks.
- Random signs.
- Random list selection.
- Non-mutating list shuffles.

Python output uses self-contained calls to the standard-library `random` module.

### Data Storage
Five blocks let a project save, load, check, delete, and clear key-value data.

- JavaScript uses browser local storage with a ConfigKit-specific key prefix.
- Python output uses a `project_storage` dictionary for the current run.
- Browser storage may be unavailable in private or restricted contexts. In that case, JavaScript storage operations fail safely rather than crashing the project.

Local browser storage is not the same as a cloud backup. Export important projects so you have another copy.

### JSON & Structured Data
Four JavaScript and Python blocks help projects work with structured values:

- Convert a value into JSON text.
- Parse JSON text.
- Count list items.
- Read an object's property names.

In JavaScript, invalid JSON parsing returns `null`. Python output uses `json.loads`.

### Game Inventory 🎒
Seven blocks help a project add, remove, check, count, and read collected items, with project save/restore support.

### Text Tools
The Text Tools source module, `extensions/text-tools.js`, defines six JavaScript and Python Blockly blocks:

- Check whether text contains another string.
- Check whether text starts with a value.
- Check whether text ends with a value.
- Replace matching text.
- Split text into lines.
- Join a list with newline separators.

These are pure expressions and do not require browser permissions or network access. The module expects Blockly, `ConfigKitWorkspace`, and `ConfigKitToolbox` to be initialized before it runs.

### ConfigKit Toolbox
The ConfigKit Toolbox extension adds eight blocks for project events and browser interactions:

- **When stop clicked** — run a script when the stage Stop button is pressed.
- **When any key pressed** — respond to keyboard input.
- **When selected key pressed** — respond to keys such as Delete, Backspace, Shift, Control, Alt, Enter, Escape, Tab, Space, and arrow keys.
- **Ask … and wait** — show a prompt and return the entered text.
- **Show message** — display a message.
- **Confirm** — show a yes/no confirmation.
- **Redirect to website** — accept only HTTP or HTTPS addresses and ask before leaving Coding Studio.
- **Current website URL** and **Wait seconds** — read the current page address and pause an asynchronous JavaScript script.

Keyboard events are ignored while a text field, select, or editable area has focus. Redirects are restricted to HTTP and HTTPS and always ask before navigation. JavaScript blocks run in the existing Coding Studio stage runtime; Python output is for export.

### Blockly Custom Blocks
The Blockly Custom Blocks pack adds 39 original blocks with JavaScript and Python generator registrations.

**Sprite identity and movement**
- Set and read a sprite name.
- Set and read movement speed.
- Face a random direction and move steps.
- Turn left or right and go to the stage centre.
- Set X and Y coordinates.
- Read direction and change or read size.

**Visibility and game state**
- Test or toggle visibility.
- Set, change, and read health.
- Read lives and change the backdrop.

**Stage and maths**
- Read stage width and height.
- Round to decimal places and clamp a number.
- Test evenness, calculate percentages, and get absolute values.
- Check whether a value is within a range.
- Generate random X/Y values or random booleans.

**Text and time**
- Reverse text and count words.
- Check whether text contains a phrase.
- Read the current date and time.
- Wait for a random number of seconds.

JavaScript blocks use the Coding Studio stage runtime. Python output is intended for export and may need adaptation for a separate Python runtime.

## 🐱 Scratch Project Loader: bring a project into the studio

The Scratch Project Loader supports two import routes.

### Load a public Scratch project URL
Paste a public project URL from `scratch.mit.edu` and use the URL loader. Coding Studio requests the public Scratch project data and offers the original project in Scratch's embedded player.

URL loading depends on the public endpoint and browser/network availability. A project that is private, unavailable, or blocked by the network may not load.

### Load a local Scratch 3 project (.sb3)
Choose an `.sb3` file from your computer. The loader reads the archive in your browser, looks for `project.json`, and enforces a 50 MB file-size limit. The original archive remains available for download.

For playback of a local original project, the loader offers opening it in TurboWarp. The local archive is not run as a complete Scratch runtime inside Coding Studio.

### Convert Scratch blocks into Blockly instructions
The loader can turn imported Scratch blocks—including nested inputs and next-block chains—into editable **Scratch Instruction** Blockly blocks.

This is an inspection and compatibility view, not a full conversion into equivalent executable Blockly logic. The imported blocks preserve their source opcode and a compact summary of their fields and inputs. Their JavaScript and Python output is descriptive comments only.

Scratch event scheduling, extensions, costumes, sounds, and unsupported block runtime behaviour remain part of the original Scratch project. Keep the original `.sb3` file if you need the full original project.

## ⚙️ JavaScript Extension Loader: bring your own code

The **Load JavaScript Extension** panel has two ways to provide code:

1. **Choose a JavaScript file** from your computer. Select a `.js` file up to 1 MB. Its contents are placed into the editor for review; choosing a file does not run it automatically.
2. **Write or paste JavaScript** into the editor. The editor accepts up to 200 KB of code.

Review the code before running it. If you do not understand what a script does, do not run it.

### 🛡️ Sandbox ON — recommended

Sandbox ON is the default. It runs the code in a separate iframe with scripts enabled, without same-origin permission, and with a restrictive Content Security Policy that blocks network connections.

This is an isolated preview. It is useful for trying simple JavaScript and checking output, but it **cannot register Blockly blocks in the main workspace** or directly extend the studio's main page.

### ⚠️ Sandbox OFF — advanced and risky

Sandbox OFF runs the JavaScript directly in the Coding Studio page after confirmation prompts. This mode is intended only for code you wrote yourself or have carefully reviewed and fully trust.

Without sandbox isolation, code may be able to read or change the Coding Studio page and access browser data available to that page. It can interfere with the workspace or other page features. A malicious or buggy script may cause unexpected behaviour.

Before turning Sandbox OFF:

- Read the entire script.
- Use code from a source you trust.
- Do not paste mystery code from messages, comments, or websites.
- Keep a backup of important projects.
- Understand that reloading Coding Studio is the way to clear page changes made by a loaded extension; it does not make unsafe code safe.

The loader includes file and editor size limits, a warning, and confirmation steps. These safeguards reduce some risks but are not a guarantee that every script is harmless. **When in doubt, leave Sandbox ON.**

## 💾 Save, open, and protect your projects

Coding Studio offers several project storage options:

### Save in this browser
Use the local save option to keep a project in the current browser. This is convenient for ongoing work on the same device and browser profile.

### Export a portable JSON project
Export a project file when you want a backup or want to move your work. Keep the exported file somewhere you can find it again.

### ConfigKit Drive
If you explicitly choose **Save to Drive**, the project is uploaded to your private ConfigKit Drive. **Open from Drive** retrieves it again. Drive access depends on being signed in and the relevant service being available.

### Live collaboration
Live collaboration uses a temporary Supabase Realtime room. Anyone with the room invite link can edit while connected, so share room links only with people you intend to collaborate with.

### A quick privacy reminder
Clearing browser site data can remove local-only projects. Browser local storage is not a substitute for a backup. Export important work regularly, and do not put passwords, private information, or other sensitive data into project files or shared collaboration rooms.

## 🌐 Multi-file Web Editor

The web editor provides a multi-file workspace for HTML, CSS, and JavaScript. You can edit project files, preview your work in a sandboxed frame, create snapshots, and try short learning challenges.

The preview is separate from the editor page. Treat code and content you import from other people as untrusted, even when it is only being previewed.

A useful first experiment is a tiny HTML page with a heading, a little CSS styling, and a button. Save a snapshot before making larger changes.

## 🔐 Privacy, permissions, and browser requirements

- The Blockly library is loaded from the unpkg CDN, so an internet connection is required for the editor to initialize.
- Ordinary JavaScript projects run in a sandboxed iframe with a restrictive Content Security Policy and a five-second run limit.
- Stage-specific scripts use the built-in stage runtime because they need access to sprites and game state.
- HTML/CSS/JavaScript previews run in a sandboxed iframe.
- Python is generated for export and is not executed in the browser.
- Data Storage blocks use browser local storage for JavaScript projects. Storage may be unavailable in private or restricted browser contexts.
- Live collaboration uses a temporary Supabase Realtime room. Anyone holding the invite link can join and edit while connected.
- Imported JavaScript should be treated as untrusted. Sandbox ON is the safer default; Sandbox OFF runs code in the main page.

## 🧭 Troubleshooting: quick fixes

**The Blockly workspace does not appear**
- Check that your internet connection is working.
- Reload the page and allow the editor a moment to initialize.
- If a content blocker or network filter blocks the unpkg CDN, try again on a permitted network.

**A project does not save**
- Check whether browser storage is available.
- Try exporting a portable JSON backup.
- If using ConfigKit Drive, check that you are signed in and that Drive is available.

**A local project disappears**
- Browser-local projects can be removed when site data is cleared or when a different browser profile is used.
- Restore from an exported backup if you have one.

**A Scratch URL does not load**
- Confirm that the address is a public Scratch project URL.
- The public Scratch endpoint may be unavailable or blocked by browser/network restrictions.
- Try again later or use a local `.sb3` archive if you have one.

**An SB3 file does not load**
- Check that it is a Scratch 3 `.sb3` file.
- The current loader has a 50 MB file-size limit.
- Keep the original file intact and try opening it in a compatible Scratch project player if needed.

**Imported Scratch instructions do not behave like the original blocks**
- That is expected. The conversion is an editable instruction inventory, not a full executable translation.
- Use the original Scratch project for its original event, costume, sound, extension, and runtime behaviour.

**A JavaScript extension does not add Blockly blocks**
- Sandbox ON is a preview and cannot register blocks in the main workspace.
- Sandbox OFF is the mode that runs trusted code in the Coding Studio page. It is powerful and risky, so use it only with code you fully trust.

**A JavaScript project reports an error**
- Check the output area for the reported message.
- Try a smaller example to identify which part of the code is causing the issue.
- Keep a copy of your project before changing extension code.

## 📚 Friendly coding glossary

- **Block** — a visual piece of a program that connects to other blocks.
- **Workspace** — the area where you arrange your blocks.
- **Generator** — the part that turns blocks into source code.
- **Runtime** — the environment that runs a program.
- **Sprite** — a character or visual object in a project.
- **Stage** — the area where sprites and project action appear.
- **Extension** — an extra set of blocks or tools.
- **Sandbox** — an isolated environment that limits what code can access.
- **SB3** — the file format used by Scratch 3 project archives.
- **JSON** — a text format for storing structured data.
- **Local storage** — browser storage on the current device/profile.
- **CDN** — a network service that delivers libraries and other files to websites.

## 🎉 Your creator checklist

- [ ] Open Coding Studio and explore the Blockly toolbox.
- [ ] Build a tiny project with a few blocks.
- [ ] Try the sprite stage.
- [ ] Explore an extension pack.
- [ ] Save your project and export a backup.
- [ ] Try the web editor preview.
- [ ] If importing Scratch, keep the original project file.
- [ ] If exploring JavaScript extensions, start with Sandbox ON.
- [ ] Share collaboration links only with intended collaborators.

---

## The ConfigKit creator promise

Coding is about curiosity, creativity, and learning by trying. You do not need to be an expert to begin. Explore the tools, make something small, save your progress, and build it up one step at a time.

**Have fun creating. Your next project starts here.** ✨

[Open ConfigKit Coding Studio](https://huynhw19.github.io/coding-studio.html)


---

## 🌟 Get the most from this guide

Begin with the overview, then follow the relevant steps and prerequisites. If a feature depends on a signed-in account, permission, database object, or external service, confirm that dependency before troubleshooting. Keep changes focused and verify the current implementation rather than assuming an older example is still exact.

### A reliable workflow

1. Identify the goal and the exact page or service involved.
2. Review existing features and project patterns before adding anything new.
3. Make one small, reviewable change at a time.
4. Test with safe sample data and check both expected and error paths.
5. Record the outcome, including anything that remains pending or unverified.

### 🔐 Privacy and security essentials

Never commit passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Enforce permissions in trusted server/database logic, not only in the interface. Minimise personal data, redact logs and screenshots, and treat external files and content as untrusted input.

### 🧭 Troubleshooting

Confirm the account, URL, and deployment first. Read the complete error and identify whether it comes from the browser, application, database, or provider. Reproduce it with safe test data and avoid repeating actions that may already have changed records. Share only redacted details when requesting help.

### 📝 Keep the documentation useful

Update instructions and links when the feature changes. Prefer accessible headings, clear language, descriptive links, and accurate examples. Keep known limitations visible and separate verified functionality from planned work.

**Clear documentation helps everyone use and improve ConfigKit.** 💛
