# Index & Registry Schema (v0.2)

## Location ID

```
R{room:02}-{row}{seat:02}
room \u2208 01..07, row \u2208 A..H, seat \u2208 01..21
```

Regex (canonical): `^R(0[1-7])-([A-H])(0[1-9]|1[0-9]|2[01])$`

## Registry record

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

`schemaVersion`: `"1.0"`

## Status enum

`AVAILABLE` | `MARKED` | `RESERVED` | `OCCUPIED`

- **Unmark** -> `AVAILABLE` without clearing text fields
- **Clear fields** -> empty target/description/notes + `AVAILABLE`
