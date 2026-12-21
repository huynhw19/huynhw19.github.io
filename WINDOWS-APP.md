# ConfigKit for Windows

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Keep this reference in step with the latest project source and deployed experience. Verify environment-specific details before acting.


**Current package version:** 1.0.5 (build/release in progress; check the official Releases page for installer availability).

ConfigKit for Windows is an Electron desktop shell for the existing hosted ConfigKit website.

## What it does

- Opens [https://huynhw19.github.io/](https://huynhw19.github.io/) in a standalone desktop window.
- Keeps the existing web application, Supabase authentication, and backend; it does not duplicate or migrate user data.
- Uses a persistent application browser profile so normal web sign-in sessions can be retained.
- Provides desktop menus, reload, zoom and full-screen controls.
- Creates Start Menu and optional desktop shortcuts through the Windows installer.

An internet connection is required. This first version is a desktop wrapper, not an offline copy of the website. The installer is not code-signed; Windows may show a SmartScreen unknown-publisher notice.

## Download the installer

1. Open the repository's **Actions** tab.
2. Select **Windows desktop app**.
3. Choose **Run workflow** on the `main` branch.
4. Wait for the **build-windows** job to finish successfully.
5. Open the completed run and download **ConfigKit-Windows-Installer** from Artifacts.
6. Extract the artifact ZIP and run the `ConfigKit-Setup-...`.exe installer.

Workflow artifacts are retained for 30 days. To publish a persistent versioned download, push a version tag such as `v1.0.5`; the workflow will attach the installer to a GitHub Release.

## Build locally

Requires Node.js 22 and Windows.

```powershell
npm install
npm run dist:win
```

The installer is written to `release/`.

## Security notes

- Electron Node.js integration is disabled in the website renderer.
- Context isolation, sandboxing and web security are enabled.
- Only HTTP(S) links can be opened as external windows.
- The desktop wrapper does not contain Supabase service-role credentials or any private application secrets.
- The website and its existing server-side access controls remain responsible for authentication and authorization.

## Current scope

This package loads the live website in an Electron window. It does not currently bundle the website for offline use, implement an auto-updater, or provide a signed Windows installer. The GitHub Actions build must complete successfully before an installer is available to download.


---

## 🌟 Make your ConfigKit workflow smoother

Start with the goal of the task, check any prerequisites, and follow the instructions in order where a sequence is provided. If the current interface or source differs from an example, pause and confirm the latest behaviour before proceeding.

### A practical checklist

- [ ] Confirm the correct page, file, account, and environment.
- [ ] Check whether an equivalent feature or fix already exists.
- [ ] Keep the change focused and preserve unrelated behaviour.
- [ ] Use safe sample data and protect private information.
- [ ] Test the relevant success and failure paths.
- [ ] Record what is complete and what remains unverified.

### 🔐 Privacy and security

Never commit passwords, private keys, service-role keys, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and trusted server-side checks for sensitive actions. Redact personal information from logs, screenshots, and public reports. Treat external content and unknown files as untrusted until reviewed.

### 🧭 Troubleshooting

Confirm the current deployment, exact URL, and signed-in account. Read the complete error message and identify whether the issue belongs to the browser, the application, a database policy, or an external service. Reproduce it with safe test data and change one thing at a time. Share only redacted steps and evidence when asking for help.

### 📝 Documentation maintenance

Update this guide when the underlying feature changes. Prefer clear language, accessible headings, descriptive links, and examples that match the current implementation. Keep known limitations visible and distinguish planned work from verified functionality.

**Thanks for helping make ConfigKit better for everyone.** 💛
