/**
 * RoomIndex v0.1 — Index Engine
 * Deterministic generation of 1,176 unique spatial locations.
 * Canonical format: R{01-07}-{A-H}{01-21}
 */

const ROOMS = 7;
const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const SEATS_PER_ROW = 21;
const TOTAL_LOCATIONS = ROOMS * ROWS.length * SEATS_PER_ROW; // 1176

/**
 * Generate a canonical location ID.
 * @param {number} room - 1..7
 * @param {string} row - A..H
 * @param {number} seat - 1..21
 * @returns {string} e.g. "R03-A07"
 */
function makeLocationId(room, row, seat) {
  if (room < 1 || room > ROOMS) throw new Error(`Invalid room: ${room}`);
  if (!ROWS.includes(row)) throw new Error(`Invalid row: ${row}`);
  if (seat < 1 || seat > SEATS_PER_ROW) throw new Error(`Invalid seat: ${seat}`);
  const r = String(room).padStart(2, '0');
  const s = String(seat).padStart(2, '0');
  return `R${r}-${row}${s}`;
}

/**
 * Parse a location ID into components.
 * @param {string} id
 * @returns {{room: number, row: string, seat: number} | null}
 */
function parseLocationId(id) {
  const match = /^R(\d{2})-([A-H])(\d{2})$/.exec(id);
  if (!match) return null;
  const room = parseInt(match[1], 10);
  const row = match[2];
  const seat = parseInt(match[3], 10);
  if (room < 1 || room > ROOMS || seat < 1 || seat > SEATS_PER_ROW) return null;
  return { room, row, seat };
}

/**
 * Generate the complete ordered list of all location IDs.
 * Deterministic: R01-A01 … R01-A21, R01-B01 … … R07-H21
 * @returns {string[]}
 */
function generateAllLocationIds() {
  const ids = [];
  for (let room = 1; room <= ROOMS; room++) {
    for (const row of ROWS) {
      for (let seat = 1; seat <= SEATS_PER_ROW; seat++) {
        ids.push(makeLocationId(room, row, seat));
      }
    }
  }
  return ids;
}

/**
 * Get all seat IDs for a specific room and row.
 * @param {number} room
 * @param {string} row
 * @returns {string[]}
 */
function getRowSeatIds(room, row) {
  const ids = [];
  for (let seat = 1; seat <= SEATS_PER_ROW; seat++) {
    ids.push(makeLocationId(room, row, seat));
  }
  return ids;
}

/**
 * Get all location IDs for a room.
 * @param {number} room
 * @returns {string[]}
 */
function getRoomLocationIds(room) {
  const ids = [];
  for (const row of ROWS) {
    ids.push(...getRowSeatIds(room, row));
  }
  return ids;
}

/**
 * Validate that the generated set is complete and unique.
 * @returns {{ok: boolean, total: number, unique: number, rooms: number, seatsPerRoom: number, seatsPerRow: number, errors: string[]}}
 */
function validateIndexEngine() {
  const errors = [];
  const all = generateAllLocationIds();
  const unique = new Set(all);

  if (all.length !== TOTAL_LOCATIONS) {
    errors.push(`Expected ${TOTAL_LOCATIONS} locations, got ${all.length}`);
  }
  if (unique.size !== TOTAL_LOCATIONS) {
    errors.push(`Duplicate locations detected: unique=${unique.size}`);
  }

  // Check every room has 168 seats
  for (let room = 1; room <= ROOMS; room++) {
    const roomIds = getRoomLocationIds(room);
    if (roomIds.length !== ROWS.length * SEATS_PER_ROW) {
      errors.push(`Room ${room} has ${roomIds.length} seats, expected 168`);
    }
  }

  // Check every row has 21 seats
  for (let room = 1; room <= ROOMS; room++) {
    for (const row of ROWS) {
      const rowIds = getRowSeatIds(room, row);
      if (rowIds.length !== SEATS_PER_ROW) {
        errors.push(`Room ${room} row ${row} has ${rowIds.length} seats`);
      }
    }
  }

  // Specific lookup
  const testId = makeLocationId(3, 'A', 7);
  if (testId !== 'R03-A07') {
    errors.push(`R03-A07 lookup failed: got ${testId}`);
  }
  const parsed = parseLocationId('R03-A07');
  if (!parsed || parsed.room !== 3 || parsed.row !== 'A' || parsed.seat !== 7) {
    errors.push('parseLocationId(R03-A07) failed');
  }

  // 56 room/row combinations
  let combos = 0;
  for (let room = 1; room <= ROOMS; room++) {
    for (const row of ROWS) combos++;
  }
  if (combos !== 56) {
    errors.push(`Expected 56 room/row combinations, got ${combos}`);
  }

  return {
    ok: errors.length === 0,
    total: all.length,
    unique: unique.size,
    rooms: ROOMS,
    seatsPerRoom: ROWS.length * SEATS_PER_ROW,
    seatsPerRow: SEATS_PER_ROW,
    roomRowCombos: combos,
    errors
  };
}

// Export for browser and tests
if (typeof window !== 'undefined') {
  window.RoomIndexEngine = {
    ROOMS,
    ROWS,
    SEATS_PER_ROW,
    TOTAL_LOCATIONS,
    makeLocationId,
    parseLocationId,
    generateAllLocationIds,
    getRowSeatIds,
    getRoomLocationIds,
    validateIndexEngine
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ROOMS,
    ROWS,
    SEATS_PER_ROW,
    TOTAL_LOCATIONS,
    makeLocationId,
    parseLocationId,
    generateAllLocationIds,
    getRowSeatIds,
    getRoomLocationIds,
    validateIndexEngine
  };
}
