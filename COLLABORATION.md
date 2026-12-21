# ConfigKit Collaboration Studio

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Take your time, follow the sections in order when a sequence is provided, and keep security and privacy in mind. This guide describes project documentation; actual availability can depend on the current website, account permissions, and deployed configuration.


ConfigKit Collaboration Studio is the shared editing workspace at [collaboration.html](https://huynhw19.github.io/collaboration.html).

## What it supports

- Shared text documents and slide-deck outlines.
- Live concurrent editing with Yjs CRDT updates.
- Private Realtime channels with online presence and typing indicators.
- Owner, editor and viewer roles.
- Single-use invitation links with a maximum seven-day expiry.
- Workspace comments and manually named checkpoints.
- Import from ConfigKit Drive and export/download copies.
- Member removal, role changes, workspace deletion and leave-workspace controls.

Documents use a plain-text/Markdown editor. Slide decks are edited as text sections separated by a line containing `---`; this is not a rich visual slide canvas.

## How to use it

1. Sign in to ConfigKit and open Collaboration Studio from the dashboard or site navigation. In Docs & Slides Studio, you can also choose **Collaborate live**; ConfigKit saves a separate Drive copy and opens it as a shared workspace.
2. Create a document or slide deck, or import a saved `.ckdoc.json` / `.ckslides.json` file from Drive.
3. Open **People** and create an Editor or Viewer invitation link.
4. Send the link only to the intended collaborator. The recipient must sign in to ConfigKit to accept it.
5. Edit together. Changes are merged with Yjs and appended to the private update log.
6. Use comments to discuss the work and checkpoints to save named restore points.
7. Save a copy to ConfigKit Drive or download a ConfigKit JSON file when finished.

Invitation links are bearer credentials: anyone who receives an active link can use it once. Links are stored as SHA-256 hashes, expire within seven days, and can be revoked by the owner before acceptance. The raw token is not stored in the database.

## Roles

| Capability | Owner | Editor | Viewer |
|---|---:|---:|---:|
| Read and edit document text | Yes | Yes | Read only |
| See live presence | Yes | Yes | Yes |
| Add comments | Yes | Yes | Yes |
| Create checkpoints | Yes | Yes | No |
| Invite collaborators | Yes | No | No |
| Change roles / remove members | Yes | No | No |
| Delete workspace | Yes | No | No |
| Leave workspace | No (the owner must delete the workspace) | Yes | Yes |

## Security and data model

The feature uses Supabase tables prefixed with `configkit_collab_`:

- `configkit_collab_documents`: workspace metadata and a shared immutable Yjs base state.
- `configkit_collab_members`: membership and role assignments.
- `configkit_collab_invites`: hashed one-time invite tokens and expiry/revocation state.
- `configkit_collab_updates`: append-only Yjs update history.
- `configkit_collab_comments`: member discussion.
- `configkit_collab_snapshots`: named Yjs checkpoints.

Row Level Security is enabled on every table. Access is restricted to authenticated workspace members, with a verified-session gate and an OAuth-client restriction. Editors can append document updates; viewers cannot broadcast document edits. Private Realtime channel policies check membership for presence, editor rights for document-update broadcasts, and owner rights for member-management and workspace-control events. Comments are delivered through the Realtime publication with member-scoped RLS.

The update log is append-only so concurrent edits can be replayed when a collaborator joins. It is not automatically compacted yet; long-lived workspaces with heavy editing may accumulate update rows. Checkpoints are restore points, not automatic log compaction.

## Operational notes

- All collaborators need an internet connection and a signed-in ConfigKit account.
- Yjs is loaded from a version-pinned CDN URL; Supabase JS is loaded from the project's configured CDN version.
- Invitation links are shared manually; the feature does not send invitation emails.
- Removing a member or changing their role triggers a client refresh event. Supabase Realtime authorization is cached for an existing WebSocket until the connection reauthenticates, so users should keep sessions current.
- Test with at least two separate ConfigKit accounts before relying on collaboration for important work. Check editing, invitation acceptance, viewer restrictions, member removal, checkpoints and Drive export.



---

## 🌟 Getting the best from this guide

This document is part of the ConfigKit documentation library. It is designed to make the relevant topic easier to understand, maintain, and discuss. You do not need to be an expert to use it: start with the section that matches your goal, read any prerequisites carefully, and work through one change at a time.

### A smooth workflow

1. **Understand the goal.** Identify the page, feature, policy, or workflow this document covers.
2. **Check the current project state.** The live website, repository, and connected services can change independently. Confirm what is currently deployed before relying on an older note.
3. **Make one focused change.** Keep edits small enough to review and reverse if needed.
4. **Verify the result.** Check the relevant page or workflow, review browser and service errors, and test the important success and failure paths.
5. **Document what changed.** Record the date, affected area, verification performed, and any remaining limitation without including secrets or personal information.

### 🔐 Privacy and security first

- Never commit passwords, private keys, service-role keys, OAuth client secrets, recovery codes, or private access tokens.
- Use the least access required for each task. Keep account-owned data protected by server-side authorization and database policies.
- Avoid placing personal information in screenshots, issue reports, analytics events, or public examples.
- Treat uploaded files and external links as untrusted until reviewed. Do not run unknown code simply because it appears in a guide.
- Be clear about what is tested, what is planned, and what still needs verification. A successful code change is not automatically proof of a successful production deployment.

### 🧭 If something does not work

First check that you are using the intended page and account, that the latest change has reached the deployed site, and that any required service configuration is present. Read the complete error message and note the affected page and action. Retry only after understanding whether the first attempt changed data. If the issue persists, prepare a concise report with reproduction steps and redacted evidence. Never include credentials or private account data.

### 📝 Keeping this document useful

Documentation should evolve alongside the product. When a workflow changes, update the relevant steps, links, screenshots, examples, and limitations together. Prefer plain language, descriptive headings, short paragraphs, and examples that can be safely copied. Remove outdated claims instead of leaving conflicting instructions in place.

**A good ConfigKit guide is clear, honest, accessible, and safe to follow.** Thanks for helping keep the project welcoming and well documented. 💛
