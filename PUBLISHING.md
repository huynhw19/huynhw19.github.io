# ConfigKit website publishing

## Automatic GitHub Pages deployment

The repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`.
After GitHub Pages is configured to use **GitHub Actions** as its build/deployment source, every push to `main` and manual workflow dispatch publishes the repository root.

To enable it:
1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open **Actions** and confirm the **Deploy ConfigKit to GitHub Pages** workflow completes.

The workflow deploys the repository's root folder. Do not put secrets or private source files in this public repository.

## Publishing a site made in Coding Studio

The Studio's **Publish website** button exports a ready-to-deploy `index.html`. Review it, then replace/add the website files in the repository root and commit them to `main`. The workflow automatically deploys the new version. The editor currently does not write user project files directly to GitHub; that would require an authenticated publishing integration.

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
