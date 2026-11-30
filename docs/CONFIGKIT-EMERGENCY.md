# ConfigKit Emergency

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
