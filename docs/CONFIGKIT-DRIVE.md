# ConfigKit Drive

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

The Studio includes 20 additional document tools:
1. Find text.
2. Replace all exact text matches.
3. Insert the current date.
4. Insert level-one and level-two Markdown headings.
5. Insert bullet lists and numbered lists.
6. Insert block quotes and fenced code blocks.
7. Insert a horizontal divider and a page-break marker.
8. Insert Markdown links after validating an HTTP(S) URL.
9. Insert a Markdown table.
10. Convert selected text to uppercase, lowercase or title case.
11. Print the document.
12. Toggle a plain-text preview.
13. Toggle a distraction-reduced focus mode.
14. Clear the document after confirmation.
15. Live word, character and line counts plus estimated reading time.

The presentation editor includes 20 additional tools:
1. Duplicate a slide.
2. Add a section slide.
3. Open a presentation-mode viewer with previous/next controls and arrow-key navigation.
4. Store speaker notes with a slide.
5. Sort slides by title or reverse slide order.
6. Toggle slide numbers.
7. Convert slide body text to bullet points.
8. Change a title to uppercase or title case.
9. Increase or decrease slide text size.
10. Toggle text alignment.
11. Set a per-slide background colour using a six-digit hex value.
12. Set an HTTPS image URL or remove the image.
13. Copy/edit a slide's body text.
14. Display a slide word count.
15. Export a plain-text slide outline.
16. Print slides.

The spreadsheet editor includes 20 additional tools:
1. Calculate the sum, average, minimum or maximum of a selected range.
2. Clear the selected cell, row or column.
3. Duplicate a row or column.
4. Sort rows ascending or descending by the selected column (the first row is treated as a header).
5. Find text in the sheet and replace exact text occurrences.
6. Fill down from the selected cell or fill right across the selected row.
7. Insert a row or column at the selected position.
8. Delete the selected row or column.
9. Import CSV files.
10. Export the current grid as CSV (existing export), or copy tab-separated data where clipboard access is available.

Document text tools use Markdown/plain-text conventions. Spreadsheet CSV import is a basic comma-separated parser and is not a full Excel workbook importer. Presentation mode displays the existing slide layouts and themes; it does not add native PowerPoint export or animation.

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
- Presentation layouts are editable and previewable in Studio; HTML export is available. Native PowerPoint export, animation, speaker notes and presentation mode remain future work.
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
