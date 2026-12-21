# ConfigKit GitHub App connection

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this document alongside the current project and confirm time-sensitive details against the latest deployed version.


The GitHub Control Center is an owner-only ConfigKit feature. The browser never receives the GitHub App private key or installation token.

## 1. Configure the GitHub App

Install your GitHub App on the `Huynhw19/huynhw19.github.io` repository. Grant only the permissions required by the features you intend to use:

- Metadata: Read-only (GitHub requires this).
- Contents: Read and write (browse, read and commit files; create branches and releases).
- Issues: Read and write (list and create issues).
- Pull requests: Read and write (list and create pull requests).
- Actions: Read and write (list workflows/runs and dispatch workflows).
- Administration: Read-only (inspect collaborators, webhooks, branch protection and Pages settings).
- Deployments: Read-only (inspect deployment history).
- Environments: Read-only (inspect deployment environments).
- Dependabot alerts: Read-only.
- Code scanning alerts: Read-only.
- Secret scanning alerts: Read-only (alert metadata only; ConfigKit never displays secret values).

Do not enable organization-wide access unless it is genuinely needed. Revisit the permission list if you add more features.

## 2. Add server-side secrets

Open [Supabase Edge Function Secrets](https://supabase.com/dashboard/project/gwhqnqzzlgslwgijkkpt/functions/secrets) for the ConfigKit project and add:

| Secret name | Value |
| --- | --- |
| `GITHUB_APP_ID` | The numeric App ID from your GitHub App settings |
| `GITHUB_PRIVATE_KEY` | The full PEM private key generated for this GitHub App |
| `GITHUB_INSTALLATION_ID` | The installation ID for the installation that has access to the repository |
| `GITHUB_APP_CLIENT_ID` | Optional public Client ID; the API control flow does not need it to mint installation tokens |

The Client ID is not the private key. For the server-to-server GitHub App installation-token flow, the App ID, private key and installation ID are required. A Client Secret is not used by this API flow and must never be placed in the browser.

You can find the installation ID in the GitHub App installation URL after installing the app. Confirm that the installation includes the target repository.

## 3. Verify in ConfigKit

Open `https://huynhw19.github.io/github-control-panel.html` while signed in as the ConfigKit owner. The connection status checks only whether required settings exist; it never returns secret values. Once configured, refresh and test repository overview, files and other tools.

## Security notes

- The Edge Function requires a valid Supabase user JWT and checks the exact ConfigKit owner user ID on every request.
- GitHub App JWTs and short-lived installation tokens are generated server-side.
- The function exposes an allow-list of repository operations, not an arbitrary GitHub API proxy.
- Never commit private keys, Client Secrets, installation tokens or Supabase secret keys.
- Rotate the GitHub App private key if it is ever exposed.


---

## 🌟 Your guide to a smoother experience

This document is here to make the topic easier to understand and work with. Begin with the overview, note any prerequisites, and use the examples as a starting point rather than assuming every environment has identical settings. When a feature depends on a signed-in account, role, or external service, check that requirement before troubleshooting the feature itself.

### Recommended steps

1. **Find the right starting point.** Confirm the page, feature, and account context involved.
2. **Check what already exists.** Reuse established project patterns and avoid duplicate pages, tables, or workflows.
3. **Make a focused update.** Keep changes small, readable, and easy to review.
4. **Verify responsibly.** Test the main path and a reasonable failure path with safe sample data.
5. **Share a useful record.** Explain what changed, what was verified, and what still needs attention.

### 🔐 Privacy, access, and trust

Keep passwords, private keys, service-role keys, OAuth secrets, tokens, and recovery codes out of source control. Apply least-privilege permissions and enforce ownership in trusted server/database logic. Do not expose personal information in public posts, test fixtures, analytics, screenshots, or diagnostic output. Treat user uploads and external content as untrusted input.

### 🧭 If you run into a problem

Confirm that you are using the correct URL and account, check deployment status, and read the full error message. Identify whether the problem is caused by the interface, a database policy, or an external provider. Record safe reproduction steps and redact sensitive information before asking for help. Avoid claiming a fix is complete until the affected workflow has been tested.

### 📝 Keep the guide up to date

Update this document whenever the underlying workflow changes. Use plain language, short sections, accessible headings, descriptive links, and current examples. Clearly label optional capabilities, dependencies, and known limitations.

**A thoughtful guide helps everyone build a better ConfigKit.** 💛
