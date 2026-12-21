# Education Books

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference evolves with ConfigKit. Confirm current feature availability and permissions in the deployed experience.


The Education Dashboard includes a book authoring and management area at [Education Dashboard](https://huynhw19.github.io/Education-dashboard.html).

## Create and manage books

- Set a title and optional description.
- Add up to 50 chapters. Each chapter has a title and text body.
- Share with all linked students or select one student.
- Save as a draft, publish to the selected audience, or archive.
- Edit, publish/unpublish, archive, or delete a book from Manage books.

Published books appear in the linked student's Student Dashboard. Student accounts can only read published books that are shared with their linked student profile or the whole class.

## Database and privacy

The `education_books` table stores book metadata and chapter content as JSONB. Row-level security allows education account owners to manage their own books. Linked students can only select published books from their linked teacher and, where a book targets one student, only the matching student profile. Anonymous access is revoked.

Apply `supabase/migrations/20261112150000_create_education_books.sql` in any additional Supabase environment. The migration has been applied to the connected Supabase project.

Books are intended for text-based learning content. Do not include confidential student data or sensitive personal information in book content.


---

## 🌟 Make this guide part of your workflow

Use the overview to understand the topic, then move to the relevant details and prerequisites. Check the current project state before relying on older examples. If a feature depends on a signed-in account, a role, or a connected service, confirm that dependency first.

### A smooth, responsible workflow

1. Identify the goal and the exact page or feature involved.
2. Check for existing functionality before proposing a duplicate.
3. Make focused, reviewable changes and preserve existing protections.
4. Use safe sample data and test the main path as well as likely failure cases.
5. Record the result and separate verified behaviour from pending work.

### 🔐 Privacy and security

Never publish passwords, private keys, service-role keys, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and enforce ownership in trusted server/database logic. Minimise personal information, redact screenshots and logs, and review external content before using it.

### 🧭 Troubleshooting

Confirm the URL, account, and deployment, then read the complete error. Identify whether the issue is in the interface, backend, database, or external provider. Reproduce it with safe test data and avoid repeated actions that could create duplicate records.

### 📝 Keep the guide fresh

Update links, instructions, examples, and limitations when the product changes. Use plain language, accessible headings, and descriptive links. Keep planned work clearly separate from features that have been implemented and tested.

**Thank you for helping ConfigKit stay welcoming and useful.** 💛
