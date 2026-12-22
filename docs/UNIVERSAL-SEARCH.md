# Universal Search — implementation and maintenance

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Check the latest source and deployed website for current behaviour, availability, and account requirements.


## Purpose

Universal Search provides one discovery surface for ConfigKit tools, guides, platform destinations and indexed application content. Project version 1.0.2 adds/refreshes the Drive Studio destination in the curated page catalogue; database-backed results remain governed by the deployed RPC and table RLS.

Live page: https://huynhw19.github.io/universal-search.html

## Search experience

The page has two result sources:

1. **Curated page catalogue** — a static list in `universal-search.html`. It is available to signed-out visitors and covers builders, workspaces, help pages, developer tools and platform destinations.
2. **Indexed database content** — returned for signed-in users by the Supabase RPC `public.configkit_universal_search(p_query text, p_category text, p_limit integer)`.

The browser catalogue is not a replacement for database search. It helps people find ConfigKit destinations even when those pages do not have database records.

## Filters

| Filter | Curated destinations | Indexed record categories |
|---|---|---|
| All | Every catalogue entry | Every permitted category |
| Tools & guides | Builders and tools | Apps and indexed tool records |
| Community | Community destinations | Community tools, discussions, profiles, groups, events, games, books and listings |
| People | — | Community profiles |
| Videos | Video Studio | Videos |
| Files | Drive and document destinations | Drive files, saved profiles and indexed group/library resources |
| My notes | Notes & Ideas | The signed-in user's notes |
| Education | Family, student and education pages | Education books, documents and slideshows |
| Documentation | User guides, Wiki and help | — |
| Platform & developer | OAuth, admin, announcements, integrations and roadmap | Public roadmap items and published announcements |

Database categories are mapped to user-facing filters in the `filterForDb` function. Keep the category label map (`typeName`) and filter map in sync with the SQL function.

## Curated community glossary

The curated page catalogue includes **ConfigKit Secret Language**, a playful glossary published in the Official Help Centre at `wiki.html#secret-language`. Keep its title, route and searchable spellings aligned in `universal-search.html` and `configkit-search.html`. This glossary is informational only; it is not encryption and must not be described as a security control.

## Query behaviour

- Queries are trimmed and limited to 120 characters in the browser.
- Database search starts at two or more characters and is only requested for a signed-in user.
- PostgreSQL uses `websearch_to_tsquery('simple', ...)` and `ts_rank_cd` to rank indexed records.
- The browser catalogue supports quoted phrases, `OR` alternatives and `-word` exclusions.
- Search results are capped by the RPC (maximum 50) and ordered by relevance, then update time.
- The URL query parameter `q` preserves a shareable search phrase.
- Press `/` or `Ctrl K` / `⌘ K` to focus the search box; Escape clears it.

## Indexed content

The current RPC searches these kinds of records:

- Apps and community tools
- Community profiles, discussions and shared mobileconfig posts
- Videos, groups, events and community games
- Education books, documents and slideshows
- Drive files, saved profiles, group resources and group comments
- Published community books and community store listings
- Library profiles and personal notes
- Public roadmap items
- Published platform announcements

The database RPC's source definition is in the Supabase project. When adding a category, update its SQL result branch, the browser's `typeName` and `filterForDb` maps, the relevant filter UI if needed, and this document.

## Privacy and authorization

- Signed-out visitors can use the curated page catalogue. They are not sent account-content search requests.
- Signed-in search calls the RPC using the current Supabase session.
- The RPC is a SQL-language function using invoker privileges (the default); it is not a service-role search endpoint.
- Underlying table RLS policies determine which private rows are visible to the caller.
- Drive search excludes deleted file records in the query and remains subject to Drive RLS.
- Community books are restricted to published records in the search query.
- Roadmap results are restricted to public items; announcements are restricted to published records.
- Do not add a privileged bypass or expose private fields in search result descriptions.
- Search results should contain only the fields needed for discovery: identifier, category, title, short description, destination, update time and relevance.

If an underlying table's RLS policy is missing or too broad, fix that policy rather than weakening the search function's access model.

## Maintenance checklist

When a new ConfigKit page or feature ships:

1. Add or update its curated catalogue entry in `universal-search.html`.
2. Choose the correct filter and include useful search keywords.
3. If its records should be searchable, add a bounded SQL branch to `configkit_universal_search`. A page-only destination such as Drive Studio can be added to the curated catalogue without inventing a database record.
4. Ensure the source table has appropriate full-text search data and correct RLS policies.
5. Add its category to `typeName` and `filterForDb`.
6. Update the README, platform guide or feature documentation when the change affects user workflows.
7. Check that the destination page exists and that its route is safe for the result renderer.
8. Run JavaScript syntax checks and automated browser checks. Verify signed-out search without credentials; test private data access with controlled test accounts when available.

## Known boundaries

- This is a discovery search, not a global search across every private object or every file's full contents.
- Static catalogue entries are maintained in source code and must be updated when page names or routes change.
- Some indexed resources are scoped to the signed-in user or to public visibility; missing results may therefore be correct.
- Search result availability depends on the database indexes, RPC definition, grants and RLS policies being deployed together.

## Search behaviour and privacy

Universal Search is a discovery page, not a way around ConfigKit permissions.

- Guests can search the public tool and guide directory.
- Signed-in users may also receive database-backed results for community content, videos, files or other records supported by the search index.
- Database results are subject to the current account's access policies. Do not weaken row-level security to make a result appear.
- If the database search is unavailable, users should still be able to browse the local directory; the interface should explain that limitation.
- Search text is trimmed and length-limited by the page. Avoid entering passwords, recovery codes, API keys or other secrets.
- A result count is not a guarantee that every matching item is indexed.

Related destinations: [Help Centre](https://huynhw19.github.io/wiki.html), [Community Wiki](https://huynhw19.github.io/community-wiki.html), [Roadmap](https://huynhw19.github.io/roadmap.html), [Downloads](https://huynhw19.github.io/downloads.html).


## VIP catalogue additions — December 16, 2026

The curated directory now includes Offline Studio and its ten studio destinations: Offline Super Dashboard, Creative Studio Pro, Video Studio, Spreadsheet Pro, Learning Games World, Developer Studio, Documents Pro, Backup & Recovery Centre, Project Manager Pro and Ultimate Customisation. It also indexes Cookie Choices, the Privacy Policy, Terms of Service and Upgrade Roadmap.

Keep descriptions honest about tool depth. Some Offline Studio entries are local planning/text workspaces; selected tools provide drawing, colour selection, number analysis, safe HTML preview or encrypted export. Do not describe all entries as full desktop-grade editors. The learning catalogue consists of generated challenge variations, not hundreds of thousands of separately authored game apps.

Privacy: public page-directory searches run locally in the browser. Signed-in database searches use the configured configkit_universal_search RPC and must remain subject to the current user's RLS permissions. Do not store search phrases in analytics or add sensitive query content to logs. External web search is a separate ConfigKit Search experience.


## Integrations and search refresh — December 20, 2026

The curated catalogue includes the Integrations Directory and ConfigKit Search. Keep the two search surfaces distinct:

- **Universal Search** discovers ConfigKit pages and permitted in-app records. The public curated catalogue is available to guests; indexed database results are returned only through the configured Supabase RPC and current access policies.
- **ConfigKit Search** is a separate external search experience for web pages, images and news through the server-side Tavily Edge Function. Provider credits, quotas and availability depend on the configured Tavily account. Never describe this as a free unlimited search service.
- **Integrations Directory** is a discovery page. Clearly distinguish configured integrations from setup-required connectors and plain links to external services. A service link must not be represented as an OAuth/API connection.
- External email delivery is retired from the public integrations directory. Internal ConfigKit Mail is a separate feature and must not be conflated with outbound email delivery.

Privacy and maintenance:
- Do not add private search phrases, student data, credentials or personal information to analytics or logs.
- Do not add a database search branch just to make a static page discoverable; a curated catalogue entry is sufficient for page discovery.
- Update the catalogue, this guide and the user-facing README/Help Centre when a destination, provider boundary or search capability changes.


## Catalogue maintenance — 20 December 2026

Keep the searchable ConfigKit directory aligned with the homepage and dashboard. Current destinations to include and maintain are Accessibility Center, Template Safety Scanner, Compatibility Lab, Dream Home, Network Center, Download Manager and Release Center, alongside existing studios, account tools, learning resources and documentation.

Universal Search is an internal discovery surface. It should not imply that it performs open-web, image or news searches; those belong to [ConfigKit Search](https://huynhw19.github.io/configkit-search.html). Guests can discover public tools and guides. Private or account-scoped results must continue to use the authenticated Supabase RPC and existing RLS permissions. Avoid collecting raw search terms in analytics or logs.

---

## 🌟 A friendly way to use this guide

Start with the overview and choose the section that matches your task. Read prerequisites before making changes, and check the current implementation when examples may have become outdated. If a feature depends on a role, account, device, or connected service, confirm that requirement first.

### Recommended workflow

1. Identify the goal and the relevant page or feature.
2. Check the current project for an existing implementation.
3. Keep changes focused and preserve existing safety and privacy controls.
4. Test with safe sample data on the relevant device or browser.
5. Record the result, including limitations and anything still awaiting verification.

### 🔐 Safety and privacy

Never put passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes in public source files. Use trusted authorization checks for account data. Avoid unnecessary personal information and redact private details from logs, screenshots, and issue reports. Review user-provided files and external content before using them.

### 🧭 Troubleshooting

Confirm the correct URL, account, device, and deployment. Read the complete error message and determine whether it comes from the browser, application, database, or external provider. Reproduce it with safe sample data and avoid repeating actions that may already have succeeded.

### 📝 Documentation quality

Keep the steps, links, examples, and known limitations aligned with the current feature. Use accessible headings, descriptive links, and plain language. Clearly label plans and assumptions so readers can distinguish them from verified behaviour.

**Thanks for helping make ConfigKit easier for everyone to explore.** 💛



## God Mode alignment — 22 December 2026

Keep the discovery surfaces clearly separated:

- **Universal Search** finds ConfigKit destinations and supported in-platform records. Guests receive curated public destinations; account-scoped results require a valid session and remain constrained by the Supabase RPC and source-table RLS.
- **ConfigKit Search** is a separate provider-backed external search page for web pages, images and news. Provider quotas, configuration and availability apply; it is not an unlimited search engine.
- **Official Wiki** is the user-facing help destination; repository guides remain the maintained technical reference.

Do not send private notes, file names, student information, credentials or raw search phrases to analytics. Search results must expose only the minimum fields needed to navigate. Preserve URL query handling, keyboard accessibility, empty/error states and guest fallback when changing the UI. Test signed-out catalogue search separately from authenticated record search, and verify that a private record cannot be discovered by another account.

When updating the catalogue, verify the destination route, filter, result label and permissions. A static catalogue entry does not need a database row. Never weaken RLS or use service-role credentials in browser code to make search appear more complete.
