# Import / Export — RoomIndex v0.1.1

## JSON

### Export

- Button: **Export JSON**
- Produces a versioned snapshot (`schemaVersion`, `exportedAt`, `totalLocations`, `locations`).
- Filename pattern: `roomindex-registry-YYYY-MM-DDTHH-MM-SS.json`

### Import

- Button: **Import JSON** → file picker (`.json`)
- Validates structure and every record.
- Rejects invalid JSON, missing `locations`, duplicate location IDs, unknown location IDs, and schema-invalid records.
- On success, merges into the live registry and persists to IndexedDB.

## CSV

- Button: **Export CSV**
- Excel-compatible, UTF-8, comma-separated.
- Columns: `locationId, target, status, description, notes, createdAt, updatedAt`
- One row per location (all 1,176).

## XLSX (real Excel workbook)

- Button: **Export XLSX**
- Uses the **locally bundled** SheetJS library (`lib/xlsx.full.min.js`), with CDN fallback.
- Worksheets: **Master Index**, **Room Layout**, **Target Registry**, **Export Metadata**.
- Frozen headers and auto-filters on applicable sheets.

## Reset

**Reset Local Data** clears IndexedDB and re-initializes every location to `AVAILABLE`.
