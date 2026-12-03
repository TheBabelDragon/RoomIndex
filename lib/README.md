# SheetJS local bundle

Place `xlsx.full.min.js` here for offline / production bundling.

Download:
https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js

The app loads `lib/xlsx.full.min.js` first, then falls back to the CDN.
CI installs `xlsx` via npm for Node regression tests when the local file is absent.
