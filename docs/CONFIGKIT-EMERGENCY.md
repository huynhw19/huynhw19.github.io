# ConfigKit Emergency

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this guide with the latest project source. Feature availability and permissions may vary by account and deployment.


ConfigKit Emergency is a personal safety centre connected to the shared ConfigKit account.

- UI: https://huynhw19.github.io/emergency.html
- Navigation: Dashboard and Authentication Hub.
- Database tables:
  - `configkit_emergency_profiles`: optional local emergency number and short emergency notes.
  - `configkit_emergency_contacts`: up to eight trusted contacts with optional phone/email.
  - `configkit_emergency_plans`: optional safe place, trusted person, code phrase and practical steps.
  - `configkit_emergency_checkins`: user-created check-ins with optional due time and status.
- Every table has Row Level Security enabled. Authenticated users can access only rows whose `user_id` equals their own `auth.uid()`. Anonymous access is not granted.
- The browser uses the existing shared `CONFIGKIT_AUTH.createClient()` and Supabase Auth session. No separate account or identity system is created.
- Phone, SMS and email links are only opened after the user chooses a contact action. ConfigKit does not automatically call or message contacts.
- The Share Message action uses the device's native share sheet where available, otherwise the user can copy the message. No recipient is selected or contacted by the server.
- Check-ins can be started, marked safe, changed to need-help, or cancelled. A database unique index allows only one active check-in per account. A due reminder is displayed in the page while it remains open.
- No automatic escalation, background monitoring, push notification, email/SMS dispatch, location collection, location tracking or emergency-services dispatch is implemented.
- The emergency phone number is user-entered and optional. ConfigKit does not assume a country or emergency number. Users should contact their local emergency service directly in an immediate emergency.
- The feature is not a substitute for emergency services, crisis support, a monitored safety service, or professional help.
- Information is private to the signed-in account under RLS. Users should add only information they need and avoid passwords, account recovery codes, identity numbers and unnecessary sensitive health information.
- The page does not share any stored data unless the user explicitly uses a device share/call/text/email action.

## Operational limitations

- Check-in reminders run only in the open page. Closing the browser or losing connectivity means the reminder may not appear at the due time.
- A check-in marked “I need help” is saved to the user's private history and prepares a message for the user to share. It does not alert a contact automatically.
- Contact details and safety-plan content have not been subjected to a live browser end-to-end test. Validate CRUD, device share-sheet behavior and phone/SMS/email links on supported devices before relying on them.


## Organization response platform

- UI: https://huynhw19.github.io/emergency-response.html
- Supported workspace categories: schools/education, community/volunteer groups, professional emergency-response organizations, and public-service/future partners.
- Database tables:
  - `configkit_response_organizations`: organization workspaces and their creator.
  - `configkit_response_members`: workspace membership and role field.
  - `configkit_response_incidents`: internal safety records and their status.
- Row Level Security is enabled on all three tables. Organization rows are limited to their creator or members; membership rows are visible only to the matching user; incident rows require membership in the matching organization. Anonymous access is not granted.
- The first release supports workspace creation by a signed-in account and the creator's owner membership. Staff invitations, membership administration, and multi-user role assignment are not yet enabled.
- Internal records are for exercises and non-urgent internal follow-up only. The page does not provide real-time emergency intake, automatic notifications, dispatch, monitoring, responder verification, or partner-system integration.
- This is an early development platform, not an official or monitored emergency-response service. Do not use it to request urgent help or store sensitive personal details.
- Security verification confirmed RLS enabled and policies present: organizations (4), members (2), incidents (4). The project-wide Supabase security advisor still reports pre-existing findings in unrelated tables/functions; this feature does not resolve those broader findings.


### Organization access-policy correction — 30 November 2026

- During a follow-up security review, incorrect column comparisons were found in the organization-read and incident-membership policies.
- Those policy predicates have been corrected to compare each membership row's `organization_id` with the actual organization or incident row ID, and to match the signed-in user's `auth.uid()`.
- The corrected policies were re-read from `pg_policies` after the update. RLS remains enabled on all three organization tables.
- Anonymous table privileges were checked and are not granted. Authenticated table privileges exist, with row access still governed by RLS.
- This is a policy-definition verification, not a full multi-account browser test. Before real organizational use, test with separate accounts and representative roles.


## Organization response platform — expanded build (30 November 2026)

- Organization UI: https://huynhw19.github.io/emergency-response.html
- Organization types: school/education, community/volunteer, professional response organization, public-service/future partner.
- Database tables:
  - `configkit_response_organizations`: workspaces, organization type, verification status and integration status.
  - `configkit_response_members`: account membership and roles (`owner`, `admin`, `responder`, `viewer`).
  - `configkit_response_incidents`: internal records, severity, status and optional member assignment.
  - `configkit_response_invitations`: expiring, email-bound invitations.
  - `configkit_response_incident_events`: append-only activity events written by a database trigger.
- RLS is enabled on the five response tables. Organization data is scoped by membership. Invitation rows have no direct client table grants; invitation actions run through the authenticated `configkit-response-invitations` Edge Function. Incident-event rows are read-only to authenticated members; anonymous access is revoked.
- The incident write guard prevents changing an incident's organization or creator and checks that an assignee belongs to that organization.
- Incident create is restricted to owner/admin/responder. Incident updates are restricted to owner/admin/responder. Deletion is restricted to owner/admin. Viewers are read-only.
- Staff invitation links are created in the authenticated Edge Function, expire after seven days, and can only be accepted by a signed-in account whose email matches the invitation. Owners can invite admins; admins cannot grant admin roles. The owner role cannot be removed or changed through this interface.
- Invitations are not automatically emailed. The inviter must share the generated link through an appropriate trusted channel. The app does not expose an organization-wide user directory.
- Incident timeline events record creation, status changes, assignment changes and severity changes. The UI displays the timeline and current assignments.
- Verification defaults to `unverified`; integration defaults to `disabled`. No self-service action can mark an organization verified or activate an emergency-service integration.
- The activity timeline is an in-app record feed, not a push notification service. No email/SMS/push alerting, background monitoring, dispatch, call-centre operation or live responder location is implemented.
- The Edge Function is deployed as `configkit-response-invitations`, ACTIVE version 2, with JWT verification enabled.
- Database migrations applied: `configkit_emergency_response_platform_v2`, `configkit_emergency_response_write_guards`, and `configkit_emergency_response_event_privileges`.
- Static HTML/JavaScript syntax was checked after the page update. Database table/policy/grant definitions were re-read. A live multi-account browser test, invitation acceptance test, email delivery test and independent security review have not been performed.
- This platform is a development coordination tool only. It is not an emergency dispatch service or a verified professional response system. Do not submit real emergencies or sensitive personal/medical details. Immediate danger requires contacting the local emergency service directly.


### Expanded platform build — final audit additions

- Added `configkit_response_audit_events` for administrative audit entries (invitation created/accepted/revoked, member role changed, member removed). The Edge Function writes these records using its server-side service role; authenticated organization members can read them through RLS, while anonymous access and direct client writes are revoked.
- The incident event trigger now records each status, assignment and severity change independently, including multiple simultaneous changes.
- The UI displays a separate organization audit log alongside the incident activity timeline.
- Latest invitation Edge Function: `configkit-response-invitations`, ACTIVE version 3, JWT verification enabled.
- Additional migration: `configkit_emergency_response_audit_log`; latest event-trigger update: `configkit_emergency_response_full_change_audit`.


---

## 🌟 A practical path through this guide

Start with the section that matches your task and review prerequisites before changing settings or data. Confirm the current project state, especially when a workflow depends on account access, storage, or a connected service. Examples are references, so verify environment-specific values before using them.

### Recommended workflow

1. Confirm the correct page, account, and environment.
2. Check for an existing feature or documented solution before adding another.
3. Keep changes small and reviewable.
4. Use safe sample data and verify the main workflow and likely failure cases.
5. Record the result and clearly label anything not yet tested.

### 🔐 Privacy and security

Keep passwords, private keys, service-role keys, OAuth secrets, tokens, and recovery codes out of GitHub. Enforce ownership and permissions in trusted server/database logic. Minimise personal data and redact screenshots, logs, and public reports. Treat external content and uploaded files as untrusted until reviewed.

### 🧭 Troubleshooting

Check the exact URL and account, confirm deployment, and read the complete error. Identify whether the problem comes from the browser, application, database, storage, or external provider. Reproduce with safe test data and avoid duplicate submissions when an earlier attempt may have succeeded.

### 📝 Documentation maintenance

Keep instructions, examples, links, and limitations aligned with the current implementation. Use plain language, accessible headings, and descriptive link text. Be transparent about pending work and verification gaps.

**Thanks for helping keep ConfigKit helpful and trustworthy.** 💛
