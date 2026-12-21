# Security policy

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference supports the project’s ongoing work. Always verify current implementation and deployment status before relying on time-sensitive details.


ConfigKit takes security and user privacy seriously.

## Reporting a vulnerability

Please do not report exploitable vulnerabilities, credentials, access tokens or personal information in a public issue.

If private vulnerability reporting is enabled, use the **Security** tab on the GitHub repository to submit a private report. If it is not available, contact a repository maintainer through a private GitHub channel and share only the minimum information needed to explain the issue.

Please include:

- A concise description of the affected feature.
- The impact you believe is possible.
- Safe reproduction steps that do not access other people's accounts or data.
- Any suggested mitigation, if known.

Do not publicly disclose the issue until the maintainer has had a reasonable opportunity to investigate and address it.

## Scope and safe testing

Only test systems and accounts you own or have explicit permission to assess. Do not access, modify or disclose another person's data. Avoid service disruption, automated high-volume testing and destructive tests.

## Secrets and personal data

Never include passwords, API keys, access tokens, recovery codes, session cookies or real user records in reports, commits, screenshots or logs.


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
