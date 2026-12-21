# ConfigKit Mail

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Check the current project source and deployed version when following time-sensitive instructions.


ConfigKit Mail is an internal mailbox for ConfigKit accounts. It is not a public email provider and does not send to Gmail, Outlook, or other external addresses.

## Conversations

- New messages create a conversation thread.
- Replies retain the original thread ID and point to the message they reply to.
- Inbox, Sent, Trash, and custom folders show one conversation row per thread, with a message count and latest-message preview.
- Opening a conversation displays its message history and marks incoming messages in that thread as read.
- Replies can be sent from the conversation view or from the compose screen's Reply action.
- Existing mail messages were backfilled as one-message threads so their history remains available.

## Mailboxes and storage

- Each signed-in ConfigKit account claims one unique `@configkitmail.com` address.
- Messages are stored in Supabase and access is controlled by the existing mailbox and message Row Level Security policies.
- Existing private attachment storage and draft support remain available.
- Moving a message to Trash or deleting it permanently affects only the current account's copy; the other participant may retain their copy.

## Limitations

- Internal ConfigKit accounts only; no external email delivery or provider sync.
- Not end-to-end encrypted.
- Attachments are available on newly composed messages; inline replies currently contain text only.
- No browser-based two-account end-to-end test has been completed as part of the thread update.


---

## 🌟 Use this guide with confidence

Choose the section that matches your goal, review prerequisites, and confirm the current feature state before changing anything. If a workflow depends on a signed-in account, permissions, or an external provider, check those requirements first. Keep examples aligned with the environment you are actually using.

### A dependable workflow

1. Identify the page, feature, account, and environment involved.
2. Review existing functionality before creating a duplicate.
3. Make one focused change at a time and preserve established safeguards.
4. Test with safe sample data and verify the expected and error paths.
5. Record what changed and what remains pending or unverified.

### 🔐 Protect information

Do not commit passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and trusted server/database authorization. Avoid unnecessary personal data and redact private details from screenshots, logs, and public reports. Treat imported files and external content as untrusted.

### 🧭 Troubleshooting

Confirm the URL, account, and deployment. Read the complete error and identify whether it comes from the browser, application, database, or external service. Reproduce it with safe test data, and avoid repeated submissions if an earlier attempt may already have changed data.

### 📝 Keep it current

Update steps, links, examples, and limitations whenever the feature changes. Prefer plain language, accessible headings, and descriptive links. Clearly distinguish tested capabilities from plans and assumptions.

**Clear documentation makes ConfigKit easier and safer to use.** 💛
