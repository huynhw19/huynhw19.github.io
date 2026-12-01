-- Allow Drive document records to be represented as file items without a Storage object.
-- Uploaded files still require a storage_path; document-backed files require document_id.
alter table public.drive_items
  drop constraint if exists drive_items_file_metadata;

alter table public.drive_items
  add constraint drive_items_file_metadata
  check (
    (
      item_type = 'folder'
      and storage_path is null
      and mime_type is null
      and size_bytes is null
      and document_id is null
    )
    or
    (
      item_type = 'file'
      and mime_type is not null
      and size_bytes is not null
      and size_bytes >= 0
      and size_bytes <= 52428800
      and (
        (document_id is null and storage_path is not null)
        or
        (document_id is not null and storage_path is null)
      )
    )
  );
