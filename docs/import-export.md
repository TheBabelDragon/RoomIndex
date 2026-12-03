# Import / Export (v0.2)

## Export

| Format | Entry | Notes |
|--------|-------|-------|
| JSON | Export JSON | Full registry snapshot, schema `1.0` |
| CSV | Export CSV | Master list: all 1,176 rows via `serializeCSV` |
| XLSX | Export XLSX | Four sheets via SheetJS |

CSV and XLSX always include every canonical location ID.

## Import (JSON only)

### Merge (default)

- Updates location IDs present in the file
- **Preserves** existing records not listed in the file
- Requires every imported ID to be a valid canonical location

### Replace (explicit)

- Requires the "Replace mode" checkbox and a confirmation dialog
- Rebuilds the registry from the file
- Any expected ID missing from the file becomes an empty `AVAILABLE` record

### Rejection (atomic)

Import is rejected (no mutation) if any of the following appear:

- Missing/invalid `locations` object
- Malformed location ID
- ID outside the 1,176 canonical set
- Invalid status
- Non-object record structure

## Backup recommendation

IndexedDB is browser-local. Export JSON regularly if data matters.
