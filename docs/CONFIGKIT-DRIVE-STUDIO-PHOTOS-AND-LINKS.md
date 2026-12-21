# ConfigKit Drive Studio — Photos and slide links

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this guide with the latest project source. Feature availability and permissions may vary by account and deployment.


## Photo uploads

Drive Studio supports photo uploads in:
- Documents and notes: add one or more photos in the Photos section below the writing area.
- Spreadsheets: add one or more photos in the Photos section below the sheet.
- Slides: upload a photo to an individual slide, with an editable description.

Accepted formats: JPEG, PNG and WebP. Files up to 12 MB are accepted as input. Images are resized to a maximum 1,400-pixel dimension, converted to WebP and compressed before being saved. The embedded image payload is limited to approximately 600 KB per photo.

Photos are stored in the document's JSON content rather than a public storage bucket. This means normal document permissions and public-share-link permissions also govern photo visibility. Photos are included when the document is opened through a valid share link. Removing a photo removes it from the document on the next save; older document versions can still contain earlier photos.

## Slide links

Each slide can contain multiple labeled links:
- Slide: jump to another slide in the presentation.
- Website: open an HTTP or HTTPS destination in a new tab.
- Email: open the device's email handler using a `mailto:` link.
- Phone: open the device's phone handler using a `tel:` link.

The visible label is separate from the destination, so the slide can display friendly text such as “Project website”, “Email the team” or “Call reception”. Link labels and destinations are saved with the slide and work in the editor preview, presentation mode and public share viewer.

## Data and safety

- Images are compressed in the browser before being added to the document.
- No new storage bucket, public file endpoint or database table is introduced.
- Website links must use HTTP or HTTPS; email and phone destinations are validated before being saved.
- Photos are embedded in the document JSON, so large collections of images increase document and version-history size. Keep photos relevant and reasonably sized.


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
