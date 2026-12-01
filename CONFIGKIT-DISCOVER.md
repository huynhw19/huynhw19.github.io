# ConfigKit Discover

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
