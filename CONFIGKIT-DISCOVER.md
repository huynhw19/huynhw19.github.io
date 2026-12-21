# ConfigKit Discover

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This guide is a companion to the current project. Check the live website and repository when details may have changed between releases.


ConfigKit Discover is the public directory for 3D spaces shared by ConfigKit creators.

## Page

- URL: https://huynhw19.github.io/discover.html
- Source: `discover.html`
- Linked from the homepage and Matterport Studio.

## Existing gallery features

- Public-only project listing backed by Supabase RLS.
- Search names, descriptions, categories and tags.
- Category filtering and featured, recently updated, and A–Z sorting.
- Supported Matterport Showcase model IDs and URLs open in the embedded viewer.
- Discover page URLs have an external-open fallback because Matterport may block framing.
- Live refresh when public Matterport project records change.

## 20 community features

1. Opt-in public creator profiles using ConfigKit community profiles.
2. Creator avatar uploads.
3. Creator bios and website links.
4. Follow and unfollow creators.
5. Like and unlike public spaces.
6. Save spaces using the existing private favourites system.
7. A personal saved-spaces list.
8. Create custom collections.
9. Choose public or private collection visibility.
10. Add a description to each collection.
11. Upload collection cover images.
12. Add public spaces to a collection.
13. Remove spaces from a collection.
14. Reorder spaces within a collection.
15. Upload custom thumbnails for owned projects.
16. Personal recently viewed history.
17. Per-user view counts for each viewed space.
18. Copy/share direct links to a specific space.
19. Submit private reports on public listings.
20. Supabase Realtime refresh for gallery projects and collections.

## Supabase implementation

Migrations:
- `supabase/migrations/20261201091535_matterport_discover_community_features.sql`
- `supabase/migrations/20261201091750_matterport_discover_report_moderation.sql`
- `supabase/migrations/20261201091852_matterport_discover_privilege_hardening.sql`

New tables (all with RLS enabled):
- `matterport_discover_follows`
- `matterport_discover_likes`
- `matterport_discover_collections`
- `matterport_discover_collection_items`
- `matterport_discover_history`
- `matterport_discover_reports`

The migration adds `thumbnail_path` to `matterport_projects`, creates the public `matterport-discover-media` Storage bucket with authenticated owner-folder upload policies, grants only the required Data API privileges (including a follow-up privilege-hardening migration), and adds collections to the existing Realtime publication.

Creator profiles reuse `community_profiles`; saved spaces reuse `matterport_project_favourites`. No new Supabase project or paid service is required.

## Privacy and access controls

- Public gallery reads use a separate non-persistent anonymous Supabase client so guest browsing continues to work even when a signed-in session needs additional verification.
- Private project rows remain protected by the existing Matterport project RLS policies.
- Follows, likes, bookmarks, and viewing history are account-scoped.
- Private collections are visible only to their owner; public collections show only currently public projects.
- Reports are visible only to their reporter and the ConfigKit site administrator; only the site administrator can change moderation status.
- Uploads are limited to JPG, PNG, and WebP images up to 3 MB, stored under the signed-in user's folder.
- Authenticated writes retain the existing verified-session and OAuth-client restrictions.

## Limitations

- The directory is built from ConfigKit-published projects, not a scraped or mirrored Matterport Discover catalogue.
- Matterport controls model access and whether an individual Showcase can be embedded.
- Public profile visibility is opt-in; profile email addresses are not displayed.
- No authenticated end-to-end browser test has been completed yet.


---

## 🌟 Make this guide work for you

You can read this document from beginning to end or jump straight to the section that matches your task. Start with the purpose and prerequisites, then make changes gradually. If a step refers to a feature or service that is not available in your current environment, treat that as a configuration or availability dependency—not as proof that the feature is broken.

### A reliable project workflow

1. **Explore before editing.** Look for an existing page, component, policy, or workflow before creating another one.
2. **Keep the scope clear.** Write down the intended result and avoid unrelated changes.
3. **Respect permissions.** Confirm that each action is authorized and that account-owned data remains protected by server-side checks.
4. **Test carefully.** Validate syntax, inspect relevant errors, and exercise the main workflow without using real secrets or unnecessary personal data.
5. **Communicate honestly.** Separate completed work from pending deployment, incomplete testing, and future ideas.

### 🔐 Responsible development

Never publish passwords, private keys, service-role keys, OAuth client secrets, access tokens, or recovery codes. Keep permissions minimal, review data handling before adding analytics, and redact sensitive details from logs and screenshots. Do not assume that a hidden button or client-side check provides security; enforce permissions at the trusted service or database layer.

### 🧭 Troubleshooting checklist

If a workflow fails, confirm the page URL and account, check whether the latest code is deployed, review the exact error, and identify whether the issue belongs to the browser, the website, or a connected service. Reproduce the problem with safe test data. Avoid repeated submissions when the first attempt may already have changed a record.

### 📝 Documentation quality

Keep examples current and complete. Explain acronyms the first time they appear, use descriptive link text, and include limitations beside the relevant feature. When you discover an outdated step, update it rather than adding a second conflicting instruction.

**Thank you for helping make ConfigKit welcoming, maintainable, and dependable.** 💛
