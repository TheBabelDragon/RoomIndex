/**
 * RoomIndex v0.1.1 - Export / Import pipeline
 * JSON, CSV, and real XLSX (SheetJS - local bundle preferred)
 */

/* global XLSX, RoomIndexEngine, REGISTRY_SCHEMA_VERSION */

function getXLSX() {
  if (typeof XLSX !== 'undefined') return XLSX;
  if (typeof require !== 'undefined') {
    try { return require('../lib/xlsx.full.min.js'); } catch (e1) {
      try { return require('./lib/xlsx.full.min.js'); } catch (e2) {
        try { return require('xlsx'); } catch (e3) {}
      }
    }
  }
  return null;
}

function downloadBlob(blob, filename) {
  if (typeof document === 'undefined') {
    throw new Error('downloadBlob requires a browser environment');
  }
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(function () {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

function exportJSON(registry) {
  var data = registry.toJSON();
  var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  var ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(blob, 'roomindex-registry-' + ts + '.json');
  return data;
}

function exportCSV(registry, allIds) {
  var headers = ['locationId', 'target', 'status', 'description', 'notes', 'createdAt', 'updatedAt'];
  var lines = [headers.join(',')];
  for (var i = 0; i < allIds.length; i++) {
    var id = allIds[i];
    var rec = registry.get(id) || {
      locationId: id, target: '', status: 'AVAILABLE', description: '', notes: '', createdAt: '', updatedAt: ''
    };
    var row = headers.map(function (h) {
      var val = rec[h] != null ? String(rec[h]) : '';
      if (val.indexOf(',') >= 0 || val.indexOf('"') >= 0 || val.indexOf('\n') >= 0) {
        val = '"' + val.replace(/"/g, '""') + '"';
      }
      return val;
    });
    lines.push(row.join(','));
  }
  var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  var ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(blob, 'roomindex-master-' + ts + '.csv');
  return lines;
}

function buildWorkbook(registry, allIds, xlsxLib) {
  var X = xlsxLib || getXLSX();
  if (!X) throw new Error('SheetJS (XLSX) library not loaded');

  var engine = (typeof RoomIndexEngine !== 'undefined')
    ? RoomIndexEngine
    : require('./index-engine.js');

  var schemaVersion = (typeof REGISTRY_SCHEMA_VERSION !== 'undefined')
    ? REGISTRY_SCHEMA_VERSION
    : (require('./registry.js').SCHEMA_VERSION || '1.0');

  var wb = X.utils.book_new();
  var now = new Date().toISOString();

  var masterHeaders = [
    'locationId', 'room', 'row', 'seat', 'target', 'status',
    'description', 'notes', 'createdAt', 'updatedAt'
  ];
  var masterRows = [masterHeaders];
  for (var mi = 0; mi < allIds.length; mi++) {
    var mid = allIds[mi];
    var parsed = engine.parseLocationId(mid);
    var mrec = registry.get(mid) || {
      locationId: mid, target: '', status: 'AVAILABLE', description: '', notes: '', createdAt: '', updatedAt: ''
    };
    masterRows.push([
      mid, parsed.room, parsed.row, parsed.seat,
      mrec.target || '', mrec.status, mrec.description || '', mrec.notes || '',
      mrec.createdAt || '', mrec.updatedAt || ''
    ]);
  }
  var wsMaster = X.utils.aoa_to_sheet(masterRows);
  wsMaster['!freeze'] = { xSplit: 0, ySplit: 1 };
  wsMaster['!autofilter'] = { ref: 'A1:J' + masterRows.length };
  wsMaster['!cols'] = [
    { wch: 12 }, { wch: 6 }, { wch: 5 }, { wch: 6 },
    { wch: 16 }, { wch: 12 }, { wch: 30 }, { wch: 30 },
    { wch: 24 }, { wch: 24 }
  ];
  X.utils.book_append_sheet(wb, wsMaster, 'Master Index');

  var layoutRows = [];
  layoutRows.push(['RoomIndex Room Layout']);
  layoutRows.push(['Generated', now]);
  layoutRows.push([]);
  for (var room = 1; room <= engine.ROOMS; room++) {
    layoutRows.push(['Room R' + String(room).padStart(2, '0')]);
    var header = ['Row'];
    for (var s = 1; s <= engine.SEATS_PER_ROW; s++) {
      header.push(String(s).padStart(2, '0'));
    }
    layoutRows.push(header);
    for (var ri = 0; ri < engine.ROWS.length; ri++) {
      var row = engine.ROWS[ri];
      var rowData = [row];
      for (var s2 = 1; s2 <= engine.SEATS_PER_ROW; s2++) {
        var lid = engine.makeLocationId(room, row, s2);
        var lrec = registry.get(lid);
        if (lrec && lrec.status !== 'AVAILABLE' && lrec.target) {
          rowData.push(lrec.target);
        } else if (lrec && lrec.status !== 'AVAILABLE') {
          rowData.push('[' + lrec.status + ']');
        } else {
          rowData.push(lid);
        }
      }
      layoutRows.push(rowData);
    }
    layoutRows.push([]);
  }
  var wsLayout = X.utils.aoa_to_sheet(layoutRows);
  wsLayout['!cols'] = [{ wch: 6 }].concat(Array(21).fill({ wch: 12 }));
  X.utils.book_append_sheet(wb, wsLayout, 'Room Layout');

  var targetHeaders = [
    'locationId', 'target', 'status', 'description', 'notes', 'createdAt', 'updatedAt'
  ];
  var targetRows = [targetHeaders];
  for (var ti = 0; ti < allIds.length; ti++) {
    var tid = allIds[ti];
    var trec = registry.get(tid);
    if (trec && trec.status !== 'AVAILABLE') {
      targetRows.push([
        tid, trec.target || '', trec.status, trec.description || '', trec.notes || '',
        trec.createdAt || '', trec.updatedAt || ''
      ]);
    }
  }
  var wsTargets = X.utils.aoa_to_sheet(targetRows);
  wsTargets['!freeze'] = { xSplit: 0, ySplit: 1 };
  if (targetRows.length > 1) {
    wsTargets['!autofilter'] = { ref: 'A1:G' + targetRows.length };
  }
  wsTargets['!cols'] = [
    { wch: 12 }, { wch: 16 }, { wch: 12 }, { wch: 30 }, { wch: 30 }, { wch: 24 }, { wch: 24 }
  ];
  X.utils.book_append_sheet(wb, wsTargets, 'Target Registry');

  var counts = registry.counts();
  var metaRows = [
    ['Key', 'Value'],
    ['schemaVersion', schemaVersion],
    ['exportTimestamp', now],
    ['totalLocations', allIds.length],
    ['available', counts.AVAILABLE || 0],
    ['marked', counts.MARKED || 0],
    ['reserved', counts.RESERVED || 0],
    ['occupied', counts.OCCUPIED || 0],
    ['application', 'RoomIndex v0.1.1'],
    ['generator', 'RoomIndex Export Pipeline'],
    ['note', 'Browser-local persistence is not shared multi-user storage.']
  ];
  var wsMeta = X.utils.aoa_to_sheet(metaRows);
  wsMeta['!cols'] = [{ wch: 20 }, { wch: 50 }];
  X.utils.book_append_sheet(wb, wsMeta, 'Export Metadata');

  return {
    workbook: wb,
    meta: {
      sheetNames: ['Master Index', 'Room Layout', 'Target Registry', 'Export Metadata'],
      masterRowCount: masterRows.length - 1,
      targetRowCount: targetRows.length - 1,
      counts: counts,
      schemaVersion: schemaVersion,
      exportedAt: now
    }
  };
}

function workbookToArray(workbook, xlsxLib) {
  var X = xlsxLib || getXLSX();
  return X.write(workbook, { bookType: 'xlsx', type: 'array' });
}

function exportXLSX(registry, allIds) {
  var X = getXLSX();
  if (!X) throw new Error('SheetJS (XLSX) library not loaded');
  var built = buildWorkbook(registry, allIds, X);
  var wbout = workbookToArray(built.workbook, X);
  var blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  var ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(blob, 'roomindex-export-' + ts + '.xlsx');
  return { sheets: built.meta.sheetNames, rows: built.meta.masterRowCount };
}

function parseImportJSON(text) {
  var data;
  try { data = JSON.parse(text); } catch (e) {
    throw new Error('Invalid JSON: ' + e.message);
  }
  if (!data.locations || typeof data.locations !== 'object') {
    throw new Error('JSON must contain a "locations" object');
  }
  return data;
}

var api = {
  getXLSX: getXLSX,
  downloadBlob: downloadBlob,
  exportJSON: exportJSON,
  exportCSV: exportCSV,
  buildWorkbook: buildWorkbook,
  workbookToArray: workbookToArray,
  exportXLSX: exportXLSX,
  parseImportJSON: parseImportJSON
};

if (typeof window !== 'undefined') {
  window.RoomIndexExport = api;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
