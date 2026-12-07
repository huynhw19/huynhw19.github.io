# ConfigKit Account and Device Transfer

This guide explains how to copy supported ConfigKit account data from one signed-in account to another using a short-lived pairing code.

- **User interface:** [Account Settings](https://huynhw19.github.io/account-settings.html)
- **Source repository:** [huynhw19/huynhw19.github.io](https://github.com/huynhw19/huynhw19.github.io)
- **Transfer Edge Function:** `configkit-account-transfer`
- **Supabase project:** ConfigKit production project

## What the feature does

Device-to-device transfer copies selected supported records from a source ConfigKit account to a different destination account. It is intended for moving useful workspace data when changing devices or accounts.

**This is a copy, not a move.** The source account and its records are not changed by a successful transfer. The destination must be a different authenticated user.

The flow uses a six-digit, short-lived pairing code. The code is generated on the source device and entered on the destination device. The destination previews category counts, chooses categories, reviews the warning and confirms the copy.

## Before you start

1. Make sure you can sign in to both accounts.
2. Keep access to the source account until the destination data has been checked.
3. On the source device, open [Account Settings](https://huynhw19.github.io/account-settings.html).
4. Use **Download my data** and keep the resulting backup somewhere safe.
5. Only after the export completes, generate a transfer code.

After downloading the export, tick the confirmation checkbox in the transfer section to enable code generation. This avoids leaving the code button permanently disabled when the export action and the transfer section are used in different ways. The checkbox is a user attestation only; it is not server-side proof that a backup file was safely stored. Do not treat it as a replacement for checking your backup.

## Transfer steps

### On the source device

1. Sign in to the account that currently owns the data.
2. Open Account Settings and go to **Transfer data between devices**.
3. Download your data backup and wait for the export to complete.
4. Tick the backup confirmation checkbox, then select **Create a six-digit code**.
5. Keep the six-digit code private and share it only with the destination session you control. It expires after 10 minutes.

### On the destination device

1. Sign in to the destination account. It must be a different account from the source.
2. Open Account Settings and enter the six-digit code.
3. Preview the available category counts.
4. Select one or more categories to copy.
5. Read the transfer warning, tick the confirmation control and start the transfer.
6. Review the copied and skipped record counts. Check the destination workspace before making any changes to the source account.

Do not publish a pairing code, put it in a support ticket, or send it to someone you do not trust. Treat it like a temporary account-access secret.

## Supported categories

The destination can select these category groups:

| Category | Records copied |
|---|---|
| Profile | `community_profiles` |
| Community | `builder_discussions`, `builder_discussion_comments` |
| Jobs | `enterprise_jobs` |
| Saved profiles | `saved_profiles` (saved-profile metadata) |
| Developer | `configkit_developer_applications` |
| Timer | `configkit_timer_presets`, `configkit_timer_history` |
| Money | `money_accounts`, `money_transactions` |
| Achievements | `user_achievements` |
| Work hours | `work_hours_settings` |

The category list is an explicit allowlist in the Edge Function. It is not a general-purpose database export. A category only transfers the records named for it.

## What is not transferred

The device-to-device transfer does not copy:

- Passwords, passkeys, multi-factor authentication settings or recovery codes.
- Login sessions, provider access tokens, API keys or private connection credentials.
- Actual uploaded file contents or Storage objects.
- `mobileconfig_posts` or other tables not listed in the supported-category allowlist.
- Other records that are not explicitly included in the transfer function.

Some saved-file or saved-profile records may be metadata only. A metadata record does not mean its underlying file was copied. Keep the original account available if you need files that are not included.

## Security and pairing behaviour

- The Edge Function requires an authenticated Supabase session and validates the bearer token with Supabase Auth.
- The source and destination must be different users.
- Pairing codes are generated using cryptographically secure random values. Only a salted SHA-256 hash is stored; the plaintext code is returned to the source session.
- Codes expire after 10 minutes and are single-use.
- The function applies rate limiting to code creation and preview attempts. Repeated invalid attempts should be allowed to cool down rather than repeatedly retried.
- The transfer tables have Row Level Security enabled and direct client access is revoked. The Edge Function performs privileged operations server-side.
- CORS is restricted to the ConfigKit GitHub Pages origin.
- The destination receives category counts only after presenting a valid code.

The pairing code is a temporary secret. Anyone who obtains it while it is valid may be able to preview and attempt the transfer while authenticated as a different account. Only share it with the destination session you control.

## Data-copy details and failure handling

- Records are copied with their existing UUIDs so related rows can retain their references.
- Upsert operations are used where supported to make retrying already-copied records safer.
- Some single-row destination settings are skipped when the destination already has a row; existing destination data is not blindly replaced.
- Achievement rows use the `user_id,achievement_key` conflict key and ignore duplicates.
- Community comments and money transactions depend on their related parent records. Select the category that includes the parent and child records together.
- The copy is performed as a sequence of database operations, not as one all-or-nothing database transaction.

**Partial failure:** some rows may have been copied before an error occurred. The code is consumed/cancelled, and the response reports copied and skipped counts where available. Check the destination before retrying. If you retry, generate a new code. Existing UUIDs and duplicate-safe writes reduce duplicate risk, but do not assume every row was copied or that every retry will be identical.

## Keep or delete the original account

After transfer, the destination page offers two choices:

- **Keep the whole original account:** the source account remains unchanged.
- **I want to delete the whole original account:** this is guidance only. The destination device does not delete the source account and does not trigger automatic deletion.

If you decide to delete the original account, first sign in to that original account on the original device, verify the backup and destination data, then use the separate **Delete Account** section there. Account deletion is a separate, destructive action and should only be performed after checking what will be lost.

A transfer never requires deleting the source account. Keeping it is the safer choice until you have verified all important data and files.

## Operational setup

The deployed Supabase Edge Function is named `configkit-account-transfer` and has JWT verification enabled. It expects the Supabase project URL and service-role credentials to be available as server-side function secrets. The publishable/anon key is resolved from the supported environment key variables/maps for authenticated client validation.

The database objects used by the function are:

- `public.configkit_account_transfers` — hashed pairing-code state, source/destination user IDs, status, selected categories and expiry/completion timestamps.
- `public.configkit_transfer_rate_limits` — rate-limit windows and attempt counters.
- `public.configkit_transfer_rate_limit(text)` — service-role-only rate-limit RPC.

The transfer tables are intentionally not directly readable or writable by browser clients. Do not grant `anon` or `authenticated` direct access to these tables or the rate-limit RPC. Do not expose the service-role key in browser code, repository files, logs or documentation.

When changing the category allowlist, update the Edge Function, this guide and the relevant tests together. Review each new table's ownership column, foreign keys, unique constraints, RLS and whether it contains credentials or uploaded content before adding it.

## Test checklist

Use two test accounts that you control and non-sensitive sample data.

- [ ] Source and destination can both sign in.
- [ ] Export completes before the source UI enables code generation.
- [ ] A new code is shown and can be copied.
- [ ] An expired, malformed or incorrect code is rejected.
- [ ] The source account cannot be used as its own destination.
- [ ] A valid code previews category counts for the destination.
- [ ] One selected category copies the expected sample rows.
- [ ] Multiple selected categories copy their related parent/child rows.
- [ ] Existing destination records are handled without unintended overwrites.
- [ ] Reusing a completed code is rejected.
- [ ] Rate limiting responds to repeated invalid attempts.
- [ ] The source data remains unchanged.
- [ ] Actual file contents and credentials are not copied.
- [ ] Partial-failure messaging is understandable and a fresh code can be generated.
- [ ] The destination's keep/delete choice does not delete or modify the source account.

Do not test by deleting an account that contains the only copy of important data. Do not use real passwords, recovery codes, financial credentials or private files as test fixtures.

## Current verification notes

The Account Settings page deployment associated with commit `a385f7bf4d041535001fbf58310ae3efb377114d` completed successfully on GitHub Pages. The corresponding website smoke-test workflow completed with a failure in the separate `coding-studio` job; the `admin-dashboard`, `drive-studio` and `scratch-studio` jobs succeeded. That workflow did not constitute an end-to-end test of a transfer between two authenticated accounts.

The Edge Function was reported as active (version 4) with JWT verification enabled. A full live transfer using two real signed-in test accounts has not yet been verified. Treat the checklist above as outstanding manual validation, not as completed test results.
