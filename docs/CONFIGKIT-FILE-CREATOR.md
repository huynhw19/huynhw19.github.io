# ConfigKit File Creator

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Check the current project source and deployed version when following time-sensitive instructions.


The homepage links to `file-creator.html`. Guest tools run locally in the browser; signing in unlocks private account storage.

## Guest mode — 20 features

1. Wi-Fi profile starter template.
2. Web clip starter template.
3. Encrypted DNS starter template.
4. Combined multi-payload template.
5. Blank profile template.
6. Custom profile display name.
7. Optional organization metadata.
8. Optional profile description.
9. Automatic unique profile and payload UUIDs.
10. Wi-Fi payload builder.
11. Open or personal Wi-Fi security selection with password validation.
12. Wi-Fi auto-join setting.
13. Hidden-network setting.
14. Web clip payload builder.
15. Website URL validation.
16. Web clip removal and full-screen options.
17. Encrypted DNS-over-HTTPS payload builder.
18. Optional DNS domain matching and all-domain scope.
19. Editable XML preview, local XML/plist validation and payload summary.
20. Copy XML, download `.mobileconfig` or `.xml`, import and inspect local files, and export a JSON summary.

Guest generation and local file inspection do not upload content to Supabase.

## ConfigKit account mode — 20 features

1. Sign-in-aware account workspace.
2. Save generated profiles to private Supabase Storage.
3. Create named profile records in the private library.
4. Add new versions to an existing profile.
5. Keep version notes.
6. Organize profiles into folders.
7. Add searchable tags.
8. Browse saved profile metadata.
9. Open the full Profile Library.
10. Search profile names and descriptions in the library.
11. Filter favourites and recent profiles in the library.
12. Sort profiles by name or date in the library.
13. Mark profiles as favourites in the library.
14. View version history in the library.
15. Download earlier versions in the library.
16. Restore an earlier version as a new latest version.
17. Compare two saved versions.
18. Review local safety indicators and payload types.
19. Keep SHA-256 checksums and file metadata.
20. Export a library index and delete profiles from the library.

## Supabase integration

This feature reuses the existing `configkit_profiles` and `configkit_profile_versions` tables and the private `configkit-profile-library` Storage bucket. No new table or bucket is created. Existing Row Level Security policies restrict profile rows to the authenticated owner; Storage policies restrict file paths to the user's own folder. The existing account library also enforces its configured additional-session checks.

The creator uses the existing public Supabase URL and publishable key from `auth-config.js`. It does not use or expose a service-role key.

## File and safety limits

- Account saves accept valid Apple configuration-profile plist XML only.
- File size is limited to 2 MiB, matching the existing version table and bucket.
- Guest downloads are unsigned; no signing identity is added.
- The supported payload builders are Wi-Fi, Web Clip, and encrypted DNS-over-HTTPS.
- Imported files are inspected locally. They are uploaded only after the user explicitly chooses the account save action.
- A profile may contain a Wi-Fi password. Saving it uploads the complete profile file to the user's private bucket; the database stores metadata, notes, checksum and a local safety summary, not the raw XML in a table.
- Automated validation checks XML/plist structure and selected input constraints. It is not a security certification and does not prove that a profile is safe or compatible with every device.


---

## 🌟 Use this guide with confidence

Choose the section that matches your goal, review prerequisites, and confirm the current feature state before changing anything. If a workflow depends on a signed-in account, permissions, or an external provider, check those requirements first. Keep examples aligned with the environment you are actually using.

### A dependable workflow

1. Identify the page, feature, account, and environment involved.
2. Review existing functionality before creating a duplicate.
3. Make one focused change at a time and preserve established safeguards.
4. Test with safe sample data and verify the expected and error paths.
5. Record what changed and what remains pending or unverified.

### 🔐 Protect information

Do not commit passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and trusted server/database authorization. Avoid unnecessary personal data and redact private details from screenshots, logs, and public reports. Treat imported files and external content as untrusted.

### 🧭 Troubleshooting

Confirm the URL, account, and deployment. Read the complete error and identify whether it comes from the browser, application, database, or external service. Reproduce it with safe test data, and avoid repeated submissions if an earlier attempt may already have changed data.

### 📝 Keep it current

Update steps, links, examples, and limitations whenever the feature changes. Prefer plain language, accessible headings, and descriptive links. Clearly distinguish tested capabilities from plans and assumptions.

**Clear documentation makes ConfigKit easier and safer to use.** 💛
