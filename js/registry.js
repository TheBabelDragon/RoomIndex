/**
 * RoomIndex v0.1 — Placement Registry
 * Schema version 1.0
 */

const SCHEMA_VERSION = '1.0';
const STATUSES = ['AVAILABLE', 'MARKED', 'RESERVED', 'OCCUPIED'];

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
  if (typeof rec.locationId !== 'string' || !/^R\d{2}-[A-H]\d{2}$/.test(rec.locationId)) {
    errors.push('Invalid or missing locationId');
  }
  if (typeof rec.target !== 'string') errors.push('target must be a string');
  if (typeof rec.description !== 'string') errors.push('description must be a string');
  if (typeof rec.notes !== 'string') errors.push('notes must be a string');
  if (!STATUSES.includes(rec.status)) errors.push(`Invalid status: ${rec.status}`);
  if (typeof rec.createdAt !== 'string') errors.push('createdAt must be ISO string');
  if (typeof rec.updatedAt !== 'string') errors.push('updatedAt must be ISO string');
  return { ok: errors.length === 0, errors };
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

  mark(locationId, target, description = '', notes = '') {
    return this.update(locationId, {
      target: target || '',
      description,
      notes,
      status: 'MARKED'
    });
  }

  unmark(locationId) {
    return this.update(locationId, {
      target: '',
      description: '',
      notes: '',
      status: 'AVAILABLE'
    });
  }

  setStatus(locationId, status) {
    if (!STATUSES.includes(status)) throw new Error('Invalid status');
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

  loadFromJSON(data, expectedIds = null) {
    if (!data || typeof data !== 'object') {
      throw new Error('Import data is not an object');
    }
    if (data.schemaVersion && data.schemaVersion !== SCHEMA_VERSION) {
      console.warn(`Schema version mismatch: ${data.schemaVersion} vs ${SCHEMA_VERSION}`);
    }
    const locations = data.locations;
    if (!locations || typeof locations !== 'object') {
      throw new Error('Missing or invalid "locations" object');
    }

    const seen = new Set();
    const newMap = new Map();

    for (const [id, rec] of Object.entries(locations)) {
      if (seen.has(id)) {
        throw new Error(`Duplicate location ID in import: ${id}`);
      }
      seen.add(id);
      const fixed = { ...rec, locationId: id };
      const v = validateRecord(fixed);
      if (!v.ok) {
        throw new Error(`Invalid record for ${id}: ${v.errors.join('; ')}`);
      }
      if (expectedIds && !expectedIds.includes(id)) {
        throw new Error(`Unknown location ID in import: ${id}`);
      }
      newMap.set(id, fixed);
    }

    if (expectedIds) {
      for (const id of expectedIds) {
        if (!newMap.has(id)) {
          newMap.set(id, createEmptyRecord(id));
        }
      }
    }

    this.records = newMap;
    return { imported: seen.size, total: this.records.size };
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
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SCHEMA_VERSION,
    STATUSES,
    createEmptyRecord,
    validateRecord,
    PlacementRegistry
  };
}
