# ConfigKit Drive

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this guide with the latest project source. Feature availability and permissions may vary by account and deployment.


Live app: https://huynhw19.github.io/drive.html  
Document Studio: https://huynhw19.github.io/drive-studio.html

## Implemented

- Private personal Drive storage using the existing `configkit-drive-files` bucket.
- Workspace Drive storage using the private `configkit-cloud-files` bucket and Cloud workspace membership.
- Folder navigation, upload, download, preview, move, rename, recycle bin and expiring signed links.
- Starred items, tags, search, sorting, bulk star/trash actions and a recent activity timeline.
- File version snapshots, restore and replacement uploads.
- ConfigKit Drive Studio documents and notes with Markdown/text editing and version history.
- Spreadsheet editor with a 20 × 12 starting grid, cell references, ranges, formula bar and formula functions: `SUM`, `SUMIF`, `SUMPRODUCT`, `AVERAGE`, `AVERAGEIF`, `MIN`, `MAX`, `COUNT`, `COUNTIF`, `COUNTBLANK`, `COUNTA`, `IF`, `IFERROR`, `AND`, `OR`, `VLOOKUP`, `HLOOKUP`, `INDEX`, `MATCH`, `ROUND`, `ROUNDUP`, `ROUNDDOWN`, `MEDIAN`, `STDEV`, `ABS`, `MOD`, `POWER`, `SQRT`, `CONCAT`, `LEFT`, `RIGHT`, `MID`, `LEN`, `TRIM`, `SUBSTITUTE`, `UPPER`, and `LOWER`. CSV export is supported.
- Presentation editor with title, section, split, quote, bullets and image layouts, five themes, slide reordering, and HTML export.
- Live document updates and collaborator presence through Supabase Realtime. Revision checks detect simultaneous saves and protect a local draft from silent overwrites.
- Individual sharing for personal files and Studio documents by existing ConfigKit account email, with Viewer or Editor access and owner-controlled revocation.
- User-triggered ConfigKit AI document analysis through the existing ConfigKit AI provider configuration. Document content is only sent after the user explicitly starts analysis.
- Workspace-scoped document and file metadata with Row Level Security.

## Drive Studio productivity features

The document editor includes these 20 tools:
1. Find text.
2. Replace all exact text matches.
3. Insert the current date.
4. Insert a level-one Markdown heading.
5. Insert a level-two Markdown heading.
6. Insert a bullet list.
7. Insert a numbered list.
8. Insert a block quote.
9. Insert a fenced code block.
10. Insert a horizontal divider.
11. Insert a Markdown link after validating an HTTP(S) URL.
12. Insert a Markdown table.
13. Convert selected text to uppercase.
14. Convert selected text to lowercase.
15. Convert selected text to title case.
16. Print the document.
17. Toggle a plain-text preview.
18. Toggle a distraction-reduced focus mode.
19. Clear the document after confirmation.
20. Insert a page-break marker.

Live document statistics also show word count, character count, line count and estimated reading time.

The slide editor includes these 20 tools:
1. Duplicate a slide.
2. Add a section slide.
3. Open presentation mode with previous/next controls and arrow-key navigation.
4. Store speaker notes with a slide.
5. Sort slides by title.
6. Reverse slide order.
7. Toggle slide numbers.
8. Convert slide body text to bullet points.
9. Convert a slide title to uppercase.
10. Convert a slide title to title case.
11. Increase slide text size.
12. Decrease slide text size.
13. Toggle text alignment.
14. Set a per-slide background colour using a six-digit hex value.
15. Set an HTTPS image URL.
16. Remove a slide image.
17. Copy slide body text to the clipboard.
18. Display a slide word count.
19. Export a plain-text slide outline.
20. Print slides.

The spreadsheet editor includes these 20 tools:
1. Calculate the sum of a selected range.
2. Calculate the average of a selected range.
3. Find the minimum in a selected range.
4. Find the maximum in a selected range.
5. Clear the selected cell.
6. Clear the selected row.
7. Clear the selected column.
8. Duplicate the selected row.
9. Duplicate the selected column.
10. Sort rows ascending by the selected column (the first row is treated as a header).
11. Sort rows descending by the selected column.
12. Find text in the sheet.
13. Replace exact text occurrences throughout the sheet.
14. Fill down from the selected cell.
15. Fill right from the selected cell.
16. Insert a row at the selected position.
17. Insert a column at the selected position.
18. Delete the selected row.
19. Delete the selected column.
20. Import a CSV file.

Existing CSV export, formula evaluation, formula bar, row/column addition, themes, slide layouts, autosave, sharing and version history remain available. Document text tools use Markdown/plain-text conventions. CSV import is a basic comma-separated parser, not a full Excel workbook importer. Presentation mode displays existing slide layouts and themes; it does not add native PowerPoint export or animation.

## Database

- `public.drive_items`: file/folder metadata, workspace scope, tags, starred state and document links.
- `public.drive_item_versions`: file version metadata and private Storage paths.
- `public.drive_item_shares`: individual account sharing grants and permissions.
- `public.drive_documents`: editable document content and revision counter.
- `public.drive_document_versions`: document snapshots.
- `public.drive_activity`: owner/workspace activity records.

All Drive tables have RLS enabled. Additional restrictive policies preserve verified-session requirements and block OAuth client tokens from direct Drive access. Storage buckets remain private. Realtime presence is restricted to users who can read the corresponding document.

## Current limits

- Spreadsheet formulas are evaluated in the browser using a safe formula parser. This is not yet an Excel-compatible workbook engine; there is no XLSX import/export, pivot tables, charts or advanced formula library.
- Presentation layouts are editable and previewable in Studio; HTML export, a browser presentation mode, speaker notes, per-slide text/background controls and outline export are available. Native PowerPoint export and slide animation remain future work.
- Live collaboration synchronizes saved document revisions and shows collaborators online. It uses revision conflict detection rather than character-level CRDT/OT merging; simultaneous conflicting edits are surfaced instead of silently merged.
- Individual account shares are for personal files and documents. Workspace files use workspace membership and role controls.
- AI analysis sends a bounded document excerpt (up to approximately 5,200 characters) only after the user clicks Analyse. The existing OpenRouter/Groq provider configuration is reused; if no provider key is configured, AI reports that it is unavailable.
- No storage quota is promised beyond the configured Supabase project limits. The current per-file upload limit is 50 MB.
- Automated scheduled backups and retention policies are separate future work.

## Security

- Do not make either Storage bucket public.
- Keep all service-role keys in Supabase secrets; never place them in browser code.
- Keep workspace and individual-share authorization in RLS and private helper functions.
- Signed links grant temporary bearer access; share them only with intended recipients.
- AI does not ingest files in the background. A user must explicitly request analysis.


## Drive Studio Power Centre — 1.0.2 project update

The Drive Studio editor now includes a Power Centre panel for documents, notes, spreadsheets and presentations:

- Starter templates: project plan, meeting notes, study notes, budget spreadsheet, task tracker and presentation outline. Inserting a template replaces the current editor content after confirmation.
- Content insights: reports basic counts appropriate to the active format (spreadsheet rows/cells/formulas, presentation slides/notes, or text words/characters/lines).
- Outline generation: extracts spreadsheet column headings, slide titles and Markdown headings from text documents.
- Recovery checkpoint: saves the current content, then inserts a snapshot into the existing drive_document_versions history.
- Version comparison: compares the current editor content with the most recent saved version and reports whether they differ. It is a whole-file comparison, not a detailed diff.
- SHA-256 fingerprint: calculates a fingerprint locally in the browser. It is not encryption or a server-authenticated signature.
- Portable copy: invokes the editor's existing local JSON export.

The checkpoint action depends on the existing Drive document/version schema and RLS policies. The new controls do not create a separate backup service. Live browser testing of every action is still required before treating the workflow as fully verified.


---

## 🌟 A practical path through this guide

Start with the section that matches your task and review prerequisites before changing settings or data. Confirm the current project state, especially when a workflow depends on account access, storage, or a connected service. Examples are references, so verify environment-specific values before using them.

### Recommended workflow

1. Confirm the correct page, account, and environment.
2. Check for an existing feature or documented solution before adding another.
3. Keep changes small and reviewable.
4. Use safe sample data and verify the main workflow and likely failure cases.
5. Record the result and clearly label anything not yet tested.

### 🔐 Privacy and security

Keep passwords, private keys, service-role keys, OAuth secrets, tokens, and recovery codes out of GitHub. Enforce ownership and permissions in trusted server/database logic. Minimise personal data and redact screenshots, logs, and public reports. Treat external content and uploaded files as untrusted until reviewed.

### 🧭 Troubleshooting

Check the exact URL and account, confirm deployment, and read the complete error. Identify whether the problem comes from the browser, application, database, storage, or external provider. Reproduce with safe test data and avoid duplicate submissions when an earlier attempt may have succeeded.

### 📝 Documentation maintenance

Keep instructions, examples, links, and limitations aligned with the current implementation. Use plain language, accessible headings, and descriptive link text. Be transparent about pending work and verification gaps.

**Thanks for helping keep ConfigKit helpful and trustworthy.** 💛


## 🛡️ Drive restore conflict protection (22 December 2026)

Backup & Restore now handles a common Drive restore collision. The database intentionally enforces unique active names for each user's root folder and each parent folder. If an archive contains a name that already exists in its destination, the restore flow checks the destination's active names and gives the incoming copy a clear suffix such as `(restored)`, `(restored 2)`, and so on. File extensions are retained.

- Existing Drive items are not overwritten or renamed.
- The database uniqueness rules remain enabled; do not remove them to bypass a conflict.
- Names are checked case-insensitively within each destination folder, including other items processed during the same restore.
- The restore remains an additive copy operation. Review the resulting names after restoring an archive more than once.
- If the name-check query fails, restore stops with an explanatory error rather than guessing or disabling protection.

See the [Backup & Restore page](https://huynhw19.github.io/backup-restore.html). The code change is committed; live deployment and multi-account end-to-end verification remain separate checks.
