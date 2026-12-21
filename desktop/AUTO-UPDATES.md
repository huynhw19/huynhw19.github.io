# ConfigKit Desktop Auto-Updates

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this reference alongside the current source and deployed experience. Confirm time-sensitive details before relying on them.


ConfigKit Desktop uses `electron-updater` with GitHub Releases as its update provider.

## Supported desktop targets

- Windows: NSIS installer (x64)
- macOS: DMG (Intel x64 and Apple Silicon arm64)
- Linux: AppImage (x64)
- iOS: not supported by this desktop updater

## Runtime behaviour

- Checks for updates shortly after startup.
- Checks again every six hours while the app is open.
- Offers users a choice to download an available update.
- Prompts to restart after the download completes.
- Supports a manual **ConfigKit → Check for Updates…** menu action.
- Does not run the updater in development mode.
- Keeps updater errors in the local application log rather than interrupting normal use.

## Publishing an update

1. Update the version in `package.json` using semantic versioning.
2. Commit the application changes to `main`.
3. Create and push a matching version tag, for example `v1.0.6`.
4. The platform workflow builds Windows, macOS and Linux packages and their `latest*.yml` update feeds.
5. The release job attaches installers, feed metadata, blockmaps and SHA-256 checksums to the GitHub Release.
6. Verify the release assets and test upgrades from the previous installed version on each operating system.

The GitHub repository must be public for this configuration, or private-repository update access must be implemented separately.

## Signing requirements and limitations

- Windows: sign production installers for trusted publisher identity and stronger update authenticity. electron-updater validates packaged update signatures when configured.
- macOS: configure Apple Developer ID signing and notarization secrets before distributing production updates. Unsigned builds are not suitable for a reliable public macOS auto-update channel.
- Linux: AppImage is the supported electron-updater target; other Linux package formats are not covered.
- Keep signing credentials in GitHub Actions secrets. Never commit certificates, passwords, tokens or private keys.

## Release safety

Do not publish a release tag until all platform builds and metadata checks pass. A successful build is not a substitute for installation and upgrade testing on real devices. Test user-data preservation before broad rollout.


---

## 🌟 A friendly guide to using this reference

Start with the section that matches your goal and check the prerequisites before making changes. If the current interface or source differs from an example, pause and confirm the latest implementation. Examples explain a pattern; environment-specific values should always be verified.

### Recommended workflow

1. Confirm the correct page, file, account, and environment.
2. Check whether the feature or fix already exists before creating a duplicate.
3. Keep changes focused and preserve existing safeguards.
4. Test with safe sample data and verify the relevant success and failure paths.
5. Record what changed, what was tested, and what remains unverified.

### 🔐 Privacy and security

Never publish passwords, private keys, service-role keys, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and trusted server-side checks for sensitive actions. Redact personal information from logs, screenshots, and public reports. Treat external content and unknown files as untrusted until reviewed.

### 🧭 Troubleshooting

Confirm the exact URL and account, check whether the latest version is deployed, and read the complete error message. Identify whether the issue belongs to the browser, application, database, or an external service. Reproduce it with safe test data and change one thing at a time.

### 📝 Keep this guide current

Update links, examples, and limitations when the implementation changes. Use plain language, accessible headings, and descriptive links. Clearly distinguish completed work from planned work and unverified deployment or testing.

**Thanks for helping keep ConfigKit clear, friendly, and dependable.** 💛
