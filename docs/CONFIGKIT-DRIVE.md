# ConfigKit Drive

Live app: https://huynhw19.github.io/drive.html  
Document Studio: https://huynhw19.github.io/drive-studio.html

## Implemented

- Private personal Drive storage using the existing `configkit-drive-files` bucket.
- Workspace Drive storage using the private `configkit-cloud-files` bucket and Cloud workspace membership.
- Folder navigation, upload, download, preview, move, rename, recycle bin and expiring signed links.
- Starred items, tags, search, sorting and bulk star/trash actions.
- File version snapshots, restore and replacement uploads.
- ConfigKit Drive Studio document, note, spreadsheet and presentation records.
- Lightweight text/Markdown editing, a 12 × 8 editable spreadsheet grid, slide editing, export and document version history.
- Workspace-scoped document and file metadata with Row Level Security.
- Drive activity event records and a recent-activity timeline.
- Cloud Console link for workspace creation and team invitations.

## Database

- `public.drive_items`: file/folder metadata, workspace scope, tags, starred state and document links.
- `public.drive_item_versions`: file version metadata and private Storage paths.
- `public.drive_item_shares`: account-to-account sharing grants foundation.
- `public.drive_documents`: editable document content.
- `public.drive_document_versions`: document snapshots.
- `public.drive_activity`: owner/workspace activity records.

All new tables have RLS enabled. Workspace access uses the existing private workspace membership authorization helper. Storage buckets remain private.

## Current limits / next work

- The spreadsheet editor is a lightweight 12 × 8 grid, not yet a full formula engine or Excel-compatible workbook editor.
- The presentation editor stores slide titles and text; advanced layouts, media, themes and presentation mode remain future work.
- ConfigKit AI is linked from Studio, but file contents are not automatically sent to the AI. Users should explicitly choose what to share with AI.
- Individual account-to-account share grants have a database foundation; the current user-facing sharing flow uses expiring signed links and workspace membership.
- Activity events are recorded for core Drive actions and displayed in the Activity view.
- No storage quota is promised beyond the configured Supabase project limits. The current per-file upload limit is 50 MB.
- File version restore and document version history are implemented; automated scheduled backups and retention policies are separate future work.

## Security

- Do not make either Storage bucket public.
- Keep all service-role keys in Supabase secrets; never place them in browser code.
- Keep workspace authorization in RLS and private helper functions.
- Signed links grant temporary bearer access; share them only with intended recipients.
