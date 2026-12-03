# SheetJS local bundle

Production deploys **vendor** `xlsx.full.min.js` during the GitHub Actions Pages build:

```bash
curl -fsSL "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js" -o lib/xlsx.full.min.js
```

So the live site at https://thebabeldragon.github.io/RoomIndex/ always serves the local script first.

## Local development

Same command as above, or rely on the CDN fallback in `index.html`.

## Tests

```bash
# with local file
node test/xlsx-export.test.js

# or without (npm fallback)
npm install --no-save xlsx@0.18.5
node test/xlsx-export.test.js
```
