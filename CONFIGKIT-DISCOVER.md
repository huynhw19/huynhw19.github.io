# ConfigKit Discover

ConfigKit Discover is the public directory for 3D spaces shared by ConfigKit creators.

## Page

- URL: https://huynhw19.github.io/discover.html
- Source: `discover.html`
- Linked from the homepage and Matterport Studio.

## How it works

- The page queries `matterport_projects` through the Supabase browser client.
- It explicitly filters to `visibility = 'public'` and selects only gallery fields.
- Existing Supabase row-level security remains authoritative; this page does not expose private projects or personal notes.
- Visitors can search names, descriptions, categories and tags; filter by category; sort featured or recently updated; and open a project preview.
- Supported Matterport Showcase model IDs and URLs are embedded using the standard Showcase viewer URL.
- Saved Matterport Discover page URLs are offered as external links because Matterport may block framing.
- Creators publish by adding a project in Matterport Studio and setting visibility to Public.

## Limitations

- The directory currently uses ConfigKit-published projects, not a scraped or mirrored Matterport Discover catalogue.
- No thumbnail/image column exists in the current project schema, so cards use category-based artwork.
- Matterport still controls model permissions and whether a particular Showcase can be embedded.
- No Supabase schema change was required.
