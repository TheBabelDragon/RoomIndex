/**
 * RoomIndex v0.2 — Placement Registry
 * Schema version 1.0
 *
 * Status rules:
 * - AVAILABLE: no placement required; target/description/notes may still hold prior data
 * - MARKED: placement noted; target recommended but optional
 * - RESERVED: held for a target; target recommended
 * - OCCUPIED: in use; target recommended
 *
 * Unmark: sets status to AVAILABLE only. Does NOT clear target/description/notes.
 * Clear fields: use clearPlacementFields() (destructive) with UI confirmation.
 *
 * Import modes:
 * - merge (default): update imported IDs; preserve records absent from the file
 * - replace: rebuild from import + empty shells for missing expected IDs (UI must confirm)
 */

const SCHEMA_VERSION = '1.0';
const STATUSES = ['AVAILABLE', 'MARKED', 'RESERVED', 'OCCUPIED'];
const LOCATION_ID_RE = /^R(0[1-7])-([A-H])(0[1-9]|1[0-9]|2[01])$/;

function createEmptyRecord(locationId) {
  const now = new Date().toISOString();
  return {
    locationId,
    target: '',
    description: '',
    notes: '',
    status: 'AVAILABLE',
    createdAt: now,
    updatedAt: now
  };
}

function validateRecord(rec) {
  const errors = [];
  if (!rec || typeof rec !== 'object') {
    return { ok: false, errors: ['Record is not an object'] };
  }
  if (typeof rec.locationId !== 'string' || !LOCATION_ID_RE.test(rec.locationId)) {
    errors.push('Invalid or missing locationId');
  }
  if (typeof rec.target !== 'string') errors.push('target must be a string');
  if (typeof rec.description !== 'string') errors.push('description must be a string');
  if (typeof rec.notes !== 'string') errors.push('notes must be a string');
  if (!STATUSES.includes(rec.status)) errors.push('Invalid status: ' + rec.status);
  if (typeof rec.createdAt !== 'string') errors.push('createdAt must be ISO string');
  if (typeof rec.updatedAt !== 'string') errors.push('updatedAt must be ISO string');
  return { ok: errors.length === 0, errors };
}

function isValidLocationId(id) {
  return typeof id === 'string' && LOCATION_ID_RE.test(id);
}

function normalizeImportedRecord(id, rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) {
    return { ok: false, errors: ['Record must be a plain object'] };
  }
  const fixed = {
    locationId: id,
    target: typeof rec.target === 'string' ? rec.target : '',
    description: typeof rec.description === 'string' ? rec.description : '',
    notes: typeof rec.notes === 'string' ? rec.notes : '',
    status: rec.status,
    createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : new Date().toISOString(),
    updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString()
  };
  const v = validateRecord(fixed);
  if (!v.ok) return { ok: false, errors: v.errors, record: null };
  return { ok: true, errors: [], record: fixed };
}

class PlacementRegistry {
  constructor() {
    this.records = new Map();
    this.schemaVersion = SCHEMA_VERSION;
  }

  ensureAll(allIds) {
    for (const id of allIds) {
      if (!this.records.has(id)) {
        this.records.set(id, createEmptyRecord(id));
      }
    }
  }

  get(locationId) {
    return this.records.get(locationId) || null;
  }

  update(locationId, patch) {
    if (!isValidLocationId(locationId)) {
      throw new Error('Invalid locationId: ' + locationId);
    }
    let rec = this.records.get(locationId);
    if (!rec) {
      rec = createEmptyRecord(locationId);
    }
    const next = {
      ...rec,
      ...patch,
      locationId,
      updatedAt: new Date().toISOString()
    };
    if (rec.createdAt) next.createdAt = rec.createdAt;
    const v = validateRecord(next);
    if (!v.ok) {
      throw new Error('Invalid record: ' + v.errors.join('; '));
    }
    this.records.set(locationId, next);
    return next;
  }

  mark(locationId, target, description, notes) {
    const rec = this.records.get(locationId);
    return this.update(locationId, {
      target: target != null ? target : (rec ? rec.target : ''),
      description: description != null ? description : (rec ? rec.description : ''),
      notes: notes != null ? notes : (rec ? rec.notes : ''),
      status: 'MARKED'
    });
  }

  unmark(locationId) {
    return this.update(locationId, { status: 'AVAILABLE' });
  }

  clearPlacementFields(locationId) {
    return this.update(locationId, {
      target: '',
      description: '',
      notes: '',
      status: 'AVAILABLE'
    });
  }

  setStatus(locationId, status) {
    if (!STATUSES.includes(status)) throw new Error('Invalid status: ' + status);
    return this.update(locationId, { status });
  }

  counts() {
    const c = { AVAILABLE: 0, MARKED: 0, RESERVED: 0, OCCUPIED: 0, total: 0 };
    for (const rec of this.records.values()) {
      c[rec.status] = (c[rec.status] || 0) + 1;
      c.total++;
    }
    return c;
  }

  searchByTarget(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return [];
    const results = [];
    for (const rec of this.records.values()) {
      if (rec.target && rec.target.toLowerCase().includes(q)) {
        results.push(rec);
      }
    }
    return results;
  }

  filterByStatus(status) {
    if (status === 'ALL' || !status) {
      return Array.from(this.records.values());
    }
    const results = [];
    for (const rec of this.records.values()) {
      if (rec.status === status) results.push(rec);
    }
    return results;
  }

  toJSON() {
    const locations = {};
    for (const [id, rec] of this.records) {
      locations[id] = { ...rec };
    }
    return {
      schemaVersion: this.schemaVersion,
      exportedAt: new Date().toISOString(),
      totalLocations: this.records.size,
      locations
    };
  }

  validateImport(data, expectedIds) {
    const errors = [];
    if (!data || typeof data !== 'object') {
      return { ok: false, errors: ['Import data is not an object'], records: new Map() };
    }
    const locations = data.locations;
    if (!locations || typeof locations !== 'object' || Array.isArray(locations)) {
      return { ok: false, errors: ['Missing or invalid "locations" object'], records: new Map() };
    }
    const seen = new Set();
    const parsed = new Map();
    const expectedSet = expectedIds ? new Set(expectedIds) : null;
    for (const id of Object.keys(locations)) {
      if (seen.has(id)) {
        errors.push('Duplicate location ID in import: ' + id);
        continue;
      }
      seen.add(id);
      if (!isValidLocationId(id)) {
        errors.push('Malformed location ID: ' + id);
        continue;
      }
      if (expectedSet && !expectedSet.has(id)) {
        errors.push('Unknown location ID in import: ' + id);
        continue;
      }
      const norm = normalizeImportedRecord(id, locations[id]);
      if (!norm.ok) {
        errors.push('Invalid record for ' + id + ': ' + norm.errors.join('; '));
        continue;
      }
      parsed.set(id, norm.record);
    }
    return { ok: errors.length === 0, errors, records: parsed, importedCount: parsed.size };
  }

  loadFromJSON(data, expectedIds, options) {
    const opts = options || {};
    const mode = opts.mode === 'replace' ? 'replace' : 'merge';
    const validated = this.validateImport(data, expectedIds);
    if (!validated.ok) {
      throw new Error(validated.errors.join('; '));
    }
    if (mode === 'replace') {
      const newMap = new Map();
      for (const [id, rec] of validated.records) {
        newMap.set(id, rec);
      }
      if (expectedIds) {
        for (const id of expectedIds) {
          if (!newMap.has(id)) newMap.set(id, createEmptyRecord(id));
        }
      }
      this.records = newMap;
      return { mode, imported: validated.importedCount, total: this.records.size, preserved: 0 };
    }
    let preserved = 0;
    const importedIds = new Set(validated.records.keys());
    for (const [id, rec] of validated.records) {
      this.records.set(id, rec);
    }
    if (expectedIds) {
      for (const id of expectedIds) {
        if (!this.records.has(id)) {
          this.records.set(id, createEmptyRecord(id));
        } else if (!importedIds.has(id)) {
          preserved++;
        }
      }
    } else {
      for (const id of this.records.keys()) {
        if (!importedIds.has(id)) preserved++;
      }
    }
    return { mode, imported: validated.importedCount, total: this.records.size, preserved };
  }

  clear() {
    this.records.clear();
  }
}

if (typeof window !== 'undefined') {
  window.PlacementRegistry = PlacementRegistry;
  window.REGISTRY_SCHEMA_VERSION = SCHEMA_VERSION;
  window.REGISTRY_STATUSES = STATUSES;
  window.createEmptyRecord = createEmptyRecord;
  window.validateRecord = validateRecord;
  window.isValidLocationId = isValidLocationId;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SCHEMA_VERSION,
    STATUSES,
    LOCATION_ID_RE,
    createEmptyRecord,
    validateRecord,
    isValidLocationId,
    normalizeImportedRecord,
    PlacementRegistry
  };
}
