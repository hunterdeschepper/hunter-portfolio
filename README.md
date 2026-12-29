# Hunter Deschepper — Portfolio Studio

Independent migration snapshot of the latest portfolio (published Site version 16). The static site is entirely in `dist/`, including HTML, CSS, JavaScript, structured JSON content and local media. No build or package install is needed. This snapshot deliberately excludes platform-specific hosting metadata, Git history and credentials.

## Local preview
Run `python3 -m http.server 8000 --directory dist` from this folder, then open http://localhost:8000/. Do not open index.html directly as the site fetches its JSON content over HTTP.

## GitHub and Cloudflare Pages
Commit the files in this folder to the owner's private GitHub repository. Connect the repository to Cloudflare Pages using Git integration. Select main as the production branch, choose no framework preset, leave build command empty, and set build output directory to `dist`. Keep this development deployment separate from the existing Google Sites domain until QA and CMS setup are complete.

## Editing and future CMS
Project records, gallery media, tool registry, filter-specific ordering and featured project IDs live in `dist/content.json`. HTML page copy is in `dist/index.html`; styling and interactions are in `dist/style.css` and `dist/app.js`. Pages CMS has not yet been configured. Plan configuration around the existing data, validating field structure and preserving stable project/tool IDs, multiple category tags, featured selections, independent filter order and media comparisons. Advanced video frame generation and custom editorial controls remain future work.

## Before domain cutover
- Audit external links and media playback, including mobile, reduced-motion support and keyboard navigation.
- Replace the footer's old portfolio link (currently www.hunter-deschepper.media) with the original Google Sites published URL before changing DNS, otherwise it will point back at this site.
- Verify public media rights and any private/client assets before publishing outside the private preview.
- Store originals separately as needed; this snapshot preserves the assets currently used by the site, not necessarily full-resolution source masters.
- Back up DNS records and confirm custom domain SSL before retirement of the old site.
