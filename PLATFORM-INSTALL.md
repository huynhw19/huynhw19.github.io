# ConfigKit platform downloads and installation

**Desktop and Android package version:** 1.0.5 (build/release in progress; check the Releases page for published assets).

This guide covers packages published from the official ConfigKit GitHub Releases and the supplied iPhone/iPad configuration profile.

## Windows — EXE
1. Download ConfigKit-Windows-Setup.exe from https://github.com/huynhw19/huynhw19.github.io/releases/latest.
2. Run the installer and choose an install location.
3. Launch ConfigKit from the Start Menu or desktop shortcut.

The installer is unsigned. Windows SmartScreen may display an unknown-publisher warning. Verify that the file came from the official repository before proceeding.

## macOS — DMG
1. Download ConfigKit-macOS-arm64.dmg for Apple silicon or ConfigKit-macOS-x64.dmg for Intel from the [latest releases](https://github.com/huynhw19/huynhw19.github.io/releases/latest).
2. Open the disk image and drag ConfigKit into Applications.
3. Eject the disk image and launch ConfigKit from Applications.

The initial app is not signed or notarized. Gatekeeper may block it. Do not bypass macOS security unless you trust the release and have checked the file.

## Linux — AppImage
1. Download [ConfigKit-Linux-x64.AppImage](https://github.com/huynhw19/huynhw19.github.io/releases/latest/download/ConfigKit-Linux-x64.AppImage).
2. Make it executable: `chmod +x ConfigKit-Linux-x64.AppImage`.
3. Launch it: `./ConfigKit-Linux-x64.AppImage`.

Your distribution may need FUSE support for AppImage.

## Android — APK
1. Download ConfigKit-Android.apk on your Android device.
2. Open the downloaded APK.
3. If prompted, allow the browser or file manager to install unknown apps.
4. Return to the installer and tap Install.
5. Consider turning off the install-unknown-apps permission afterwards.

The APK is signed with Android's standard debug certificate for direct testing and distribution, not a private production signing key or Google Play. Android will show an external-source installation warning. Do not use this build for high-assurance enterprise deployment.

## iPhone and iPad — supplied ConfigKit Web Clip profile
ConfigKit provides a ready-to-install Apple configuration profile. It adds a removable Home Screen Web Clip shortcut to the official ConfigKit website; it is not a native iOS app installer.

1. On your iPhone or iPad, open the [ConfigKit Downloads page](https://huynhw19.github.io/downloads.html) in Safari.
2. Tap **Download profile** in the iPhone & iPad section, or [download configkit.mobileconfig directly](https://huynhw19.github.io/configkit.mobileconfig).
3. Open the downloaded file from Safari Downloads or the Files app. iOS/iPadOS will display a profile-downloaded notice.
4. Open Settings and review the profile named **Configkit**.
5. Check that the profile adds one Web Clip labelled **Configkit - everything in one** and that its website is **https://huynhw19.github.io/**.
6. Install only if you want this Home Screen shortcut. You can review or remove the installed profile under **Settings → General → VPN & Device Management**.

This supplied profile contains only a Web Clip payload. It does not configure Wi-Fi, VPN, DNS, certificates or device restrictions, and it does not contain a Wi-Fi password. Installing it does not install a separate app. To create a different profile with other supported payloads, open [ConfigKit Mobileconfig Studio](https://huynhw19.github.io/mobileconfig-builder.html) and review the generated profile before installation.

## Important notes
- Desktop and Android apps are wrappers around the hosted ConfigKit website and need an internet connection.
- Existing website features, authentication and Supabase data remain hosted; the app does not migrate or bundle user data.
- Download desktop and Android packages only from the official repository release page.
- Builds are not currently code-signed/notarized (desktop) or published through app stores.
- The iOS `.mobileconfig` is a device configuration profile containing a Web Clip shortcut, not an iOS app installer.
