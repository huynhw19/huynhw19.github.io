# ConfigKit Team Meeting guide

Open [ConfigKit Team Meeting](https://huynhw19.github.io/team-meeting.html).

## What it is

Team Meeting is a browser-based meeting room for invited participants. A signed-in ConfigKit member can host a room; guests can join with the meeting code and a nickname. The current implementation uses a 14-digit meeting code.

## Meeting controls

The page includes camera and microphone controls, device selection where supported, screen sharing, participant roster, raise/lower hand, host lock/unlock and participant removal, chat, full-screen mode, gallery/compact layouts, a meeting timer and connection diagnostics. Browser and operating-system support affects device selection, screen-share audio and picture-in-picture.

## Collaboration tools

The workspace includes a local whiteboard with PNG export, a local agenda, action items, Q&A prompts, polls, chat search, roster/chat/transcript exports, browser captions/transcription where supported, and host-managed breakout rooms. Hosts can create up to ten named rooms, assign participants individually or automatically, run timed sessions (5, 10, 15, 30 or 60 minutes), broadcast to all rooms, and close rooms. Breakout room controls require the host role and the configured meeting backend.

## Nova handoff

Meeting agenda and chat text can be used to prepare a Nova summary prompt. The page lets the host review, copy and manually paste that prompt into Nova. It does not automatically send meeting content to an AI provider.

## Connection and storage boundaries

- Audio/video and supported peer-to-peer file transfer use browser WebRTC. The current implementation uses a public STUN service and does not configure a paid TURN relay. Some networks may therefore prevent a direct connection.
- The file-transfer limit is 20 MB. Transfer is peer-to-peer; do not treat the meeting room as cloud file storage.
- Signalling, meeting state, shared chat, polls and breakout-room state use the configured Supabase meeting service.
- Agenda, action-item, whiteboard, transcript and selected preferences are stored locally in the browser unless the page explicitly shares a message to the room. Local data can be lost when browser storage is cleared or the browser profile/device changes.
- The meeting page does not enable recording by default. Obtain participants' permission before recording through any separate tool.

## Limits and verification

The dedicated Team Meeting smoke-test job passed in workflow [52076509202](https://github.com/huynhw19/huynhw19.github.io/actions/runs/52076509202), and the page deployment completed successfully in [52076509204](https://github.com/huynhw19/huynhw19.github.io/actions/runs/52076509204). These checks do not constitute a live multi-device call test. Real-time media, screen sharing, file transfer and breakout behavior still depend on browser support, network conditions and end-to-end participant testing.

The full-site smoke workflow had separate failures in Sakura School and Avatar World; do not interpret the Team Meeting job result as a pass for the entire site.

## Quick links

- [Open Team Meeting](https://huynhw19.github.io/team-meeting.html)
- [Nova] (https://huynhw19.github.io/nova.html)
- [Privacy Policy](https://huynhw19.github.io/privacy.html)
- [Terms of Service](https://huynhw19.github.io/terms.html)
- [Cookie Choices](https://huynhw19.github.io/cookies.html)
- [Upgrade Roadmap](https://huynhw19.github.io/roadmap.html)
