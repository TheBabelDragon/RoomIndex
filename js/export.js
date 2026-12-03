/**
 * RoomIndex v0.2 - Export / Import pipeline
 * JSON, CSV, and real XLSX (SheetJS - local bundle preferred)
 */

/* global XLSX, RoomIndexEngine, REGISTRY_SCHEMA_VERSION */

function getXLSX() {
  var g = (typeof globalThis !== 'undefined') ? globalThis
    : (typeof window !== 'undefined') ? window
    : (typeof global !== 'undefined') ? global : {};
  if (g.XLSX) return g.XLSX;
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

/** Pure CSV serializer used by exportCSV and tests. */
function serializeCSV(registry, allIds) {
  var headers = ['locationId', 'target', 'status', 'description', 'notes', 'createdAt', 'updatedAt'];
  var lines = [headers.join(',')];
  for (var i = 0; i < allIds.length; i++) {
    var id = allIds[i];
    var rec = registry.get(id) || {
      locationId: id, target: '', status: 'AVAILABLE', description: '', notes: '', createdAt: '', updatedAt: ''
    };
    var row = headers.map(function (h) {
      var val = rec[h] != null ? String(rec[h]) : '';
      if (val.indexOf(',') >= 0 || val.indexOf('"') >= 0 || val.indexOf('\n') >= 0 || val.indexOf('\r') >= 0) {
        val = '"' + val.replace(/"/g, '""') + '"';
      }
      return val;
    });
    lines.push(row.join(','));
  }
  return lines;
}

function exportCSV(registry, allIds) {
  var lines = serializeCSV(registry, allIds);
  var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  var ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(blob, 'roomindex-master-' + ts + '.csv');
  return lines;
}
