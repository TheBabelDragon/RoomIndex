# Deployment — RoomIndex v0.1

## GitHub Pages

**Live URL:** https://thebabeldragon.github.io/RoomIndex/

### Workflow

File: `.github/workflows/pages.yml`

- **Triggers:** push to `main`, and `workflow_dispatch` (manual).
- **Permissions:** `contents: read`, `pages: write`, `id-token: write`.
- **Jobs:**
  1. **build** — checkout, configure Pages, run Node validation of the index engine, upload the entire repository root as a Pages artifact.
  2. **deploy** — `actions/deploy-pages@v4`.

No secrets are required.

### Enabling Pages (one-time)

1. Repository → **Settings** → **Pages**.
2. Under “Build and deployment”, set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually).

### Verification after deploy

1. Open https://thebabeldragon.github.io/RoomIndex/
2. Confirm the self-test line under the seat grid shows a green check and “1176 unique locations”.
3. Click seats, mark a location, reload the page — data should persist (IndexedDB).
4. Export XLSX and confirm four worksheets.

## Local development

```bash
npx serve .
# or
python -m http.server 8080
```

No build step is required.
