# ConfigKit Desktop Auto-Updates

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
