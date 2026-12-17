# ConfigKit release history and release process

This file records GitHub Releases that are visible in this repository and defines a cautious checklist for future maintainers.

## Published GitHub Releases

| Git tag | GitHub release title | Published | Prerelease | Uploaded release assets |
|---|---|---|---|---|
| `v1.05` | Configkit downloader | 2026-12-16 | No | None listed by GitHub at the time this file was checked |

The `v1.05` release currently has no uploaded binary assets. Its release description is informal and does not identify tested platforms or a source commit summary. Do not assume that a downloadable desktop installer is attached to this release.

## Version information that needs reconciliation

The repository's README currently contains multiple desktop version references:
- The opening summary says the current desktop package version is `1.0.4`.
- A later section is titled `ConfigKit Desktop 1.0.5` and describes package version `1.0.5`.
- The GitHub Release tag is `v1.05`, which is a separate tag string and should not automatically be treated as equivalent to `1.0.5`.

These references have deliberately been recorded as observed, not silently rewritten. Before the next release, the maintainer should verify the actual package manifests and published assets, choose the correct version, and update all references consistently.

## Release checklist

Before publishing a release:

1. Confirm the intended source commit is on the default branch.
2. Check the repository's latest required GitHub Actions runs and resolve failures.
3. Build each platform package that will be advertised; do not list platforms that were not built.
4. Test installation and basic launch on each supported platform where practical.
5. Confirm package version metadata matches the release tag and download page.
6. Review dependency changes and security advisories; do not ship known vulnerable dependencies without documenting and accepting the risk.
7. Check that the release contains no credentials, private configuration, personal data or test accounts.
8. Write release notes with user-visible changes, fixes, known limitations and migration/configuration notes.
9. Attach only the installer assets that were actually built and tested.
10. Verify the published release page and every download link after publication.

## What counts as verification

- A successful website smoke test is evidence for the checks included in that workflow, not proof that every feature works.
- A successful Pages deployment confirms the deployment workflow completed, not that all third-party services or account flows work.
- A package build is not the same as a successful installation and runtime test.
- A source version update or Git tag alone does not mean a downloadable installer has been published.

## Maintenance notes

- Review open Dependabot/security update pull requests regularly.
- Keep `SECURITY.md` current and use private reporting for sensitive vulnerability details.
- Keep `MAINTAINERS.md` aligned with the process actually followed.
- Do not create a release merely to increase activity or appear more popular.
