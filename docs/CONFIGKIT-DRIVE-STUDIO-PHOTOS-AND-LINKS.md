# ConfigKit Drive Studio — Photos and slide links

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
