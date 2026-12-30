# ConfigKit - Supabase GitHub workflow

This repository contains the Supabase migration history in `supabase/migrations/`.
The workflow at `.github/workflows/supabase-migrations.yml` provides a guarded,
manual migration workflow for project `gwhqnqzzlgslwgijkkpt`.

## One-time GitHub settings

In **Settings -> Secrets and variables -> Actions**, add:

- Repository secret `SUPABASE_ACCESS_TOKEN`: a Supabase access token with the minimum project permissions needed to run migrations.
- Repository secret `SUPABASE_DB_PASSWORD`: the database password for this Supabase project.
- Repository variable `SUPABASE_PROJECT_REF`: `gwhqnqzzlgslwgijkkpt`.

Keep both credentials in GitHub Secrets. Never commit them, place them in frontend JavaScript,
or paste them into chat. Use a narrowly scoped token where possible and rotate it if exposed.

## Run it

1. Open **Actions -> ConfigKit Supabase migrations -> Run workflow**.
2. Leave **Apply pending migrations** unchecked to run a read-only dry-run preview.
3. Review the preview output.
4. Only when you intentionally want to update the production database, run it again with
   **Apply pending migrations** checked.

The workflow does not run on ordinary pushes and does not automatically change the production
database. It verifies that the configured project ref matches ConfigKit's known project before
running. It does not deploy Edge Functions.

The Supabase CLI v3 requires explicit consent for hosted database changes; the apply step uses
`--yes` only because it is behind the manual opt-in input. The preview uses `--dry-run`.

## Migration authoring

Add new, timestamped SQL migrations under `supabase/migrations/`. Review SQL and Row Level
Security policies before applying them. Existing migration history is not rewritten by this
workflow.
