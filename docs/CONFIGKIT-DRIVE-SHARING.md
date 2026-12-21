# ConfigKit Drive — Public sharing, comments and slideshow

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this guide with the latest project source. Feature availability and permissions may vary by account and deployment.


## Share-link permissions

- Owners can create or refresh a public view link for documents, notes, presentations and spreadsheets.
- Anyone with the link can view the document's latest saved content.
- Public-link viewers cannot edit the original.
- Signed-in ConfigKit accounts can comment when the owner leaves comments enabled.
- Owners can revoke the link. Refreshing a link rotates the secret and invalidates the previous URL.
- The URL contains a random 256-bit token. Only its SHA-256 hash is stored in the private database schema.
- The viewer page is marked `noindex,nofollow`; this is not a substitute for keeping the link private.
- Do not share sensitive content through a public link. Anyone who receives the URL can forward it.

## Guest viewer — 20 features

1. View without signing in.
2. Responsive layout for desktop, tablet and mobile.
3. Read-only document and notes view.
4. Read-only spreadsheet grid.
5. Read-only slide preview.
6. Text search.
7. Previous search match.
8. Next search match.
9. Zoom in.
10. Zoom out and reset zoom.
11. Wide and narrow reading width.
12. Light and dark appearance.
13. Focus mode.
14. Fullscreen reading.
15. Print view.
16. Copy file text.
17. Download text or spreadsheet CSV.
18. Heading outline and section navigation.
19. Jump to top and bottom.
20. Word count, character count, reading-time estimate and keyboard help.

## Signed-in account comments — 20 features

1. Comment posting requires a signed-in ConfigKit account.
2. Guests remain read-only.
3. Threaded replies.
4. Attach selected text to a comment.
5. Display author label.
6. Absolute timestamps.
7. Relative timestamps.
8. Edit your own comment for 30 minutes after posting.
9. Delete your own comment.
10. Document owner can remove comments on their share.
11. Owner can resolve a thread.
12. Owner can reopen a thread.
13. Filter open threads.
14. Filter resolved threads.
15. Sort oldest first.
16. Sort newest first.
17. Search comment text and selected-text anchors.
18. Comment and thread counts.
19. Copy a direct comment link and export comments.
20. Character counter and Ctrl/Cmd+Enter submit shortcut.

Comment text is limited to 2,000 characters and a user is rate-limited to 12 comments per five minutes. Replies attach to top-level threads.

## Slideshow — 30 features

1. Start slideshow.
2. Exit slideshow.
3. Previous slide.
4. Next slide.
5. Jump to first slide.
6. Jump to last slide.
7. Jump to a numbered slide.
8. Current slide and total count.
9. Progress indicator.
10. Automatic playback.
11. Pause automatic playback.
12. Playback speed selection.
13. Loop playback.
14. Slide overview.
15. Search slide titles and body text.
16. Transition effects.
17. Theme cycling.
18. Zoom in.
19. Fit to screen.
20. Show or hide progress.
21. Show or hide slide numbers.
22. Display local clock.
23. Display elapsed presentation time.
24. Toggle speaker notes.
25. Print slides.
26. Keyboard help.
27. Fullscreen presentation.
28. Arrow-key navigation.
29. Home and End keyboard navigation.
30. Mobile swipe navigation.

## Database security

The share and comment tables live in the non-exposed `private` schema with RLS enabled and no direct client grants. Narrow RPC functions expose only the selected document fields and comment fields. Public access is limited to the random-token viewer RPC. Comment writes require an authenticated, verified ConfigKit session; edit/delete permissions are checked in the database. The owner-only create/revoke RPCs verify the document owner.

Database migrations applied to Supabase:
- `configkit_drive_public_share_links_and_comments`
- `configkit_drive_share_viewer_owner_flag`
- `configkit_drive_share_comment_author_flags`
- `configkit_drive_share_comments_top_level_threads`

## Files

- `drive-studio.html`: owner share controls.
- `drive-share.html`: read-only public viewer, account comments and slideshow.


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
