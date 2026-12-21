# ConfigKit security operations

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference supports the project’s ongoing work. Always verify current implementation and deployment status before relying on time-sensitive details.


This repository uses automated source and dependency checks. These checks complement, but do not replace, Supabase authorization and production configuration reviews.

## Automated checks

- **CodeQL** runs on pushes and pull requests to `main`, weekly, and on manual dispatch. It analyzes JavaScript and TypeScript with the security-extended query set.
- **Dependency Review** checks dependency changes in pull requests and blocks changes with known high-severity advisories.
- **Dependabot** checks GitHub Actions dependencies weekly and opens update pull requests.

## Supabase security review

The Supabase project is reviewed separately because database grants, Row Level Security, Auth settings, Edge Function secrets, and backups are not represented completely in this static repository.

Before changing a database function's grants:
1. Inspect its complete function body and caller paths.
2. Verify its authorization checks and intended public/authenticated use.
3. Check the exact function signature and current ACL.
4. Apply the narrowest grant change and test both allowed and denied callers.

A `SECURITY DEFINER` warning is not proof of an exploitable issue. Functions that intentionally support public share links or public counters may need public execution, while administrator functions must verify the authenticated identity and role inside the function.

## Operational checks still requiring provider-side verification

- Enable leaked-password protection in Supabase Auth after reviewing the project's sign-in compatibility.
- Confirm backup/PITR retention and perform a restore test.
- Review all privileged RPCs and storage policies, including negative tests for non-owners.
- Confirm GitHub repository security features (secret scanning, push protection, and private vulnerability reporting) in repository settings.
- Review Dependabot and CodeQL alerts; investigate before dismissing.

Do not put service-role keys, Supabase personal access tokens, database passwords, or user records in GitHub Actions logs or artifacts.


## Verified production snapshot — 19 December 2026

The linked Supabase project was active and healthy during this review.

- **Public schema RLS:** all 307 public tables have Row Level Security enabled; zero public tables were found with RLS disabled.
- **Closed-by-default tables:** 21 RLS-enabled tables currently have no policies. They deny access to ordinary API roles until policies are added; this is not treated as a data leak.
- **Security-definer functions:** 84 public functions use SECURITY DEFINER. All 84 have a fixed `search_path` configuration.
- **Public function grants:** three SECURITY DEFINER functions are executable by `anon`: the token-hash-protected public Drive share reader and the published community game/store counters. These are intentional guest-facing paths; do not revoke them without replacing their product flows.
- **Authenticated function grants:** 56 SECURITY DEFINER functions are executable by `authenticated`. The sampled ConfigKit admin RPCs check the authenticated identity and an owner/admin role before returning or changing administrator data.
- **Negative authorization checks:** sampled administrator snapshot/data RPCs denied both anonymous requests and authenticated requests without a user JWT in transaction-scoped tests.
- **Supabase security advisor:** no critical security findings were returned. Warnings remain for public/authenticated SECURITY DEFINER exposure, GraphQL schema discoverability, and leaked-password protection.
- **Leaked-password protection:** disabled. Supabase documents this feature as Pro-plan-only; the current project organization is on the Free plan. ConfigKit does not upgrade the plan or attempt to enable a paid-only feature.

## Explicitly not certified

- A production backup restore has not been performed. Do not test restore against the live production database; use an isolated recovery environment, which may incur provider costs.
- Rate limiting has not been verified across every public Edge Function. Guest-facing public counters remain callable by design and should be monitored for abuse.
- Global sign-out is available to the currently signed-in user from Admin Security Centre. It revokes refresh sessions; already-issued access tokens may remain valid until expiry. This is not an administrator bulk-revoke tool for arbitrary users.
- A successful CodeQL scan reports findings for the analyzed source and does not certify the security of the live Supabase project or third-party services.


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
