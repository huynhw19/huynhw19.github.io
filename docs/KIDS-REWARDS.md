# Family Rewards & Achievements Centre

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference evolves with ConfigKit. Confirm current feature availability and permissions in the deployed experience.


Live page: https://huynhw19.github.io/family-rewards.html

## What it does

- Parents can create reward choices for each child profile.
- Parents can award points for effort, kindness, helpfulness and learning.
- Children with a linked child sign-in can view their available balance and request an active reward.
- Parents review redemption requests. Approval deducts points; declining leaves the balance unchanged.
- Parent and child views refresh from Supabase Realtime.
- The 50 Kids Achievements page syncs completion badges to the linked child profile; guest progress remains browser-local.
- The parent view brings together that child's educational game attempts, completed storytelling activities, achievement badges and the household's completed chores.

Points are family encouragement, not money, grades or a measure of a child's worth. Families should agree on fair and age-appropriate reward expectations.

## Database

Migration tables:

- `public.family_reward_catalog`: parent-managed reward options, scoped to one family and child.
- `public.family_reward_activity`: immutable point awards and child redemption requests/reviews.
- `public.family_child_achievements`: one shared completion record per child and achievement index (0–49).

Both tables have RLS enabled, no anon access, authenticated grants limited to the operations used by the page, verified-session and OAuth-client restrictive gates, and Realtime publication membership.

The policies scope parents to their own child profiles and children to their own linked profile. Children can only create pending redemption requests for active rewards. Parents can award points and review pending requests. A database trigger prevents editing the core details of an activity and checks the available points again when a parent approves a redemption. A partial unique index allows only one pending redemption request per child at a time, so multiple open requests cannot race to spend the same balance.

## How to use

1. Sign in to the Family Dashboard and make sure a Family ID is set up.
2. Open the child-specific **Rewards & Points** shortcut on a child profile.
3. Create one or more rewards and award points for positive actions.
4. Open Kids Zone as the linked child account and choose **Family Rewards & Points**.
5. The child can request a reward when their approved balance is sufficient; the parent approves or declines it from the dashboard.

A child needs a linked `family_children.child_user_id` sign-in to use the child view and sync achievement progress. A guest can still use public Kids Zone activities but cannot see private family reward balances; guest achievement progress stays on that browser.

## Verification

- RLS, grants, policies and Realtime publication were checked after migration.
- Supabase project-wide advisors still report pre-existing findings on unrelated tables/functions (including a user-metadata RLS policy on `enterprise_jobs` and existing callable security-definer functions). These are outside the two new rewards tables and were not changed by this feature.
- Complete acceptance testing still requires separate parent and linked-child sessions on the live Pages site.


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
