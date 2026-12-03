# SheetJS local bundle

CI vendors a **pinned** browser build into this directory before Pages deploy and tests:

- Version: **0.20.3**
- URL: `https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js`
- SHA-256: `cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41`

```bash
curl -fsSL "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js" -o lib/xlsx.full.min.js
echo "cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41  lib/xlsx.full.min.js" | sha256sum -c -
```

The app prefers `lib/xlsx.full.min.js` when present.
