# ConfigKit Offline Studio

**Status:** Current source includes the page, offline cache integration, 100 numbered feature sections, 10 studio areas and 100 new studio tool entries. Check the live site and deployment status before describing the latest source as published.

Live page: https://huynhw19.github.io/offline-studio.html

## Product principles

- Free-first: no paid subscription or feature lock is required for the local studio tools.
- Offline-first: the service worker can cache Offline Studio and required assets when the site is visited while online. First-time access while already offline cannot fetch missing files.
- Privacy-friendly: local tool content is saved in browser storage on the current device. It is not automatically uploaded to Supabase by these studio tools.
- Portable: export important work. Clearing site data, private browsing sessions or resetting the browser can remove local content.
- Honest feature labels: a planner or text workspace is not automatically a full desktop-grade editor.

## Studio catalogue

1. Offline Super Dashboard
2. Creative Studio Pro
3. Video Studio
4. Spreadsheet Pro
5. Learning Games World
6. Developer Studio
7. Documents Pro
8. Backup & Recovery Centre
9. Project Manager Pro
10. Ultimate Customisation

Each area contains ten tool entries. Selected entries have dedicated drawing, colour, numeric analysis, safe HTML preview or encrypted export interactions. Other entries provide local text workspaces, starter templates and text export.

## Learning challenge catalogue

The page contains 500,000 generated challenge variations across reusable learning modes. These are not 500,000 separately authored standalone games or game engines.

## Data and backup

- Local text content is stored in browser localStorage through the page's workspace state.
- Drawings and colour selections are also stored locally when saved.
- Encrypted backup export uses Web Crypto PBKDF2 and AES-GCM in supported secure browser contexts. The password is not stored by ConfigKit. If lost, the backup cannot be decrypted by ConfigKit.
- The current encrypted export is an export flow; do not claim a complete restore workflow unless a matching restore feature has been implemented and tested.
- Do not store passwords, recovery codes, payment information or highly sensitive personal data in local studio notes.

## Network boundaries

Offline Studio local tools can work without a network after their files are cached. Account authentication, Supabase sync, community content, external search, maps, remote media and other server-backed functions require an internet connection and may have their own availability limits.

## Maintenance checklist

- [ ] Confirm the service worker caches the current page and required assets.
- [ ] Verify offline redirect works only after the page has been cached online.
- [ ] Test guest use without signing in.
- [ ] Test local save and export behavior for every studio.
- [ ] Test encrypted backup only in a secure context and verify the output format.
- [ ] Confirm no local workspace content is sent to analytics.
- [ ] Check keyboard access, touch targets, focus indicators and reduced-motion behavior.
- [ ] Update Universal Search, Official Wiki, README, privacy and cookie documentation when capabilities change.
