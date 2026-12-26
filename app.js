// NotesForge — app logic
import {
  STORAGE_KEY, FOLDERS, NOTE_COLORS, normalizeState, noteCount, pinnedCount,
  archivedCount, tagCount, folderCount, totalWords, allTags, allFolders,
  filterNotes, sortNotes, stats, folderBreakdown, recentNotes,
  addNote, updateNote, deleteNote, togglePin, toggleArchive, exportMarkdown,
  excerpt, wordCount, formatDate, genId,
} from './js/utils.js';
import { SEED_NOTES } from './js/data.js';

const $ = id => document.getElementById(id);

let state = load();
let editingId = null;
let toastTimer = null;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seed();
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    if (!normalized.notes.length) return seed();
    return normalized;
  } catch {
    return seed();
  }
}

function seed() {
  const s = normalizeState({ notes: SEED_NOTES.map(n => ({ ...n, id: n.id || genId('n') })) });
  save(s);
  return s;
}

function save(s = state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function setView(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === name));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${name}`));
  if (name === 'dashboard') renderDashboard();
  if (name === 'notes') renderNotes();
}

// ---------- dashboard ----------
function renderDashboard() {
  const st = stats(state);
  $('topbarStats').innerHTML = `<span class="stat-pill">📝 <strong>${st.total}</strong> ghi chú</span><span class="stat-pill">📌 <strong>${st.pinned}</strong> ghim</span><span class="stat-pill">📦 <strong>${st.words.toLocaleString('vi-VN')}</strong> từ</span>`;

  $('statsGrid').innerHTML = `
    <div class="stat-card"><div class="label">Tổng ghi chú</div><div class="value">${st.total}</div></div>
    <div class="stat-card"><div class="label">Hoạt động</div><div class="value">${st.active}</div></div>
    <div class="stat-card"><div class="label">Ghim</div><div class="value">${st.pinned}</div></div>
    <div class="stat-card"><div class="label">Tags</div><div class="value">${st.tags}</div></div>
  `;

  $('recentNotes').innerHTML = recentNotes(state, 5).map(n => `
    <div class="recent-item" data-id="${n.id}">
      <div class="recent-dot" style="background: ${colorOf(n.color)}"></div>
      <div>
        <div class="recent-title">${escapeHtml(n.title)}</div>
        <div class="recent-meta">${escapeHtml(n.folder)} · ${formatDate(n.updatedAt)}</div>
      </div>
    </div>`).join('') || '<div class="empty">Không có ghi chú nào</div>';

  $('recentNotes').querySelectorAll('.recent-item').forEach(el => {
    el.addEventListener('click', () => { openEdit(el.dataset.id); });
  });

  const bb = folderBreakdown(state);
  const entries = Object.entries(bb).sort((a, b) => b[1] - a[1]);
  $('folderStats').innerHTML = entries.length
    ? entries.map(([f, c]) => `<div class="folder-row"><span>📁 ${escapeHtml(f)}</span><span class="folder-count">${c}</span></div>`).join('')
    : '<div class="empty">Chưa có thư mục</div>';
}

function colorOf(c) {
  const map = { amber: '#f59e0b', rose: '#f43f5e', emerald: '#10b981', sky: '#38bdf8', violet: '#a78bfa', slate: '#94a3b8' };
  return map[c] || map.amber;
}

// ---------- notes grid ----------
function renderNotes() {
  const query = $('searchInput').value;
  const folder = $('folderFilter').value;
  const tag = $('tagFilter').value;
  const archived = $('archivedFilter').value;
  const sort = $('sortBy').value;

  let notes = filterNotes(state, { folder, tag, archived, query });
  notes = sortNotes(notes, sort);

  populateFilters();

  $('notesGrid').innerHTML = notes.length
    ? notes.map(n => `
      <div class="note-card" data-id="${n.id}">
        <div class="note-accent ${n.color}"></div>
        ${n.archived ? '<span class="note-archived-badge">ĐÃ LƯU TRỮ</span>' : ''}
        <div class="note-head">
          <div class="note-title">${escapeHtml(n.title)}</div>
          ${n.pinned ? '<span class="note-pin">📌</span>' : ''}
        </div>
        <div class="note-folder">${escapeHtml(n.folder)}</div>
        <div class="note-body">${escapeHtml(excerpt(n.body)) || '<em style="color:var(--muted)">(trống)</em>'}</div>
        <div class="note-tags">${n.tags.map(t => `<span class="note-tag">#${escapeHtml(t)}</span>`).join('')}</div>
        <div class="note-footer"><span>${n.wordCount} từ</span><span>${formatDate(n.updatedAt)}</span></div>
      </div>`).join('')
    : '<div class="empty">Không có ghi chú nào phù hợp ⚒️</div>';

  $('notesGrid').querySelectorAll('.note-card').forEach(el => {
    el.addEventListener('click', () => openEdit(el.dataset.id));
  });
}

function populateFilters() {
  const folders = allFolders(state);
  $('folderFilter').innerHTML = `<option value="">Tất cả thư mục</option>${folders.map(f => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('')}`;
  $('tagFilter').innerHTML = `<option value="">Tất cả tags</option>${allTags(state).map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('')}`;
  // preserve selection
  $('folderFilter').value = $('folderFilter').value || '';
  $('tagFilter').value = $('tagFilter').value || '';
}

// ---------- form ----------
function openEdit(id) {
  const n = (state.notes || []).find(note => note.id === id);
  if (!n) return;
  editingId = id;
  setView('add');
  $('formTitle').textContent = '✏️ Sửa ghi chú';
  $('fTitle').value = n.title;
  $('fBody').value = n.body;
  $('fFolder').value = n.folder;
  $('fColor').value = n.color;
  $('fTags').value = n.tags.join(', ');
  $('fPinned').checked = n.pinned;
  $('fArchived').checked = n.archived;
  $('btnCancelEdit').style.display = '';
  $('btnDelete').style.display = '';
  $('btnExport').style.display = '';
  $('btnExport').dataset.id = id;
  updateWordCount();
}

function clearForm() {
  editingId = null;
  $('formTitle').textContent = '➕ Tạo ghi chú mới';
  $('fTitle').value = '';
  $('fBody').value = '';
  $('fFolder').value = FOLDERS[0];
  $('fColor').value = 'amber';
  $('fTags').value = '';
  $('fPinned').checked = false;
  $('fArchived').checked = false;
  $('btnCancelEdit').style.display = 'none';
  $('btnDelete').style.display = 'none';
  $('btnExport').style.display = 'none';
  updateWordCount();
}

function submitForm(e) {
  e.preventDefault();
  const title = $('fTitle').value.trim();
  if (!title) { toast('Thiếu tiêu đề'); return; }
  const data = {
    title,
    body: $('fBody').value,
    folder: $('fFolder').value,
    tags: $('fTags').value,
    color: $('fColor').value,
    pinned: $('fPinned').checked,
    archived: $('fArchived').checked,
  };
  if (editingId) {
    state = updateNote(state, editingId, data);
    toast('Đã cập nhật ghi chú ⚒️');
  } else {
    state = addNote(state, data);
    toast('Đã tạo ghi chú mới ⚒️');
  }
  save();
  clearForm();
  setView('notes');
}

function deleteNoteClick() {
  if (!editingId) return;
  state = deleteNote(state, editingId);
  save();
  toast('Đã xóa ghi chú');
  clearForm();
  setView('notes');
}

function exportClick() {
  if (!editingId) return;
  const n = state.notes.find(note => note.id === editingId);
  if (!n) return;
  const md = exportMarkdown(n);
  const blob = new Blob([md], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${n.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast('Đã tải Markdown 📄');
}

function updateWordCount() {
  $('wordCount').textContent = wordCount($('fBody').value).toLocaleString('vi-VN');
}

function populateAddForm() {
  $('fFolder').innerHTML = FOLDERS.map(f => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('');
  $('fColor').innerHTML = NOTE_COLORS.map(c => `<option value="${c}">${c.charAt(0).toUpperCase() + c.slice(1)}</option>`).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  populateAddForm();
  document.querySelectorAll('.tab').forEach(t => {
    t.addEventListener('click', () => {
      const view = t.dataset.view;
      if (view === 'add' && !editingId) clearForm();
      setView(view);
    });
  });
  $('searchInput').addEventListener('input', renderNotes);
  $('folderFilter').addEventListener('change', renderNotes);
  $('tagFilter').addEventListener('change', renderNotes);
  $('archivedFilter').addEventListener('change', renderNotes);
  $('sortBy').addEventListener('change', renderNotes);
  $('noteForm').addEventListener('submit', submitForm);
  $('fBody').addEventListener('input', updateWordCount);
  $('btnCancelEdit').addEventListener('click', () => { clearForm(); setView('notes'); });
  $('btnDelete').addEventListener('click', deleteNoteClick);
  $('btnExport').addEventListener('click', exportClick);
  renderDashboard();
});
