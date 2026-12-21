# ConfigKit Groups — 67-feature inventory

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this document alongside the current project and confirm time-sensitive details against the latest deployed version.


This inventory documents 67 capabilities available across the existing private Groups experience and the new Groups tools. Group membership and profile content remain private to members; profile bookmarks and pinned groups are stored locally on the current device.

1. Create private groups
2. Join with an invite code
3. One-time invite-code display
4. View your group memberships
5. Rename a group as its owner
6. Delete a group as its owner
7. Leave a group
8. Members-only profile feed
9. Upload mobileconfig profiles
10. 10 MB upload-size limit
11. Private Storage bucket
12. Profile titles
13. Profile descriptions
14. Authenticated profile downloads
15. Profile comments
16. Like reactions
17. Report profiles
18. Report comments
19. Report reasons for spam and unsafe content
20. Moderator report queue
21. Mark reports as reviewing
22. Resolve reports
23. Dismiss reports
24. Hide reported profiles
25. Remove comments
26. View group member roster
27. Promote members to moderators
28. Demote moderators to members
29. Remove ordinary members
30. Moderation audit log
31. Search your group list
32. Sort groups by newest
33. Sort groups by oldest
34. Sort groups alphabetically
35. Pin groups on this device
36. Unpin groups
37. Copy group names
38. Search profile titles
39. Search profile descriptions
40. Search profile filenames
41. Sort profiles newest first
42. Sort profiles oldest first
43. Sort profiles by title
44. Sort profiles by largest file
45. Sort profiles by smallest file
46. Filter your own uploads
47. Filter other members' uploads
48. Filter profiles with descriptions
49. Filter files larger than 1 MB
50. Filter files up to 1 MB
51. Compact profile-card layout
52. Comfortable profile-card layout
53. Clear profile filters
54. Save profile bookmarks on this device
55. View saved profiles only
56. Return to all profiles
57. Export profile lists to CSV
58. Confirm before downloading profiles
59. Copy profile details
60. Save comment drafts for the current session
61. Show comment character counts
62. Search the member directory
63. Filter members by owner, moderator or member role
64. Sort members by join date
65. Sort members by role
66. Export member roles to CSV
67. Copy member summary

## Security notes

- Groups require a signed-in account.
- Profile files remain in the private `configkit-group-profiles` bucket and downloads use the authenticated Storage API.
- Group roles and moderator actions continue to be enforced by Supabase RLS and the existing database functions.
- CSV exports contain group content metadata and member role references. Treat exported files as private.
- Local bookmarks and pinned groups do not sync between devices.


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
