# ConfigKit Matterport Studio

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This guide is maintained with the project. Some details may change as pages, permissions, and connected services evolve.


Matterport Studio is a public-facing tour viewer and a signed-in cloud project workspace.

## Guest access
- Browse projects whose visibility is set to Public.
- Load the public demo or a Matterport model ID / Showcase URL in the embedded Matterport Showcase viewer.
- Paste a full `https://discover.matterport.com/...` space-page URL to open that Discover page directly on Matterport and save it as a local shortcut or cloud project.
- Discover pages are not embedded inside ConfigKit; Matterport handles the Discover page and its own access settings.
- Save tour shortcuts locally in the current browser.

Guests cannot create cloud projects, see private projects, access comments/notes/activity, or manage collaborators.

## Signed-in access
- Create, edit and delete projects (only the owner can delete).
- Set project visibility to Public or Private.
- Categorise projects, add tags and descriptions, and mark featured projects.
- Add personal private notes and favourites.
- Comment on projects to which the account has access.
- Share a project with an existing ConfigKit account as Viewer or Editor.
- Remove collaborators, review project activity, and export/import JSON backups.
- Realtime refreshes project lists when shared project metadata changes.

Project data is stored in Supabase. Notes are stored separately per user and are not visible to other collaborators. Collaborators can view and comment; Editors can update project details. The project owner controls sharing and deletion.

## Supabase security
The database schema is created by the migrations:
- `20261201084722_configkit_matterport_cloud_projects_collaboration.sql`
- `20261201084733_matterport_enforce_verified_sessions.sql`
- `20261201084810_matterport_public_project_policy_execution.sql`
- `20261201084917_matterport_split_public_project_policy.sql`

All six tables have RLS enabled. Guests receive only the public-project SELECT policy. Authenticated access is owner/member scoped. Write access is blocked for OAuth client tokens and requires ConfigKit's verified-session gate. Collaborator membership is added through the `matterport_share_project` RPC, which accepts an existing ConfigKit account email and Viewer/Editor role. It does not send an email invitation.

## Important limits
- ConfigKit stores Matterport model IDs and project metadata; it does not upload or own Matterport 3D models.
- Matterport controls access to restricted models and may disallow embedding.
- Discover page URLs are stored in the existing `model_id` text field as links; they are opened externally rather than treated as Showcase model IDs.
- Matterport Discover pages are supported as direct links, not as a searchable Discover catalogue or an authenticated Discover API integration.
- Matterport Cloud sign-in, Matterport API/OAuth, automatic model discovery, and email invitations are not implemented.
- Saved browser shortcuts are device-local; cloud project records are synced via Supabase.


---

## 🌟 Explore with confidence

Use this guide to understand the topic, plan your next step, and find the right place to verify the result. Read prerequisite notes before changing settings. If you are following an example, adapt it to the current project rather than copying values that belong to another environment.

### A simple success checklist

- [ ] I have identified the correct page, repository file, or service.
- [ ] I checked whether the feature already exists.
- [ ] I understand which account or permission level is required.
- [ ] I have avoided including secrets or unnecessary personal information.
- [ ] I tested the relevant workflow with safe sample data.
- [ ] I can explain what is complete and what remains unverified.

### 🔐 Keep accounts and information safe

Do not place passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes in public files. Prefer least-privilege access, server-side authorization, and clear user consent. Review logs and screenshots before sharing them, and remove personal details that are not needed to explain the issue.

### 🧭 Troubleshooting without guesswork

Check the exact URL, account, and environment first. Confirm that the latest change is deployed, then inspect the full error message and identify the component that produced it. Test one change at a time. If the issue remains, report the steps to reproduce it and include only redacted diagnostic details.

### 📝 Documentation care

Keep this guide aligned with the current implementation. Use accessible headings, descriptive links, plain language, and complete examples. Clearly label optional settings and known limitations, and remove outdated steps when a workflow changes.

**Thanks for helping keep ConfigKit useful, friendly, and trustworthy.** 💛
