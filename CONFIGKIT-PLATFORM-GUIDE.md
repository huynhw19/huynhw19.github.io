# ConfigKit Platform Guide

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This guide is a companion to the current project. Check the live website and repository when details may have changed between releases.


This guide describes the shared architecture and operating model of ConfigKit. It complements the end-user [Complete Guide](https://huynhw19.github.io/complete-guide.html), [Official Wiki](https://huynhw19.github.io/wiki.html), [Account Guide](https://huynhw19.github.io/account-docs.html), and feature-specific setup notes in this repository.

## 1. Platform overview

ConfigKit is a browser-delivered application hosted on GitHub Pages. Its pages are primarily HTML, CSS and JavaScript. Supabase provides authentication, PostgreSQL data, Row Level Security (RLS), Storage and selected Edge Functions.

The main entry points are:

- Public homepage: https://huynhw19.github.io/
- Signed-in dashboard: https://huynhw19.github.io/dashboard.html
- Universal Search: https://huynhw19.github.io/universal-search.html
- Community roadmap: https://huynhw19.github.io/roadmap.html
- Official Wiki: https://huynhw19.github.io/wiki.html

The repository is the source of truth for static pages, browser-side workflows, documentation and deployment automation. Backend behaviour also depends on the Supabase project schema, policies, functions and server-side secrets.

## 2. Main platform layers

| Layer | Responsibility |
|---|---|
| GitHub Pages | Delivers public HTML, CSS, JavaScript and static assets |
| Browser application | Renders workspaces and calls permitted Supabase APIs |
| Supabase Auth | Authenticates members and manages sessions |
| PostgreSQL | Stores application, community and account-scoped records |
| Row Level Security | Enforces which rows the current role and user may read or change |
| Supabase Storage | Stores private files behind storage policies |
| Edge Functions | Performs selected privileged or server-mediated operations |
| GitHub Actions | Runs repository checks and publishes the Pages site |

A public browser key is not a secret. Service-role keys, API keys and other privileged credentials must remain in server-side secrets and must never be committed to the repository or embedded in browser code.

## 3. Identity and connected applications

ConfigKit operates an OAuth 2.1 / OpenID Connect identity-provider flow through Supabase Auth OAuth Server. Approved third-party applications can offer “Sign in with ConfigKit”.

Useful pages:

- [OAuth developer guide](https://huynhw19.github.io/oauth-developer-guide.html)
- [Register an OAuth app](https://huynhw19.github.io/oauth-apps.html)
- [OAuth test client](https://huynhw19.github.io/oauth-test.html)
- [Connected Apps](https://huynhw19.github.io/connected-apps.html)

The integration uses Authorization Code with PKCE (S256). Public browser/mobile clients use PKCE and do not have a client secret. Confidential clients keep their secret on a trusted server. Redirect URIs must exactly match the URI registered for the client.

OAuth scopes such as `openid`, `email` and `profile` describe identity claims. ConfigKit-specific permissions are separate consented capabilities and are only meaningful where the application and backend have explicit enforcement for them. Approval and consent do not grant blanket access to ConfigKit data.

## 4. Owner and administrator operations

The [Admin Portal](https://huynhw19.github.io/admin-portal.html) is the protected operations workspace. Members can apply for administrator access; the ConfigKit owner reviews applications. The owner role is reserved to the existing owner identity.

The admin workspace brings together supported operations such as account moderation, reports and content review, developer app review, support workflows, announcements, feature flags, audit history and owner-only maintenance controls.

Important boundaries:

- An administrator role is not the same as owner access.
- Owner-only controls remain restricted to the owner.
- Privileged account operations are mediated by server-side Edge Functions.
- The browser must never receive the Supabase service-role key.
- RLS and function-level authorization must remain in place when adding modules.

A feature-flag record is a registry value; a feature only changes behaviour when its own code explicitly reads and applies that flag.

## 5. Announcements

Published platform announcements are available at [Announcements](https://huynhw19.github.io/announcements.html). The public page should expose only records whose status is published. Drafting and publishing are administrator workflows and must remain protected by backend authorization.

## 6. Universal Search

[Universal Search](https://huynhw19.github.io/universal-search.html) combines a curated directory of ConfigKit pages with indexed database content.

- The local directory provides searchable tools, guides and platform destinations without requiring sign-in.
- Signed-in users can search indexed community, education, video, group and account-owned records through the `configkit_universal_search` RPC.
- The RPC uses PostgreSQL full-text search and returns ranked, bounded results.
- Private content remains subject to the underlying table's RLS policies. The search function must not be converted into an unrestricted privileged data endpoint.
- Public roadmap items and published announcements are included in the search index.

See [Universal Search implementation notes](docs/UNIVERSAL-SEARCH.md) for categories, query behaviour and maintenance guidance.

## 7. Data protection and operational rules

1. Keep RLS enabled on exposed tables and storage objects.
2. Write policies for the actual ownership, relationship or role boundary; authentication alone is not authorization.
3. Keep privileged credentials in Supabase secrets and server-side execution contexts.
4. Validate the caller's identity and role inside every privileged Edge Function.
5. Treat user-generated text, files and external content as untrusted input.
6. Keep public search limited to public records; rely on RLS for private records.
7. Do not describe a feature as live merely because a roadmap item, UI link or database row exists. Verify the relevant workflow and backend path.
8. Update the relevant feature guide and Universal Search catalogue when a user-facing page or capability changes.

## 8. Repository workflow

- Keep feature implementation in the relevant page, shared asset or Supabase function.
- Keep database changes in reviewed SQL migrations and verify the resulting schema and policies.
- Pin important client-library versions consistently across pages.
- Run syntax checks and automated browser/deployment checks for changed pages.
- Review GitHub Actions and Pages deployment results before calling a change published.
- Record any test that requires a real signed-in account separately from checks that can be automated.

## Related documentation

- [README](README.md)
- [Universal Search documentation](docs/UNIVERSAL-SEARCH.md)
- [OAuth provider setup](OAUTH-PROVIDER.md)
- [Authentication and OAuth provider notes](OAUTH-PROVIDER.md)
- [Collaboration setup](COLLABORATION.md)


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

## 9. Nova, discovery and OAuth administration

### Nova
Nova brings Chat, Work and Ideas into one workspace. Guest drafts are held locally in the browser. Signed-in workspace records are associated with the current account through the configured Supabase project. AI replies rely on the existing Supabase AI function and its configured provider; availability and usage limits may apply. Review outputs before using them.

### Universal Search and ConfigKit Search
Universal Search indexes ConfigKit destinations and requests only supported account-backed results allowed by the signed-in user's permissions. It is not a universal file crawler. ConfigKit Search is a separate external web, image and news search service and may be subject to provider quotas.

### OAuth App Studio
The OAuth App Studio is an owner-only administration page. Its client-side visibility gate is a convenience; every privileged backend action must still enforce authenticated owner authorization. Never publish client secrets or signing keys. OAuth server enablement and discovery must be verified in the live Supabase project before announcing the provider as operational.

## 10. Release and deployment accuracy

A commit records source changes; it does not prove that GitHub Pages, Supabase functions, Streamlit Cloud or a desktop installer has deployed successfully. Verify the target service and its main user workflow before describing a change as live. The Downloads page is authoritative for published installer links; a project version label is not itself an installer.

## 11. Streamlit repository boundary

The standalone Streamlit setup guide and Codespaces auto-launch devcontainer have been removed. The separately hosted Streamlit workspace still relies on its application source and dependency manifest in the repository. Keep those deployment inputs unless the hosted deployment is intentionally retired. Store credentials only in the hosting provider's secret manager.

## 9. Nova, discovery and OAuth administration

### Nova
Nova brings Chat, Work and Ideas into one workspace. Guest drafts are held locally in the browser. Signed-in workspace records are associated with the current account through the configured Supabase project. AI replies rely on the existing Supabase AI function and its configured provider; availability and usage limits may apply. Review outputs before using them.

### Universal Search and ConfigKit Search
Universal Search indexes ConfigKit destinations and requests only supported account-backed results allowed by the signed-in user's permissions. It is not a universal file crawler. ConfigKit Search is a separate external web, image and news search service and may be subject to provider quotas.

### OAuth App Studio
The OAuth App Studio is an owner-only administration page. Its client-side visibility gate is a convenience; every privileged backend action must still enforce authenticated owner authorization. Never publish client secrets or signing keys. OAuth server enablement and discovery must be verified in the live Supabase project before announcing the provider as operational.

## 10. Release and deployment accuracy

A commit records source changes; it does not prove that GitHub Pages, Supabase functions, Streamlit Cloud or a desktop installer has deployed successfully. Verify the target service and its main user workflow before describing a change as live. The Downloads page is authoritative for published installer links; a project version label is not itself an installer.

## 11. Streamlit repository boundary

The standalone Streamlit setup guide and Codespaces auto-launch devcontainer are being removed. The separately hosted Streamlit workspace still relies on its application source and dependency manifest in the repository. Keep those deployment inputs unless the hosted deployment is intentionally retired. Store credentials only in the hosting provider's secret manager.
