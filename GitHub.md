# GitHub Guide

Welcome to the GitHub home of **ConfigKit**.

- **Repository:** [huynhw19/huynhw19.github.io](https://github.com/huynhw19/huynhw19.github.io)
- **Live website:** [https://huynhw19.github.io/](https://huynhw19.github.io/)
- **Default branch:** `main`
- **License:** [MIT License](LICENSE)

## Explore the project

Start with the [README](README.md) for the project overview, feature directory, screenshots, technology notes and current storage goals.

Useful project references:

- [Documentation index](docs/README.md) — guides and contribution documentation.
- [ConfigKit platform guide](CONFIGKIT-PLATFORM-GUIDE.md) — platform architecture and operations.
- [Contributing notes](README.md#-contributing) — expectations for focused changes and bug reports.
- [License](LICENSE) — the complete MIT License text.

## Working with the repository

1. Open the repository and review the README and relevant feature documentation.
2. Make a focused change on a separate branch when working on a contribution.
3. Check the affected pages and workflows before proposing the change.
4. Open a pull request describing what changed, why it changed and how it was checked.
5. Review feedback and update the pull request as needed.

For bugs or feature ideas, use the repository's **Issues** tab if issue submissions are enabled. Include the affected page, clear reproduction steps and relevant browser/device details. Remove passwords, tokens, personal information and other secrets from reports.

## GitHub Pages

ConfigKit's public site is hosted with GitHub Pages. Changes merged into the configured publishing branch or source may be deployed by GitHub Pages; deployment timing and configuration are controlled by the repository settings and Actions workflows.

If a change does not appear on the live site, check the repository's **Actions** tab and **Settings → Pages** for the current deployment status and publishing configuration.

## Releases and large files

Use GitHub Releases for versioned downloadable application packages where appropriate. Keep large binary assets out of ordinary source commits. Choose a suitable release-asset or object-storage service, and check its file-size, bandwidth, retention and account limits before publishing.

The 10 GB+ ConfigKit Drive figure described in the README is a product capacity goal, not a claim about the repository's own storage quota or the capacity currently assigned to every ConfigKit account.

## Security and privacy

- Never commit passwords, API keys, access tokens, service-role keys, private keys or recovery codes.
- Do not add private user data, confidential files or credentials to issues, pull requests or public commits.
- Review database migrations, access policies and authentication changes carefully.
- Report security-sensitive problems privately through an appropriate repository-owner contact channel rather than posting exploitable details publicly.

## License

ConfigKit is distributed under the [MIT License](LICENSE). Read the complete license text before reusing or redistributing the project.
