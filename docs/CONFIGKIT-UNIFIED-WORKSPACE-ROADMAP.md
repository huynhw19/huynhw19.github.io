# ConfigKit unified workspace roadmap

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference evolves with ConfigKit. Confirm current feature availability and permissions in the deployed experience.


## Goal
Bring the existing ConfigKit productivity tools together as one understandable workspace, while preserving each tool's existing route, data model, and access controls.

## Current first milestone
- Add `workspace.html` as a signed-in launchpad for the five workstreams.
- Add account-scoped counts for Drive items, Studio documents, and portable backups.
- Use the existing shared Supabase client and existing row-level security policies. Do not introduce a service-role key or public bucket.
- Link to the existing Drive, Drive Studio, ConfigKit AI, Dashboard, and Backup & Restore pages.
- Add a homepage entry point.

## Five coordinated workstreams

### 1. Drive Studio 2.0
- Documents: formatting, find/replace, word count, outlines, tables, page setup, autosave status, version compare, templates, export, print, focus mode, comments, accessibility checks, keyboard shortcuts, duplicate, rename, tags, recovery, and AI-assisted review with explicit user action.
- Presentations: slide themes, layouts, reorder, duplicate, speaker notes, presenter mode, transitions kept lightweight, image placement, charts, alignment, slide numbers, section dividers, accessibility checks, outline view, export, print, version restore, templates, and AI-assisted outline generation with explicit user action.
- Spreadsheets: formulas, fill, sort, filter, freeze panes, row/column resize, formatting, validation, conditional formatting, charts, import/export, sheet tabs, duplicate, find/replace, formula help, summary statistics, version history, print setup, and keyboard navigation.
- Build on the existing `drive_documents`, `drive_document_versions`, and `drive_items` schema.

### 2. ConfigKit Cloud Drive
- Improve upload progress, search, tags, folders, bulk actions, trash recovery, file previews, version restore, activity, and sharing expiry/permissions.
- Build on `drive_items`, `drive_item_versions`, `drive_activity`, and `drive_item_shares`, plus the existing private Drive Storage buckets.

### 3. ConfigKit AI Assistant
- Add opt-in workflows for document summaries, rewrite suggestions, spreadsheet formula explanations, presentation outlines, and file Q&A.
- Make data sharing explicit before content leaves the browser; show what content is sent and avoid silently uploading private files.
- Use the existing AI integration and policy; do not invent a model endpoint or expose provider secrets in browser code.

### 4. ConfigKit Dashboard
- Add a consolidated workspace overview, recent Drive activity, service shortcuts, account status, and storage/backup summaries.
- Reuse existing dashboard and activity data rather than creating duplicate sources of truth.

### 5. Backup Center
- Improve backup inventory, checksum verification, export, restore previews, restore confirmation, and clear recovery status.
- Build on `configkit_backups` and the existing private backup Storage bucket.
- Never overwrite current user data during restore without a clear preview and explicit confirmation.

## Implementation rules
- Keep guest/local-only capabilities separate from account-backed features.
- Every exposed user-data table must have RLS; ownership checks must be based on authenticated identity, not user-editable metadata.
- Storage objects must remain private and protected by owner-scoped policies.
- Never put Supabase service-role or secret keys in client files.
- Validate each workstream independently, then connect it through the workspace launchpad.
- Do not claim live deployment or end-to-end browser testing unless those checks actually pass.

## First coordinated implementation batch

Merged into `main`:
- PR #47 — unified workspace launchpad and account-scoped counts.
- PR #48 — Drive Studio document, presentation, and spreadsheet quick tools.
- PR #49 — Cloud Drive file-type and size filters plus storage insights.
- PR #50 — five opt-in ConfigKit AI prompt templates.
- PR #51 — Workspace navigation across the tools and verified backup restore preflight summary.
- PR #52 — recent Drive activity panel in the Workspace.

The first batch reuses existing Supabase tables, Storage buckets, Edge Functions and RLS policies. No schema or access-policy changes were made.

## Current status and next steps

The five existing applications are connected through the Workspace and have received an initial improvement pass. Continue with deeper staged enhancements:
- Drive Studio: richer editing, formatting, spreadsheet charting and export formats.
- Cloud Drive: stronger bulk workflows, file previews and version management.
- AI Assistant: opt-in file analysis and workflow-specific assistance, with clear content-sharing consent.
- Dashboard: additional account and service health summaries.
- Backup Center: backup inventory, integrity status, export and restore guidance.

The GitHub merges are confirmed. Automated push workflow runs were not returned for these commits, so live GitHub Pages deployment has not been independently confirmed. Browser-level end-to-end checks are still required.


---

## 🌟 Make this guide part of your workflow

Use the overview to understand the topic, then move to the relevant details and prerequisites. Check the current project state before relying on older examples. If a feature depends on a signed-in account, a role, or a connected service, confirm that dependency first.

### A smooth, responsible workflow

1. Identify the goal and the exact page or feature involved.
2. Check for existing functionality before proposing a duplicate.
3. Make focused, reviewable changes and preserve existing protections.
4. Use safe sample data and test the main path as well as likely failure cases.
5. Record the result and separate verified behaviour from pending work.

### 🔐 Privacy and security

Never publish passwords, private keys, service-role keys, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and enforce ownership in trusted server/database logic. Minimise personal information, redact screenshots and logs, and review external content before using it.

### 🧭 Troubleshooting

Confirm the URL, account, and deployment, then read the complete error. Identify whether the issue is in the interface, backend, database, or external provider. Reproduce it with safe test data and avoid repeated actions that could create duplicate records.

### 📝 Keep the guide fresh

Update links, instructions, examples, and limitations when the product changes. Use plain language, accessible headings, and descriptive links. Keep planned work clearly separate from features that have been implemented and tested.

**Thank you for helping ConfigKit stay welcoming and useful.** 💛


## 🛡️ Drive restore conflict protection (22 December 2026)

Backup & Restore now handles a common Drive restore collision. The database intentionally enforces unique active names for each user's root folder and each parent folder. If an archive contains a name that already exists in its destination, the restore flow checks the destination's active names and gives the incoming copy a clear suffix such as `(restored)`, `(restored 2)`, and so on. File extensions are retained.

- Existing Drive items are not overwritten or renamed.
- The database uniqueness rules remain enabled; do not remove them to bypass a conflict.
- Names are checked case-insensitively within each destination folder, including other items processed during the same restore.
- The restore remains an additive copy operation. Review the resulting names after restoring an archive more than once.
- If the name-check query fails, restore stops with an explanatory error rather than guessing or disabling protection.

See the [Backup & Restore page](https://huynhw19.github.io/backup-restore.html). The code change is committed; live deployment and multi-account end-to-end verification remain separate checks.
