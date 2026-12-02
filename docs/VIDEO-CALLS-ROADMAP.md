# ConfigKit Video Calls — implementation plan

## Goal

Deliver a reliable one-to-one video-call experience in two existing ConfigKit areas:

1. **ConfigKit Calls** — for authenticated ConfigKit members, initiated from an existing direct conversation in ConfigKit Messages.
2. **Kids Message Calls** — for child profiles in Kids Zone, with incoming invitations delivered to Kids Zone → Mailbox and strict parent-approved contact controls.

This document records the inspected baseline and the implementation gates. It is not a claim that the new notification workflow or production-ready calling infrastructure has shipped.

## Existing implementation found in the repository

### ConfigKit Messages

- `message.html` already creates rows in `configkit_call_sessions` and exchanges WebRTC offer/answer/ICE data through `configkit_call_signals`.
- Incoming calls are currently discovered by polling every four seconds while `message.html` is open.
- The incoming flow uses a browser `confirm()` prompt rather than a persistent in-app incoming-call card with separate Accept and Decline controls.
- The current WebRTC configuration uses a public STUN server only. No TURN relay is configured.
- `docs/CONFIGKIT-MESSAGE-CALL.md` documents the current tables, RLS intent, and verification limitations.

### Kids Messages

- `kids-messages.html` already exposes voice and video call controls for an approved friendship.
- The `kids-messaging` Edge Function's `call_permission` action checks that the signed-in child is enabled for messaging and calling, that the friendship is approved by both parents, and that the other child is also enabled for messaging and calling.
- The current call signal channel is scoped to the friendship and uses Supabase Realtime private broadcast.
- The recipient must have the relevant friend conversation open to subscribe to the call channel; incoming offers use a browser confirmation prompt.
- `family_children.call_enabled` is parent-controlled and defaults to false.
- Kids Messages already prohibits photo/video/document message attachments. A live video call is a separate, explicitly approved feature and must not weaken the attachment restrictions.
- Existing parent/guardian oversight and friendship approval rules must remain intact.

## Target user flows

### A. ConfigKit Calls

1. A signed-in member opens an existing direct conversation and chooses **Video call**.
2. The server verifies that the caller is a conversation member, the conversation is eligible for calling, and neither participant has blocked the other.
3. A short-lived call invitation is created for the other participant. The recipient receives an in-app notification and an incoming-call card in ConfigKit Messages.
4. The recipient chooses **Accept** or **Decline**. No camera or microphone is activated before the recipient accepts.
5. On acceptance, both browsers request the necessary camera/microphone permissions and establish the WebRTC connection.
6. Either participant can end the call. Unanswered invitations expire automatically.

### B. Kids Message Calls

1. A child opens Kids Zone → Kids Messages and selects an existing approved friend.
2. The child can initiate a video call only when both families have approved the friendship and both parents have enabled calls for their child.
3. The recipient receives an invitation in **Kids Zone → Mailbox**, even when the friend chat is not open.
4. The child can choose **Accept** or **Decline**. The camera and microphone remain off until acceptance and browser permission.
5. The call connects only after the server re-checks both child profiles, the friendship status, both parent approvals, both call-enabled flags, and any block/removal state.
6. A parent can disable calls or remove the friendship at any time. A revoked permission prevents new calls and terminates or invalidates an active session.
7. Children are clearly told that a parent/guardian can review call metadata and control calling. Do not record or store call audio/video.

## Safety and privacy requirements

- One-to-one calls only for the first release; no group calls, public caller directory, anonymous calls, or calls from arbitrary email addresses.
- Kids callers and recipients must be the exact two child profiles in a currently approved friendship. Both families' approval flags and both child call-enabled settings are mandatory.
- Server-side authorization is authoritative. Never rely on hidden buttons, client-supplied child IDs, or user-editable metadata for permissions.
- Every create, accept, decline, ICE-signal, and end operation must validate the authenticated participant and current call state.
- Use short invitation expiry, rate limits, duplicate-call prevention, and a maximum call duration appropriate to the product's family controls.
- Keep call signalling private to the two participants. Apply RLS to all call tables and ensure Realtime channel authorization checks the same relationship.
- Do not put SDP, ICE candidates, private tokens, or sensitive child details in general-purpose notification text.
- Provide clear Accept, Decline, End call, microphone mute, and camera off controls. Camera and microphone are off until the user explicitly accepts and grants browser permission.
- Provide block/report controls and make it easy for a child to leave immediately and tell a trusted adult.
- Do not record calls. Do not promise end-to-end encryption unless a separately reviewed protocol is implemented.
- Do not imply that in-app notifications are push notifications. Background delivery requires a separately reviewed web-push/PWA design and explicit browser permission.
- Parent/guardian controls must remain available and default to calls disabled for new child profiles.

## Technical work plan

### Phase 1 — invitation and inbox workflow

- Replace browser confirmation prompts with accessible incoming-call UI.
- Add a server-authorized call invitation lifecycle: ringing, accepted, declined, expired, cancelled, ended.
- Add recipient-specific notification records for adult calls and a child-safe Kids Mailbox invitation view.
- Use Realtime for foreground updates, with a bounded refresh fallback. Do not expose call signalling payloads through notification rows.
- Make Accept/Decline idempotent and reject stale or already-answered invitations.

### Phase 2 — authorization and abuse resistance

- Review existing `configkit_call_sessions` and `configkit_call_signals` RLS policies and the `configkit-messaging` Edge Function before extending them.
- Add server-side call lifecycle actions and validate membership/relationship on every transition.
- Extend the `kids-messaging` Edge Function with child-call invitation actions, preserving its existing PIN-authenticated child session model.
- Ensure parent permission revocation, friendship removal, blocking, and account disablement invalidate invitations and active sessions.
- Add per-user and per-child rate limits, invitation expiry, and concurrent-call limits.

### Phase 3 — connection reliability and UX

- Configure a managed TURN relay using server-side secrets; never place TURN credentials or service-role keys in browser code or the repository.
- Use short-lived TURN credentials and document the service owner, cost, and rotation procedure.
- Improve video-call UI for mobile, camera switching where supported, mute, camera off, connection state, and clean teardown.
- Provide graceful fallback when camera access is denied or the browser/device cannot support video.

### Phase 4 — verification and rollout

- Add automated tests for authorization and call-state transitions.
- Test with at least two independent adult accounts and two independent parent accounts with child profiles.
- Verify one-sided friendship approval, disabled calling, removed friendships, blocked users, forged participant IDs, expired invitations, duplicate accept/decline, and cross-account data access are denied.
- Test on supported desktop and mobile browsers and on restrictive networks with TURN.
- Run database security advisors and inspect RLS, grants, Realtime authorization, and Edge Function JWT verification.
- Keep the feature gated until security review and multi-account browser tests pass.

## Acceptance criteria

- An adult recipient sees a clear incoming video-call notification without needing to have the conversation open.
- A child recipient sees the incoming invitation in Kids Zone → Mailbox without needing to have the friend chat open.
- Accept starts media permission prompts only after explicit acceptance; Decline never starts media.
- Only the intended recipient can accept or decline an invitation.
- A call cannot start if a participant is not a conversation member / approved child friend.
- Kids calls cannot start unless both families approved the friendship and both parents enabled calling for their child.
- Revoking permission or removing/blocking a friendship prevents further signalling and invalidates the call.
- Invitations expire and cannot be accepted twice.
- No call recording or media attachments are introduced.
- TURN connectivity and multi-account browser tests pass before describing calls as production-ready.

## Known release blockers

- TURN relay credentials/service are not yet configured.
- The inspected adult and child call flows use browser confirmation prompts or chat-scoped listeners rather than the requested persistent incoming-call inbox.
- The inspected repository documentation says multi-account browser tests and real-world network tests have not been completed.
- Supabase schema/Edge Function changes must be reviewed and deployed in the connected backend; a GitHub commit alone does not deploy those backend changes.

## Related files

- `message.html`
- `docs/CONFIGKIT-MESSAGE-CALL.md`
- `kids-messages.html`
- `KIDS-MESSAGES.md`
- `family-dashboard.html`
- `supabase/functions/configkit-messaging/`
- `supabase/functions/kids-messaging/`
- `supabase/migrations/`


## Proposed 20-feature product checklist

These are product requirements to deliver across the two call experiences. They are proposed scope, not features already shipped.

1. Incoming video-call notifications.
2. Accept incoming calls.
3. Decline incoming calls.
4. Missed-call notices.
5. Recent call history.
6. Approved-contact call entry points.
7. Availability status.
8. Do Not Disturb.
9. Microphone mute.
10. Camera on/off.
11. Call duration timer.
12. Call waiting or busy handling.
13. Clear end-call control.
14. Block callers.
15. Report a caller or safety concern.
16. Approved-contact enforcement.
17. Parent-managed Kids calling permissions.
18. Kids Zone → Mailbox call invitations.
19. Privacy and notification preferences.
20. Connection-quality and reconnect indicators.

The checklist must be delivered behind the same permission model and release gates above. In particular, missed-call history and call notifications must not reveal private signalling data, and parent controls must override child call preferences.
