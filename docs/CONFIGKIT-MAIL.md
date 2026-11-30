# ConfigKit Mail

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
