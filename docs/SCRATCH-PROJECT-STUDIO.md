# Scratch Project Studio

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Check the latest source and deployed website for current behaviour, availability, and account requirements.


Live workspace: https://huynhw19.github.io/scratch-studio.html  
Compatible player: https://huynhw19.github.io/scratch-project.html

## Architecture

The Studio dashboard is a separate page. `scratch-project.html` remains the compatible TurboWarp player, local upload runner and existing ConfigKit Drive editor handoff. The Studio does not replace the player or alter the existing private Drive bucket.

## Existing Drive compatibility

- Private project bytes remain in `configkit-drive-files`.
- Drive metadata remains in `public.drive_items`.
- Scratch project uploads retain the existing two-folder storage path: `<user-id>/<file-id>/blob`.
- Studio project records reference Drive items through `scratch_projects.drive_item_id`.
- Existing Drive ownership, email assurance, OAuth restrictions and Storage RLS policies are not relaxed.
- Older Scratch Drive files are registered in Studio metadata when the owner opens the library; their original bytes are not rewritten.

## Studio capabilities

- Project library with search, category, tags, favourites and archive state.
- Project details stored separately from the original `.sb3` bytes.
- Version snapshots stored as additional private Drive items; restoring creates a new current Drive item and preserves the snapshot.
- Private asset collections for individual images, audio and other reusable files.
- Creative challenge catalogue and per-user completion tracking.
- Public showcase and unlisted publishing. Publishing copies a project into the separate `configkit-scratch-public` bucket; the private Drive source remains private. Unpublishing removes the public copy.
- Public projects can be opened in the compatible player with `?publicProject=<project-id>`; owner projects use `?driveProject=<drive-item-id>`.
- Import public Scratch projects by URL or project ID. The Studio fetches the project metadata and `.sb3` file, then stores a private copy in the owner's ConfigKit Drive. Import depends on Scratch's public API and browser CORS availability.
- Collaborator access can be granted to an existing ConfigKit user by account UUID. The current role is viewer-only and grants project metadata read access; it does not grant access to private Drive bytes or shared editing.
- A private activity timeline records project creation, metadata changes, publishing and archive events.
- Creators can publish a display name and short bio for their community showcase cards.
- Community members can submit one moderation report per project, with a reason and optional details. Reports are stored for owner/moderator review; an in-Studio moderation queue is not yet available.
- Scratch Coach provides curated, rule-based tips for movement, platformers, scoring, clones and debugging. It is not an AI model and does not execute or inspect project code.

## Database

Migration `scratch_project_studio_foundation` creates:

- `scratch_projects`
- `scratch_project_versions`
- `scratch_project_collaborators`
- `scratch_project_feedback`
- `scratch_asset_collections`
- `scratch_assets`
- `scratch_challenges`
- `scratch_challenge_progress`
- `scratch_achievements`

Migration `scratch_studio_public_showcase_storage` adds the public-copy path and the separate public Storage bucket. Additional migrations create `scratch_studio_activity`, `scratch_project_reports` and `scratch_studio_profiles`. RLS is enabled on the new tables. Creator profiles are publicly readable; only the signed-in owner can insert or update their profile. Activity is owner-readable only. Reports can be submitted by signed-in users for public projects and are readable by the reporter and project owner. Private project files and version files continue to use the existing private Drive policies.

## Privacy and sharing boundaries

- Projects are private by default.
- Public and unlisted projects are explicitly copied to a dedicated public bucket. Anyone with access to a public or unlisted link can retrieve that published copy.
- Unpublishing removes the public object and changes the project visibility to private.
- Asset files and version snapshots remain in the owner's private Drive.
- Collaborator access currently exposes project metadata only, through the existing `private.scratch_project_access` read policy. Viewer-only access is offered in the UI. Shared editing and private Drive file access are not enabled.
- Feedback and moderation reports are available only on public projects. Reports are submissions, not automatic moderation decisions.
- Never put Supabase service-role credentials in browser code.

## Operational checks

After changes, validate page JavaScript, ensure both deep-link modes work, verify the existing private Drive path and upload/download flow, test publish/unpublish against the separate bucket, review RLS policies and check the GitHub Pages deployment workflow.


---

## 🌟 A friendly way to use this guide

Start with the overview and choose the section that matches your task. Read prerequisites before making changes, and check the current implementation when examples may have become outdated. If a feature depends on a role, account, device, or connected service, confirm that requirement first.

### Recommended workflow

1. Identify the goal and the relevant page or feature.
2. Check the current project for an existing implementation.
3. Keep changes focused and preserve existing safety and privacy controls.
4. Test with safe sample data on the relevant device or browser.
5. Record the result, including limitations and anything still awaiting verification.

### 🔐 Safety and privacy

Never put passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes in public source files. Use trusted authorization checks for account data. Avoid unnecessary personal information and redact private details from logs, screenshots, and issue reports. Review user-provided files and external content before using them.

### 🧭 Troubleshooting

Confirm the correct URL, account, device, and deployment. Read the complete error message and determine whether it comes from the browser, application, database, or external provider. Reproduce it with safe sample data and avoid repeating actions that may already have succeeded.

### 📝 Documentation quality

Keep the steps, links, examples, and known limitations aligned with the current feature. Use accessible headings, descriptive links, and plain language. Clearly label plans and assumptions so readers can distinguish them from verified behaviour.

**Thanks for helping make ConfigKit easier for everyone to explore.** 💛
