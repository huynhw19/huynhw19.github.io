# ConfigKit App Store

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this guide as a companion to the current repository and deployed website. Availability and behaviour may depend on the latest release, account permissions, and connected-service configuration.


The App Store is available at [configkit-app-store.html](https://huynhw19.github.io/configkit-app-store.html) and from the main [dashboard](https://huynhw19.github.io/dashboard.html).

## Features

- Browse published apps and filter by iOS, Android, Windows, macOS, Linux, or web. The page preselects a detected operating system when the browser exposes one.
- Search by app name and description and filter by category.
- Publish an app as a file upload or an HTTPS redirect link.
- Save new listings as drafts, then publish, unpublish, archive, edit, or delete them.
- Keep uploaded files in a private Supabase Storage bucket. Published file downloads are issued as short-lived signed URLs to signed-in users.

## Security and distribution notes

- Each listing belongs to its creator; row-level security restricts editing and deletion to that owner.
- Only published listing metadata is visible in the public catalogue.
- Uploaded app files are stored in the private `configkit-app-files` bucket. Object policies restrict uploads, updates and deletes to the creator's own folder. Published downloads require an authenticated session.
- Redirect destinations must use HTTPS.
- Upload limit: 250 MB.
- ConfigKit does not scan, sign, verify, or certify applications. Users should review publishers, permissions, file types, and download sources before installing software.
- The App Store does not install apps automatically; it downloads the file or opens the publisher's external download page.

## Database

Migration: `20261115102034_configkit_app_store_catalog_and_private_files.sql`

Table: `public.configkit_apps`

Storage bucket: `configkit-app-files` (private)


---

## 🌟 A better way to use this guide

Start with the section that matches your goal, then follow any prerequisites before changing the project. If you are exploring, read the overview first. If you are troubleshooting, identify the exact page, action, and expected result before making edits.

### Recommended workflow

1. **Review the current state.** Check the latest source and confirm whether the relevant change is already deployed.
2. **Plan a focused change.** Prefer small, understandable updates over broad edits that are difficult to review.
3. **Protect user data.** Keep private information, credentials, access tokens, and account-specific details out of public files and reports.
4. **Validate the outcome.** Check syntax where applicable, test the relevant workflow, and review both successful and unsuccessful paths.
5. **Record the result.** Note what changed, what was tested, and what remains unverified.

### 🔐 Safety and privacy reminders

- Never commit service-role keys, private keys, OAuth secrets, passwords, or recovery codes.
- Use least-privilege access and enforce authorization on the server or database, not only by hiding interface controls.
- Treat external links and uploaded files as untrusted until reviewed.
- Avoid collecting personal information that is not necessary for the feature. Redact screenshots and logs before sharing them.
- Do not describe a planned or partially tested capability as fully operational.

### 🧭 When you need help

Capture the exact error, the page or feature involved, and clear reproduction steps. Check whether the problem is in the browser, the deployed site, or a connected service. Share only redacted evidence and never include secrets. If the issue may affect security or privacy, use the project's private reporting route rather than a public discussion.

### 📝 Keep the documentation fresh

When the product changes, update the relevant steps, links, examples, and known limitations. Prefer plain language, descriptive headings, accessible formatting, and examples that are safe to copy. Remove obsolete instructions so readers are not left choosing between conflicting versions.

**Clear documentation makes ConfigKit easier to explore, improve, and trust.** 💛
