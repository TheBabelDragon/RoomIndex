# Index & Registry Schema — RoomIndex v0.1

## Canonical location ID

```
R{room:02}-{row}{seat:02}
```

| Component | Range | Format |
|-----------|-------|--------|
| room      | 1–7   | two-digit zero-padded (`01`…`07`) |
| row       | A–H   | single uppercase letter |
| seat      | 1–21  | two-digit zero-padded (`01`…`21`) |

**Examples**

- First location: `R01-A01`
- Test location: `R03-A07`
- Last location: `R07-H21`

## Registry record

Schema version: **1.0**

```typescript
interface PlacementRecord {
  locationId: string;   // immutable, matches key
  target: string;       // free-form target identifier
  description: string;  // placement description
  notes: string;        // free-form notes
  status: 'AVAILABLE' | 'MARKED' | 'RESERVED' | 'OCCUPIED';
  createdAt: string;    // ISO-8601
  updatedAt: string;    // ISO-8601
}
```

### Status semantics

| Status     | Meaning |
|------------|---------|
| AVAILABLE  | Empty / unassigned (default) |
| MARKED     | Explicitly marked with a target |
| RESERVED   | Soft hold |
| OCCUPIED   | Confirmed occupancy |

## Versioned JSON export format

```json
{
  "schemaVersion": "1.0",
  "exportedAt": "2026-12-03T21:00:00.000Z",
  "totalLocations": 1176,
  "locations": {
    "R03-A07": {
      "locationId": "R03-A07",
      "target": "TARGET-001",
      "description": "…",
      "notes": "…",
      "status": "MARKED",
      "createdAt": "…",
      "updatedAt": "…"
    }
  }
}
```

- Keys of `locations` are the canonical location IDs.
- Each record’s `locationId` must equal its key.
- Import rejects unknown IDs, duplicate keys, and schema-invalid records.
