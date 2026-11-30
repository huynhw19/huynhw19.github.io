# ConfigKit Message & Call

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
