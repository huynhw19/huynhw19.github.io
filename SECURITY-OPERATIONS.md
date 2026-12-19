# ConfigKit security operations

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
