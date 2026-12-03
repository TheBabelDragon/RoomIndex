/**
 * RoomIndex v0.1 - Application Controller
 */

/* global RoomIndexEngine, PlacementRegistry, RoomIndexStorage, RoomIndexExport, REGISTRY_STATUSES */

(function () {
  'use strict';

  const engine = RoomIndexEngine;
  const allIds = engine.generateAllLocationIds();
  const registry = new PlacementRegistry();

  let currentRoom = 1;
  let currentRow = 'A';
  let selectedId = null;
  let statusFilter = 'ALL';
  let searchQuery = '';

  const $ = (sel) => document.querySelector(sel);

  function setText(id, text) {
    const el = $(id);
    if (el) el.textContent = text;
  }

  async function persist() {
    try {
      await RoomIndexStorage.saveRegistry(registry.toJSON());
    } catch (e) {
      console.error('Persist failed', e);
      showToast('Failed to save to IndexedDB', 'error');
    }
  }

  async function restore() {
    try {
      const data = await RoomIndexStorage.loadRegistry();
      if (data) {
        registry.loadFromJSON(data, allIds);
        showToast('Registry restored from local storage', 'info');
      } else {
        registry.ensureAll(allIds);
      }
    } catch (e) {
      console.warn('No stored registry or load error', e);
      registry.ensureAll(allIds);
    }
  }

  function updateCounters() {
    const c = registry.counts();
    setText('#counter-total', String(c.total || allIds.length));
    setText('#counter-marked', String(c.MARKED || 0));
    setText('#counter-available', String(c.AVAILABLE || 0));
    setText('#counter-reserved', String(c.RESERVED || 0));
    setText('#counter-occupied', String(c.OCCUPIED || 0));
  }

  function renderRoomNav() {
    const nav = $('#room-nav');
    nav.innerHTML = '';
    for (let r = 1; r <= engine.ROOMS; r++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-btn' + (r === currentRoom ? ' active' : '');
      btn.textContent = 'R' + String(r).padStart(2, '0');
      btn.setAttribute('aria-pressed', r === currentRoom ? 'true' : 'false');
      btn.dataset.room = r;
      btn.addEventListener('click', () => {
        currentRoom = r;
        renderRoomNav();
        renderRowNav();
        renderSeatGrid();
        updateRoomTitle();
      });
      nav.appendChild(btn);
    }
  }

  function renderRowNav() {
    const nav = $('#row-nav');
    nav.innerHTML = '';
    for (const row of engine.ROWS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-btn' + (row === currentRow ? ' active' : '');
      btn.textContent = row;
      btn.setAttribute('aria-pressed', row === currentRow ? 'true' : 'false');
      btn.dataset.row = row;
      btn.addEventListener('click', () => {
        currentRow = row;
        renderRowNav();
        renderSeatGrid();
      });
      nav.appendChild(btn);
    }
  }

  function updateRoomTitle() {
    setText('#current-room-label', 'Room R' + String(currentRoom).padStart(2, '0') + ' - Row ' + currentRow);
  }

  function statusClass(status) {
    switch (status) {
      case 'MARKED': return 'seat-marked';
      case 'RESERVED': return 'seat-reserved';
      case 'OCCUPIED': return 'seat-occupied';
      default: return 'seat-available';
    }
  }

  function renderSeatGrid() {
    const grid = $('#seat-grid');
    grid.innerHTML = '';
    const seatIds = engine.getRowSeatIds(currentRoom, currentRow);

    const header = document.createElement('div');
    header.className = 'seat-header';
    header.setAttribute('role', 'row');
    for (let s = 1; s <= engine.SEATS_PER_ROW; s++) {
      const cell = document.createElement('div');
      cell.className = 'seat-num';
      cell.textContent = String(s).padStart(2, '0');
      header.appendChild(cell);
    }
    grid.appendChild(header);

    const rowEl = document.createElement('div');
    rowEl.className = 'seat-row';
    rowEl.setAttribute('role', 'row');
    rowEl.setAttribute('aria-label', 'Seats for row ' + currentRow);

    for (const id of seatIds) {
      const rec = registry.get(id) || { status: 'AVAILABLE' };
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seat ' + statusClass(rec.status) + (id === selectedId ? ' selected' : '');
      btn.dataset.id = id;
      btn.setAttribute('aria-label', id + ' ' + rec.status + (rec.target ? ' ' + rec.target : ''));
      btn.title = id + (rec.target ? ' - ' + rec.target : '');

      const seatNum = id.slice(-2);
      btn.innerHTML = '<span class="seat-label">' + seatNum + '</span>';
      if (rec.status !== 'AVAILABLE') {
        const badge = document.createElement('span');
        badge.className = 'seat-badge';
        badge.textContent = rec.status.charAt(0);
        btn.appendChild(badge);
      }

      btn.addEventListener('click', () => selectLocation(id));
      rowEl.appendChild(btn);
    }
    grid.appendChild(rowEl);
  }

  function selectLocation(id) {
    selectedId = id;
    renderSeatGrid();
    renderDetailPanel();
  }

  function renderDetailPanel() {
    const panel = $('#detail-panel');
    if (!selectedId) {
      panel.innerHTML = '<p class="muted">Select a seat to view or edit placement details.</p>';
      return;
    }
    const rec = registry.get(selectedId) || {
      locationId: selectedId, target: '', status: 'AVAILABLE', description: '', notes: '', createdAt: '', updatedAt: ''
    };
    const parsed = engine.parseLocationId(selectedId);

    var opts = REGISTRY_STATUSES.map(function(s) {
      return '<option value="' + s + '"' + (rec.status === s ? ' selected' : '') + '>' + s + '</option>';
    }).join('');

    panel.innerHTML =
      '<h3 id="detail-title">' + selectedId + '</h3>' +
      '<p class="detail-meta">Room ' + parsed.room + ' - Row ' + parsed.row + ' - Seat ' + parsed.seat + '</p>' +
      '<div class="form-group">' +
        '<label for="field-target">Target Identifier</label>' +
        '<input type="text" id="field-target" value="' + escapeAttr(rec.target || '') + '" maxlength="128" autocomplete="off">' +
      '</div>' +
      '<div class="form-group">' +
        '<label for="field-status">Status</label>' +
        '<select id="field-status">' + opts + '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label for="field-description">Placement Description</label>' +
        '<input type="text" id="field-description" value="' + escapeAttr(rec.description || '') + '" maxlength="256">' +
      '</div>' +
      '<div class="form-group">' +
        '<label for="field-notes">Notes</label>' +
        '<textarea id="field-notes" rows="3" maxlength="1000">' + escapeHtml(rec.notes || '') + '</textarea>' +
      '</div>' +
      '<div class="form-group timestamps">' +
        '<span>Created: ' + (rec.createdAt ? formatTs(rec.createdAt) : '-') + '</span>' +
        '<span>Updated: ' + (rec.updatedAt ? formatTs(rec.updatedAt) : '-') + '</span>' +
      '</div>' +
      '<div class="detail-actions">' +
        '<button type="button" id="btn-save" class="btn primary">Save</button>' +
        '<button type="button" id="btn-mark" class="btn">Mark</button>' +
        '<button type="button" id="btn-unmark" class="btn danger">Unmark</button>' +
      '</div>';

    $('#btn-save').addEventListener('click', onSave);
    $('#btn-mark').addEventListener('click', onMark);
    $('#btn-unmark').addEventListener('click', onUnmark);
  }

  function escapeAttr(s) {
    return String(s).replace(/&/g, '&').replace(/"/g, '"').replace(/</g, '<');
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>');
  }
  function formatTs(iso) {
    try { return new Date(iso).toLocaleString(); } catch (e) { return iso; }
  }

  function onSave() {
    if (!selectedId) return;
    var target = $('#field-target').value.trim();
    var status = $('#field-status').value;
    var description = $('#field-description').value.trim();
    var notes = $('#field-notes').value.trim();
    try {
      registry.update(selectedId, { target: target, status: status, description: description, notes: notes });
      persist();
      updateCounters();
      renderSeatGrid();
      renderDetailPanel();
      renderSearchResults();
      showToast('Saved ' + selectedId, 'success');
    } catch (e) {
      showToast(e.message, 'error');
    }
  }

  function onMark() {
    if (!selectedId) return;
    var target = $('#field-target').value.trim() || ('TARGET-' + selectedId);
    var description = $('#field-description').value.trim();
    var notes = $('#field-notes').value.trim();
    try {
      registry.mark(selectedId, target, description, notes);
      persist();
      updateCounters();
      renderSeatGrid();
      renderDetailPanel();
      renderSearchResults();
      showToast('Marked ' + selectedId, 'success');
    } catch (e) {
      showToast(e.message, 'error');
    }
  }

  function onUnmark() {
    if (!selectedId) return;
    try {
      registry.unmark(selectedId);
      persist();
      updateCounters();
      renderSeatGrid();
      renderDetailPanel();
      renderSearchResults();
      showToast('Unmarked ' + selectedId, 'info');
    } catch (e) {
      showToast(e.message, 'error');
    }
  }

  function renderSearchResults() {
    var container = $('#search-results');
    var results = [];
    if (searchQuery) {
      results = registry.searchByTarget(searchQuery);
    } else if (statusFilter !== 'ALL') {
      results = registry.filterByStatus(statusFilter);
    }
    var max = 50;
    var shown = results.slice(0, max);
    if (shown.length === 0) {
      container.innerHTML = (searchQuery || statusFilter !== 'ALL')
        ? '<p class="muted">No matching locations.</p>'
        : '<p class="muted">Enter a target or choose a status filter.</p>';
      return;
    }
    var ul = document.createElement('ul');
    ul.className = 'result-list';
    for (var i = 0; i < shown.length; i++) {
      var rec = shown[i];
      var li = document.createElement('li');
      li.innerHTML = '<button type="button" class="result-item" data-id="' + rec.locationId + '">' +
        '<strong>' + rec.locationId + '</strong>' +
        '<span class="badge ' + statusClass(rec.status) + '">' + rec.status + '</span>' +
        '<span class="target">' + escapeHtml(rec.target || '-') + '</span>' +
      '</button>';
      ul.appendChild(li);
    }
    container.innerHTML = '';
    container.appendChild(ul);
    if (results.length > max) {
      var more = document.createElement('p');
      more.className = 'muted';
      more.textContent = 'Showing ' + max + ' of ' + results.length + ' results.';
      container.appendChild(more);
    }
    var items = container.querySelectorAll('.result-item');
    for (var j = 0; j < items.length; j++) {
      items[j].addEventListener('click', function () {
        var id = this.dataset.id;
        var parsed = engine.parseLocationId(id);
        if (parsed) {
          currentRoom = parsed.room;
          currentRow = parsed.row;
          renderRoomNav();
          renderRowNav();
          updateRoomTitle();
          selectLocation(id);
        }
      });
    }
  }

  function showToast(msg, type) {
    type = type || 'info';
    var el = $('#toast');
    el.textContent = msg;
    el.className = 'toast show toast-' + type;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  function setupIO() {
    $('#btn-export-json').addEventListener('click', function () {
      RoomIndexExport.exportJSON(registry);
      showToast('JSON exported', 'success');
    });
    $('#btn-export-csv').addEventListener('click', function () {
      RoomIndexExport.exportCSV(registry, allIds);
      showToast('CSV exported', 'success');
    });
    $('#btn-export-xlsx').addEventListener('click', function () {
      try {
        var info = RoomIndexExport.exportXLSX(registry, allIds);
        showToast('XLSX exported (' + info.rows + ' locations)', 'success');
      } catch (e) {
        showToast(e.message, 'error');
      }
    });
    $('#btn-import-json').addEventListener('click', function () {
      $('#import-file').click();
    });
    $('#import-file').addEventListener('change', async function (ev) {
      var file = ev.target.files[0];
      if (!file) return;
      try {
        var text = await file.text();
        var data = RoomIndexExport.parseImportJSON(text);
        var result = registry.loadFromJSON(data, allIds);
        await persist();
        updateCounters();
        renderSeatGrid();
        renderDetailPanel();
        renderSearchResults();
        showToast('Imported ' + result.imported + ' records', 'success');
      } catch (e) {
        showToast('Import failed: ' + e.message, 'error');
      }
      ev.target.value = '';
    });
    $('#btn-clear-storage').addEventListener('click', async function () {
      if (!confirm('Clear all local data and reset registry? This cannot be undone.')) return;
      registry.clear();
      registry.ensureAll(allIds);
      await RoomIndexStorage.clearStorage();
      await persist();
      selectedId = null;
      updateCounters();
      renderSeatGrid();
      renderDetailPanel();
      renderSearchResults();
      showToast('Registry reset', 'info');
    });
  }

  function runSelfTest() {
    var result = engine.validateIndexEngine();
    var el = $('#self-test-status');
    if (result.ok) {
      el.textContent = 'OK Index validated: ' + result.total + ' unique locations, ' + result.seatsPerRoom + ' per room, ' + result.seatsPerRow + ' per row.';
      el.className = 'self-test ok';
    } else {
      el.textContent = 'FAIL Index validation failed: ' + result.errors.join('; ');
      el.className = 'self-test fail';
      console.error(result);
    }
    return result.ok;
  }

  async function init() {
    var warn = $('#persistence-warning');
    if (warn) warn.hidden = false;
    await restore();
    registry.ensureAll(allIds);
    renderRoomNav();
    renderRowNav();
    updateRoomTitle();
    renderSeatGrid();
    renderDetailPanel();
    updateCounters();
    setupIO();
    runSelfTest();
    $('#search-input').addEventListener('input', function (e) {
      searchQuery = e.target.value;
      renderSearchResults();
    });
    $('#status-filter').addEventListener('change', function (e) {
      statusFilter = e.target.value;
      renderSearchResults();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && selectedId) {
        selectedId = null;
        renderSeatGrid();
        renderDetailPanel();
      }
    });
    console.info('RoomIndex v0.1 ready -', allIds.length, 'locations');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
