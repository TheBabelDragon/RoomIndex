# RoomIndex v0.1.1

**Static spatial indexing dashboard** — 7 rooms × 8 lettered rows (A–H) × 21 numbered seats = **1,176 unique locations**.

**Live site:** https://thebabeldragon.github.io/RoomIndex/

## Features

- **Index Engine** — Deterministic generation of every location (`R01-A01` … `R07-H21`). No missing or duplicate IDs.
- **Interactive grid** — Click any seat. Room (1–7) and row (A–H) navigation.
- **Placement Registry** — Target identifier, description, notes, status (`AVAILABLE` | `MARKED` | `RESERVED` | `OCCUPIED`), timestamps.
- **Dashboard** — Counters, search by target, filter by status, visual distinction of statuses.
- **Persistence** — Browser IndexedDB (local only). Explicit warning that data is not multi-user.
- **Import / Export**
  - Versioned JSON (round-trip)
  - Excel-compatible CSV
  - Real `.xlsx` workbook (SheetJS, **locally bundled**) with four worksheets:
    - Master Index
    - Room Layout
    - Target Registry
    - Export Metadata
- **GitHub Pages** — Fully static. Deployed from `main` via `.github/workflows/pages.yml`.

## Capacity

| Dimension | Count |
|-----------|-------|
| Rooms     | 7     |
| Rows/room | 8 (A–H) |
| Seats/row | 21    |
| **Total** | **1,176** |
| Seats/room | 168 |
| Room×Row combos | 56 |

## Quick start (local)

```bash
npx serve .
# or
python -m http.server 8080
```

Open `http://localhost:8080` (or the port shown).

**Live site:** https://thebabeldragon.github.io/RoomIndex/

## Canonical index format

```
R{room:02}-{row}{seat:02}
```

Examples: `R01-A01`, `R03-A07`, `R07-H21`.

## Data model (registry record)

```json
{
  "locationId": "R03-A07",
  "target": "TARGET-001",
  "description": "Primary sensor node",
  "notes": "Calibrated 2026-01",
  "status": "MARKED",
  "createdAt": "2026-01-15T12:00:00.000Z",
  "updatedAt": "2026-01-15T14:30:00.000Z"
}
```

Schema version: `1.0`.

## Documentation

- [Architecture](docs/architecture.md)
- [Index & Registry Schema](docs/schema.md)
- [Deployment](docs/deployment.md)
- [Import / Export](docs/import-export.md)

## Development & tests

```bash
node -e "
  const eng = require('./js/index-engine.js');
  const r = eng.validateIndexEngine();
  console.log(r);
  if (!r.ok) process.exit(1);
"
```

## XLSX verification

Local SheetJS is bundled at `lib/xlsx.full.min.js`. Regression suite:

```bash
node test/xlsx-export.test.js
```

The suite builds a workbook, re-opens it, and asserts:
- four worksheets (Master Index, Room Layout, Target Registry, Export Metadata)
- 1,176 master records
- `R03-A07` target assignment survives export
- status counts and metadata
- JSON/CSV compatibility

CI runs this suite on every push and pull request.

## License

MIT — see repository for details.

---

**RoomIndex v0.1.1** · TheBabelDragon · https://thebabeldragon.github.io/RoomIndex/
