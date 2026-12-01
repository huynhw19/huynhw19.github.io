# ConfigKit Matterport Studio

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
