# ConfigKit website publishing

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference supports the project’s ongoing work. Always verify current implementation and deployment status before relying on time-sensitive details.


## Automatic GitHub Pages deployment

The repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`.
After GitHub Pages is configured to use **GitHub Actions** as its build/deployment source, every push to `main` and manual workflow dispatch publishes the repository root.

To enable it:
1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open **Actions** and confirm the **Deploy ConfigKit to GitHub Pages** workflow completes.

The workflow deploys the repository's root folder. Do not put secrets or private source files in this public repository.

## Publishing a site made in Coding Studio

The **Publish to GitHub Pages** button uses ConfigKit's existing, owner-authenticated GitHub App integration to publish a site into the same repository, without replacing the ConfigKit homepage.

1. Sign in with the ConfigKit owner account.
2. In Coding Studio → Website Studio, give the project a name and make sure it contains `index.html`.
3. Choose **Publish to GitHub Pages** and confirm the public-publishing warning.
4. ConfigKit commits the website into `published-sites/<site-name>/` on `main`.
5. The live address is `https://huynhw19.github.io/published-sites/<site-name>/`.
6. The existing `Deploy ConfigKit to GitHub Pages` workflow deploys the repository update. Check Actions for the completed run if the address is not available immediately.

The publisher accepts up to 20 HTML, CSS and TXT files, with a 250 KB per-file and 1 MB total limit. It requires an `index.html` homepage. Re-publishing the same site name updates only a folder previously created by ConfigKit's publisher; it will not overwrite an unrelated folder.

### Shared-origin safety

Published pages share the `huynhw19.github.io` origin with ConfigKit. To protect ConfigKit accounts and visitors, the server sanitizes HTML, applies a restrictive Content Security Policy, blocks scripts, JavaScript files, forms, iframes and active embedded content, and rejects CSS that loads external resources. This means published websites are static; interactive JavaScript features are not executed. External HTTPS images and ordinary links can still be used.

GitHub Pages content is public. Never publish names, email addresses, student details, account data, private files, secrets, or other personal information. The publishing action is owner-only; other users can still export their project files for a separate hosting destination.

## Custom domains

1. Enter your domain in Website settings and download the `CNAME` file.
2. Add that file to the repository root with the exact domain as its only line.
3. In **Settings → Pages → Custom domain**, enter the same hostname and save.
4. Configure DNS at your registrar. For an apex domain, use GitHub Pages' published A/AAAA records; for a subdomain such as `www`, use a CNAME to `huynhw19.github.io`. Follow the current GitHub Pages DNS instructions and allow time for DNS and HTTPS provisioning.
5. Enable **Enforce HTTPS** when GitHub makes it available.

Do not point the CNAME to the repository URL or include a URL scheme or path; use only the hostname.

## SEO and analytics

Website settings can add title, description, keywords, canonical URL, Open Graph share image, and optional Google Analytics 4 measurement ID to the exported page. Only add an analytics ID when you have configured the required privacy notice/consent for your visitors and comply with applicable laws. Keywords are a metadata hint, not a ranking guarantee.

## Visual builder

The visual builder supports headings, paragraphs, buttons, images and sections. Drag or click a component to add it, edit the canvas text, then choose **Use canvas as index.html**. Review the generated markup before publishing.


---

## 🌟 Working with this guide

Use the sections as a practical reference, not as a substitute for checking the current project state. Confirm prerequisites before acting, especially when a workflow involves account permissions, publishing, security controls, or an external service. If the live interface differs from the document, pause and verify the current implementation before continuing.

### A careful and dependable workflow

1. **Review the context.** Identify the relevant repository, page, service, and environment.
2. **Confirm authority.** Make sure the action is permitted and uses the correct account and role.
3. **Plan the smallest useful change.** Avoid unrelated edits and preserve existing safeguards.
4. **Validate.** Check the code or configuration, test the relevant path, and review the outcome.
5. **Record accurately.** State what was changed, what was tested, and what remains pending.

### 🔐 Protect people and project assets

Never publish passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Use least-privilege access, trusted authorization checks, and appropriate private reporting routes for sensitive issues. Redact personal information from screenshots, logs, and issue reports. Treat unexpected files, links, and messages as untrusted input.

### 🧭 When something goes wrong

Check the exact environment and deployment first. Capture the complete error message, identify the component involved, and reproduce the issue with safe test data. Avoid repeated operations if the first attempt may already have changed state. Share only the minimum redacted information needed to explain the problem.

### 📝 Maintain a trustworthy reference

Keep instructions aligned with the implementation. Use accessible headings, clear language, descriptive links, and current examples. Label limitations and pending verification honestly; never imply that a security control or release is complete without evidence.

**Thank you for helping ConfigKit stay clear, secure, and welcoming.** 💛
