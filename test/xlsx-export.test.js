#!/usr/bin/env node
/**
 * RoomIndex v0.1.1 - XLSX export regression tests
 * Usage: node test/xlsx-export.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let XLSX;
try {
  XLSX = require(path.join(ROOT, 'lib', 'xlsx.full.min.js'));
} catch (e) {
  try {
    XLSX = require('xlsx');
  } catch (e2) {
    console.error('SheetJS not found. Place lib/xlsx.full.min.js or npm install xlsx');
    process.exit(1);
  }
}
const engine = require(path.join(ROOT, 'js', 'index-engine.js'));
const { PlacementRegistry } = require(path.join(ROOT, 'js', 'registry.js'));
const exportApi = require(path.join(ROOT, 'js', 'export.js'));

const failures = [];
function check(name, cond, detail) {
  if (cond) console.log('  PASS  ' + name);
  else {
    console.log('  FAIL  ' + name + (detail ? ' - ' + detail : ''));
    failures.push(name + (detail ? ': ' + detail : ''));
  }
}

console.log('RoomIndex XLSX export verification\n');

console.log('1. SheetJS');
check('XLSX.utils present', !!(XLSX && XLSX.utils && XLSX.utils.book_new));
check('XLSX.write present', typeof XLSX.write === 'function');
check('XLSX.read present', typeof XLSX.read === 'function');

console.log('\n2. Index engine');
const validation = engine.validateIndexEngine();
check('index engine ok', validation.ok, JSON.stringify(validation.errors));
check('total 1176', validation.total === 1176, String(validation.total));
check('unique 1176', validation.unique === 1176, String(validation.unique));
const allIds = engine.generateAllLocationIds();
check('allIds length 1176', allIds.length === 1176);
check('R03-A07 present', allIds.includes('R03-A07'));

console.log('\n3. Registry seed');
const registry = new PlacementRegistry();
registry.ensureAll(allIds);
registry.mark('R03-A07', 'TARGET-001', 'Primary sensor node', 'Calibrated 2026-01');
registry.setStatus('R01-A01', 'RESERVED');
registry.update('R07-H21', { status: 'OCCUPIED', target: 'OCC-FINAL', description: 'Last seat' });
const counts = registry.counts();
check('marked >= 1', counts.MARKED >= 1, JSON.stringify(counts));
check('R03-A07 MARKED', registry.get('R03-A07').status === 'MARKED');
check('R03-A07 target', registry.get('R03-A07').target === 'TARGET-001');

console.log('\n4. Build workbook');
let built;
try {
  built = exportApi.buildWorkbook(registry, allIds, XLSX);
  check('buildWorkbook succeeded', true);
} catch (e) {
  check('buildWorkbook succeeded', false, e.message);
  console.error(e);
  process.exit(1);
}
const { workbook, meta } = built;
check('four sheet names in meta', meta.sheetNames.length === 4, meta.sheetNames.join(','));
check('masterRowCount 1176', meta.masterRowCount === 1176, String(meta.masterRowCount));
check('targetRowCount >= 2', meta.targetRowCount >= 2, String(meta.targetRowCount));
const expectedSheets = ['Master Index', 'Room Layout', 'Target Registry', 'Export Metadata'];
check('SheetNames match', JSON.stringify(workbook.SheetNames) === JSON.stringify(expectedSheets), workbook.SheetNames.join(' | '));

console.log('\n5. Workbook binary round-trip');
const outDir = path.join(ROOT, 'test', 'out');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'roomindex-test-export.xlsx');
const array = exportApi.workbookToArray(workbook, XLSX);
check('array size > 1000', array && (array.byteLength || array.length) > 1000, String(array && (array.byteLength || array.length)));
fs.writeFileSync(outPath, Buffer.from(array));
check('file written', fs.existsSync(outPath));
const reopened = XLSX.read(fs.readFileSync(outPath), { type: 'buffer' });
check('reopened sheet names', JSON.stringify(reopened.SheetNames) === JSON.stringify(expectedSheets), reopened.SheetNames.join(' | '));

console.log('\n6. Master Index (1176 records)');
const master = XLSX.utils.sheet_to_json(reopened.Sheets['Master Index'], { header: 1, defval: '' });
check('master has header + 1176', master.length === 1177, String(master.length));
check('header locationId', master[0][0] === 'locationId');
check('header status', master[0][5] === 'status');
const masterIds = new Set();
let r03row = null;
for (let i = 1; i < master.length; i++) {
  const row = master[i];
  const id = row[0];
  masterIds.add(id);
  if (id === 'R03-A07') r03row = row;
}
check('master unique ids 1176', masterIds.size === 1176, String(masterIds.size));
check('master contains R03-A07', masterIds.has('R03-A07'));
check('R03-A07 target survives', r03row && r03row[4] === 'TARGET-001', r03row && String(r03row[4]));
check('R03-A07 status MARKED', r03row && r03row[5] === 'MARKED', r03row && String(r03row[5]));
check('R03-A07 room 3', r03row && Number(r03row[1]) === 3);
check('R03-A07 row A', r03row && r03row[2] === 'A');
check('R03-A07 seat 7', r03row && Number(r03row[3]) === 7);
check('first id R01-A01', master[1][0] === 'R01-A01');
check('last id R07-H21', master[master.length - 1][0] === 'R07-H21');
const wsM = workbook.Sheets['Master Index'];
check('Master Index has !autofilter', !!(wsM && wsM['!autofilter']));
check('Master Index has !freeze', !!(wsM && wsM['!freeze'] && wsM['!freeze'].ySplit === 1));

console.log('\n7. Target Registry');
const targets = XLSX.utils.sheet_to_json(reopened.Sheets['Target Registry'], { header: 1, defval: '' });
check('target header present', targets[0][0] === 'locationId');
check('target data rows >= 2', targets.length - 1 >= 2, String(targets.length - 1));
const targetMap = {};
for (let i = 1; i < targets.length; i++) targetMap[targets[i][0]] = targets[i];
check('R03-A07 in targets', !!targetMap['R03-A07']);
check('R03-A07 target col', targetMap['R03-A07'] && targetMap['R03-A07'][1] === 'TARGET-001');
check('AVAILABLE not in targets', !targetMap['R01-A02']);

console.log('\n8. Export Metadata');
const metaSheet = XLSX.utils.sheet_to_json(reopened.Sheets['Export Metadata'], { header: 1, defval: '' });
const metaMap = {};
for (let i = 1; i < metaSheet.length; i++) metaMap[metaSheet[i][0]] = metaSheet[i][1];
check('schemaVersion present', !!metaMap.schemaVersion);
check('totalLocations 1176', Number(metaMap.totalLocations) === 1176, String(metaMap.totalLocations));
check('marked count matches', Number(metaMap.marked) === counts.MARKED, String(metaMap.marked) + ' vs ' + counts.MARKED);
check('available count matches', Number(metaMap.available) === counts.AVAILABLE);
check('exportTimestamp present', !!metaMap.exportTimestamp);
check('application name present', String(metaMap.application || '').indexOf('RoomIndex') >= 0);

console.log('\n9. Room Layout');
const layout = XLSX.utils.sheet_to_json(reopened.Sheets['Room Layout'], { header: 1, defval: '' });
check('layout has content', layout.length > 20, String(layout.length));
const layoutText = layout.map(function (r) { return r.join(' '); }).join('\n');
check('layout mentions Room R03', layoutText.indexOf('Room R03') >= 0);
check('layout includes TARGET-001', layoutText.indexOf('TARGET-001') >= 0);

console.log('\n10. JSON / CSV compatibility');
const json = registry.toJSON();
check('JSON schemaVersion', json.schemaVersion === '1.0');
check('JSON totalLocations', json.totalLocations === 1176);
check('JSON R03-A07 target', json.locations['R03-A07'].target === 'TARGET-001');
const headers = ['locationId', 'target', 'status', 'description', 'notes', 'createdAt', 'updatedAt'];
const csvLines = [headers.join(',')];
for (let ci = 0; ci < allIds.length; ci++) {
  const id = allIds[ci];
  const rec = registry.get(id);
  csvLines.push(headers.map(function (h) {
    var val = rec[h] != null ? String(rec[h]) : '';
    if (val.indexOf(',') >= 0 || val.indexOf('"') >= 0 || val.indexOf('\n') >= 0) {
      val = '"' + val.replace(/"/g, '""') + '"';
    }
    return val;
  }).join(','));
}
check('CSV lines 1177', csvLines.length === 1177, String(csvLines.length));
const csvR03 = csvLines.find(function (l) { return l.indexOf('R03-A07,') === 0; });
check('CSV contains R03-A07 TARGET-001', !!(csvR03 && csvR03.indexOf('TARGET-001') >= 0), csvR03);
const reg2 = new PlacementRegistry();
const loadResult = reg2.loadFromJSON(json, allIds);
check('JSON import count', loadResult.imported === 1176);
check('JSON import R03 target', reg2.get('R03-A07').target === 'TARGET-001');

console.log('\n----------------------------------------');
if (failures.length === 0) {
  console.log('ALL XLSX EXPORT TESTS PASSED');
  console.log('Artifact: ' + outPath);
  process.exit(0);
} else {
  console.log('FAILED (' + failures.length + '):');
  failures.forEach(function (f) { console.log('  - ' + f); });
  process.exit(1);
}
