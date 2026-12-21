# ConfigKit Message & Call

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Check the current project source and deployed version when following time-sensitive instructions.


## Features
- Direct account-to-account conversations, started using the recipient's ConfigKit account email.
- Private conversation membership and message history.
- Live message updates through Supabase Realtime.
- Peer-to-peer audio/video calls using browser WebRTC.
- Incoming call prompt, microphone/camera permission, and end-call control.

## Database
Tables: `configkit_message_conversations`, `configkit_message_members`, `configkit_messages`, `configkit_call_sessions`, and `configkit_call_signals`. Row Level Security is enabled on all five tables. A private SECURITY DEFINER membership helper avoids recursive membership policies. Realtime publication includes message and call-session events when the project's publication exists.

## Edge Function
`configkit-messaging` (JWT verification enabled) creates direct conversations for authenticated accounts. The function validates the caller's JWT and performs account lookup and membership creation server-side.

## Call limitations
Calls use WebRTC with a public STUN server only. A TURN relay is not configured, so some networks will not establish a peer-to-peer connection. Calls are not guaranteed, recorded, monitored, or connected to emergency services. Do not rely on ConfigKit Call for urgent help.

## Privacy and security
- Conversation and message reads are limited to conversation members.
- Message sends require the sender to be the authenticated user and a member of the conversation.
- Call signalling rows are readable only by their sender or intended recipient.
- This implementation is not end-to-end encrypted. Do not send passwords, sensitive personal information, medical information, or urgent safety details.
- Use only with people you know and intend to contact.

## Verification status
Database objects and RLS policies were deployed; the messaging Edge Function is active with JWT verification; message and call-session tables were added to the Realtime publication. A full multi-account browser test, real-world network call test, TURN relay test, and independent security review have not been completed.

## Direct conversation management
- Each participant can set a private display name for a direct conversation.
- Participants can archive or restore a conversation in their own list.
- Removing a conversation from history is a per-user soft delete; it does not delete the other participant's copy or the underlying messages.
- The conversation list supports switching between active and archived conversations.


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
