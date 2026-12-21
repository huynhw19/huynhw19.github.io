# ConfigKit release history and release process

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference supports the project’s ongoing work. Always verify current implementation and deployment status before relying on time-sensitive details.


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


---

## 🌟 Working with this guide

Use the sections as a practical reference, not as a substitute for checking the current project state. Confirm prerequisites before acting, especially when a workflow involves account permissions, publishing, security controls, or an external service. If the live interface differs from the document, pause and verify the current implementation before continuing.

### A careful and dependable workflow

1. **Review the context.** Identify the relevant repository, page, service, and environment.
2. **Confirm authority.** Make sure the action is permitted and uses the correct account and role.
3. **Plan the smallest useful change.** Avoid unrelated edits and preserve existing safeguards.
4. **Validate.** Check the code or configuration, test the relevant path, and review the outcome.
5. **Record accurately.** State what was changed, what was tested, and what remains pending.

### 🔐 Protect people and project assets

Never publish passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Use least-privilege access, trusted authorization checks, and appropriate private reporting routes for sensitive issues. Redact personal information from screenshots, logs, and issue reports. Treat unexpected files, links, and messages as untrusted input.

### 🧭 When something goes wrong

Check the exact environment and deployment first. Capture the complete error message, identify the component involved, and reproduce the issue with safe test data. Avoid repeated operations if the first attempt may already have changed state. Share only the minimum redacted information needed to explain the problem.

### 📝 Maintain a trustworthy reference

Keep instructions aligned with the implementation. Use accessible headings, clear language, descriptive links, and current examples. Label limitations and pending verification honestly; never imply that a security control or release is complete without evidence.

**Thank you for helping ConfigKit stay clear, secure, and welcoming.** 💛
