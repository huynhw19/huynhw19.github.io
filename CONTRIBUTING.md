# Contributing to ConfigKit

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This guide is a companion to the current project. Check the live website and repository when details may have changed between releases.


Thank you for your interest in improving ConfigKit! Contributions of code, documentation, accessibility improvements, testing and clear bug reports are welcome.

## Before you start

1. Read the project README and relevant documentation.
2. Search existing issues and pull requests to avoid duplicates.
3. For a substantial change, open an issue first to discuss the goal and approach.
4. Make sure you understand the project's license and respect third-party licenses.

## Making a change

1. Work on a branch or fork rather than making unrelated changes together.
2. Keep each change focused and as small as practical.
3. Follow the existing code style and avoid adding dependencies without a clear reason.
4. Never commit passwords, API keys, access tokens, recovery codes, private configuration or real user data.
5. Do not weaken authentication, authorization, row-level security, consent or privacy protections to make a test pass.
6. For changes involving accounts, permissions, storage or personal data, explain the security and privacy impact.

## Testing

Before opening a pull request:

- Run the relevant checks available in the project.
- Test the affected workflow and note what you could not test.
- Include clear reproduction steps for bug fixes.
- Check that documentation matches the actual behaviour.
- Do not claim a change is tested or deployed unless it really is.

## Pull requests

Please include:

- A short summary of the problem and solution.
- Related issue links, if any.
- Screenshots for meaningful visual changes, with private information removed.
- Tests performed and their results.
- Any known limitations, migration steps or configuration changes.

A maintainer may ask questions, request changes or close a contribution that is out of scope, unsafe, incomplete or not aligned with the project.

## Reporting security issues

Please do not publish exploitable security details, credentials or personal information in a public issue. If GitHub's private vulnerability reporting is enabled for this repository, use the repository's **Security** tab to report the issue privately. Otherwise, contact a repository maintainer through an available private GitHub channel before sharing sensitive details.

## Community expectations

Be respectful, constructive and patient. Critique ideas and code, not people. Harassment, discrimination, threats, spam and deliberate disclosure of private information are not acceptable.

## Copilot and other AI tools

AI-assisted contributions are welcome when permitted by the relevant tool and license terms. Contributors remain responsible for reviewing, testing and understanding submitted work. Do not submit generated code that contains secrets, copied restricted material or unverified security claims.

Thank you for helping make ConfigKit better!


---

## 🌟 Make this guide work for you

You can read this document from beginning to end or jump straight to the section that matches your task. Start with the purpose and prerequisites, then make changes gradually. If a step refers to a feature or service that is not available in your current environment, treat that as a configuration or availability dependency—not as proof that the feature is broken.

### A reliable project workflow

1. **Explore before editing.** Look for an existing page, component, policy, or workflow before creating another one.
2. **Keep the scope clear.** Write down the intended result and avoid unrelated changes.
3. **Respect permissions.** Confirm that each action is authorized and that account-owned data remains protected by server-side checks.
4. **Test carefully.** Validate syntax, inspect relevant errors, and exercise the main workflow without using real secrets or unnecessary personal data.
5. **Communicate honestly.** Separate completed work from pending deployment, incomplete testing, and future ideas.

### 🔐 Responsible development

Never publish passwords, private keys, service-role keys, OAuth client secrets, access tokens, or recovery codes. Keep permissions minimal, review data handling before adding analytics, and redact sensitive details from logs and screenshots. Do not assume that a hidden button or client-side check provides security; enforce permissions at the trusted service or database layer.

### 🧭 Troubleshooting checklist

If a workflow fails, confirm the page URL and account, check whether the latest code is deployed, review the exact error, and identify whether the issue belongs to the browser, the website, or a connected service. Reproduce the problem with safe test data. Avoid repeated submissions when the first attempt may already have changed a record.

### 📝 Documentation quality

Keep examples current and complete. Explain acronyms the first time they appear, use descriptive link text, and include limitations beside the relevant feature. When you discover an outdated step, update it rather than adding a second conflicting instruction.

**Thank you for helping make ConfigKit welcoming, maintainable, and dependable.** 💛
