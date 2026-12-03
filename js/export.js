/**
 * RoomIndex v0.1 — Export / Import pipeline
 * JSON, CSV, and real XLSX (SheetJS)
 */

/* global XLSX, RoomIndexEngine, REGISTRY_SCHEMA_VERSION */

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

function exportJSON(registry) {
  const data = registry.toJSON();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(blob, `roomindex-registry-${ts}.json`);
  return data;
}

function exportCSV(registry, allIds) {
  const headers = ['locationId', 'target', 'status', 'description', 'notes', 'createdAt', 'updatedAt'];
  const lines = [headers.join(',')];
  for (const id of allIds) {
    const rec = registry.get(id) || { locationId: id, target: '', status: 'AVAILABLE', description: '', notes: '', createdAt: '', updatedAt: '' };
    const row = headers.map(h => {
      let val = rec[h] != null ? String(rec[h]) : '';
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        val = '"' + val.replace(/"/g, '""') + '"';
      }
      return val;
    });
    lines.push(row.join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(blob, `roomindex-master-${ts}.csv`);
}

function exportXLSX(registry, allIds) {
  if (typeof XLSX === 'undefined') {
    throw new Error('SheetJS (XLSX) library not loaded');
  }
  const wb = XLSX.utils.book_new();
  const now = new Date().toISOString();

  const masterRows = [
    ['locationId', 'room', 'row', 'seat', 'target', 'status', 'description', 'notes', 'createdAt', 'updatedAt']
  ];
  for (const id of allIds) {
    const parsed = RoomIndexEngine.parseLocationId(id);
    const rec = registry.get(id) || {
      locationId: id, target: '', status: 'AVAILABLE', description: '', notes: '', createdAt: '', updatedAt: ''
    };
    masterRows.push([
      id, parsed.room, parsed.row, parsed.seat,
      rec.target || '', rec.status, rec.description || '', rec.notes || '',
      rec.createdAt || '', rec.updatedAt || ''
    ]);
  }
  const wsMaster = XLSX.utils.aoa_to_sheet(masterRows);
  wsMaster['!freeze'] = { xSplit: 0, ySplit: 1 };
  wsMaster['!autofilter'] = { ref: `A1:J${masterRows.length}` };
  wsMaster['!cols'] = [
    { wch: 12 }, { wch: 6 }, { wch: 5 }, { wch: 6 },
    { wch: 16 }, { wch: 12 }, { wch: 30 }, { wch: 30 },
    { wch: 24 }, { wch: 24 }
  ];
  XLSX.utils.book_append_sheet(wb, wsMaster, 'Master Index');

  const layoutRows = [];
  layoutRows.push(['RoomIndex Room Layout']);
  layoutRows.push(['Generated', now]);
  layoutRows.push([]);
  for (let room = 1; room <= RoomIndexEngine.ROOMS; room++) {
    layoutRows.push([`Room R${String(room).padStart(2, '0')}`]);
    const header = ['Row'];
    for (let s = 1; s <= RoomIndexEngine.SEATS_PER_ROW; s++) {
      header.push(String(s).padStart(2, '0'));
    }
    layoutRows.push(header);
    for (const row of RoomIndexEngine.ROWS) {
      const rowData = [row];
      for (let s = 1; s <= RoomIndexEngine.SEATS_PER_ROW; s++) {
        const lid = RoomIndexEngine.makeLocationId(room, row, s);
        const rec = registry.get(lid);
        if (rec && rec.status !== 'AVAILABLE' && rec.target) {
          rowData.push(rec.target);
        } else if (rec && rec.status !== 'AVAILABLE') {
          rowData.push(`[${rec.status}]`);
        } else {
          rowData.push(lid);
        }
      }
      layoutRows.push(rowData);
    }
    layoutRows.push([]);
  }
  const wsLayout = XLSX.utils.aoa_to_sheet(layoutRows);
  wsLayout['!cols'] = [{ wch: 6 }].concat(Array(21).fill({ wch: 12 }));
  XLSX.utils.book_append_sheet(wb, wsLayout, 'Room Layout');

  const targetRows = [
    ['locationId', 'target', 'status', 'description', 'notes', 'createdAt', 'updatedAt']
  ];
  for (const id of allIds) {
    const rec = registry.get(id);
    if (rec && rec.status !== 'AVAILABLE') {
      targetRows.push([
        id, rec.target || '', rec.status, rec.description || '', rec.notes || '',
        rec.createdAt || '', rec.updatedAt || ''
      ]);
    }
  }
  const wsTargets = XLSX.utils.aoa_to_sheet(targetRows);
  wsTargets['!freeze'] = { xSplit: 0, ySplit: 1 };
  if (targetRows.length > 1) {
    wsTargets['!autofilter'] = { ref: `A1:G${targetRows.length}` };
  }
  wsTargets['!cols'] = [
    { wch: 12 }, { wch: 16 }, { wch: 12 }, { wch: 30 }, { wch: 30 }, { wch: 24 }, { wch: 24 }
  ];
  XLSX.utils.book_append_sheet(wb, wsTargets, 'Target Registry');

  const counts = registry.counts();
  const metaRows = [
    ['Key', 'Value'],
    ['schemaVersion', REGISTRY_SCHEMA_VERSION || '1.0'],
    ['exportTimestamp', now],
    ['totalLocations', allIds.length],
    ['available', counts.AVAILABLE],
    ['marked', counts.MARKED],
    ['reserved', counts.RESERVED],
    ['occupied', counts.OCCUPIED],
    ['application', 'RoomIndex v0.1'],
    ['generator', 'RoomIndex Export Pipeline'],
    ['note', 'Browser-local persistence is not shared multi-user storage.']
  ];
  const wsMeta = XLSX.utils.aoa_to_sheet(metaRows);
  wsMeta['!cols'] = [{ wch: 20 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, wsMeta, 'Export Metadata');

  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const ts = now.replace(/[:.]/g, '-').slice(0, 19);
  downloadBlob(blob, `roomindex-export-${ts}.xlsx`);
  return { sheets: ['Master Index', 'Room Layout', 'Target Registry', 'Export Metadata'], rows: masterRows.length - 1 };
}

function parseImportJSON(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error('Invalid JSON: ' + e.message);
  }
  if (!data.locations || typeof data.locations !== 'object') {
    throw new Error('JSON must contain a "locations" object');
  }
  return data;
}

if (typeof window !== 'undefined') {
  window.RoomIndexExport = {
    exportJSON,
    exportCSV,
    exportXLSX,
    parseImportJSON,
    downloadBlob
  };
}
