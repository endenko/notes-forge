// NotesForge — pure helpers
export const STORAGE_KEY = 'notes-forge:state:v1';

export const FOLDERS = ['Công việc', 'Cá nhân', 'Học tập', 'Sáng tạo', 'Sức khỏe', 'Dự án'];

export const NOTE_COLORS = ['amber', 'rose', 'emerald', 'sky', 'violet', 'slate'];

export function genId(prefix = 'n') {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36)}`;
}

export function dateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  const diff = Math.round((Date.now() - d) / 86400000);
  if (diff === 0) return 'Hôm nay';
  if (diff === 1) return 'Hôm qua';
  if (diff < 7) return `${diff} ngày trước`;
  return d.toLocaleDateString('vi-VN');
}

export function normalizeFolder(raw) {
  const v = String(raw || '').trim();
  if (!v) return 'Sáng tạo';
  const match = FOLDERS.find(f => f.toLowerCase() === v.toLowerCase());
  return match || v.slice(0, 30);
}

export function normalizeTags(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : String(raw).split(/[,\n]/);
  return [...new Set(list.map(t => String(t).trim().toLowerCase()).filter(t => t && t.length <= 24))].slice(0, 12);
}

export function normalizeColor(raw) {
  const v = String(raw || '').trim().toLowerCase();
  return NOTE_COLORS.includes(v) ? v : 'amber';
}

export function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || '').trim().slice(0, 120);
  if (!title) return null;
  const createdAt = raw.createdAt || new Date().toISOString();
  return {
    id: raw.id || genId('n'),
    title,
    body: String(raw.body || '').trim().slice(0, 5000),
    folder: normalizeFolder(raw.folder),
    tags: normalizeTags(raw.tags),
    color: normalizeColor(raw.color),
    pinned: !!raw.pinned,
    archived: !!raw.archived,
    wordCount: wordCount(String(raw.body || '')),
    createdAt,
    updatedAt: raw.updatedAt || createdAt,
  };
}

export function wordCount(text) {
  const t = String(text || '').trim();
  if (!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}

export function excerpt(text, max = 160) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1).trimEnd() + '…';
}

export function normalizeState(raw) {
  const notes = Array.isArray(raw?.notes) ? raw.notes.map(normalizeNote).filter(Boolean) : [];
  return { version: 1, notes };
}

export function validateState(raw) {
  return normalizeState(raw);
}

export function noteCount(state) {
  return Array.isArray(state?.notes) ? state.notes.length : 0;
}

export function pinnedCount(state) {
  return (state?.notes || []).filter(n => n.pinned && !n.archived).length;
}

export function archivedCount(state) {
  return (state?.notes || []).filter(n => n.archived).length;
}

export function totalWords(state) {
  return (state?.notes || []).reduce((s, n) => s + n.wordCount, 0);
}

export function tagCount(state) {
  const tags = new Set();
  for (const n of state?.notes || []) for (const t of n.tags) tags.add(t);
  return tags.size;
}

export function folderCount(state) {
  const folders = new Set((state?.notes || []).map(n => n.folder));
  return folders.size;
}

export function allTags(state) {
  const set = new Set();
  for (const n of state?.notes || []) for (const t of n.tags) set.add(t);
  return [...set].sort();
}

export function allFolders(state) {
  return [...new Set((state?.notes || []).map(n => n.folder))].sort();
}

export function filterNotes(state, { folder = '', tag = '', archived = 'all', query = '' } = {}) {
  let notes = state?.notes || [];
  if (archived === 'active') notes = notes.filter(n => !n.archived);
  else if (archived === 'archived') notes = notes.filter(n => n.archived);
  if (folder) notes = notes.filter(n => n.folder === folder);
  if (tag) notes = notes.filter(n => n.tags.includes(tag));
  if (query) {
    const q = query.trim().toLowerCase();
    if (q) {
      notes = notes.filter(n =>
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        n.folder.toLowerCase().includes(q) ||
        n.tags.some(t => t.toLowerCase().includes(q))
      );
    }
  }
  return notes;
}

export function sortNotes(notes, sort = 'updatedAt') {
  const out = [...(notes || [])];
  switch (sort) {
    case 'title':
      out.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
      break;
    case 'createdAt':
      out.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
    case 'words':
      out.sort((a, b) => b.wordCount - a.wordCount);
      break;
    case 'pinned':
      out.sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.updatedAt) - new Date(a.updatedAt));
      break;
    default: // updatedAt
      out.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }
  return out;
}

export function stats(state) {
  const notes = state?.notes || [];
  const active = notes.filter(n => !n.archived);
  return {
    total: notes.length,
    active: active.length,
    pinned: active.filter(n => n.pinned).length,
    archived: notes.filter(n => n.archived).length,
    tags: tagCount(state),
    words: totalWords(state),
    folders: folderCount(state),
  };
}

export function folderBreakdown(state) {
  const map = {};
  for (const n of state?.notes || []) {
    if (n.archived) continue;
    map[n.folder] = (map[n.folder] || 0) + 1;
  }
  return map;
}

export function recentNotes(state, n = 5) {
  return [...(state?.notes || [])]
    .filter(note => !note.archived)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, n);
}

export function updateNote(state, id, patch) {
  const notes = (state?.notes || []).map(n => {
    if (n.id !== id) return n;
    const merged = normalizeNote({ ...n, ...patch, updatedAt: new Date().toISOString() });
    return merged;
  }).filter(Boolean);
  return { version: 1, notes };
}

export function addNote(state, note) {
  const n = normalizeNote({ ...note, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  if (!n) return state ?? { version: 1, notes: [] };
  return { version: 1, notes: [...(state.notes || []), n] };
}

export function deleteNote(state, id) {
  const notes = (state?.notes || []).filter(n => n.id !== id);
  return { version: 1, notes };
}

export function togglePin(state, id) {
  return updateNote(state, id, { pinned: !(state?.notes || []).find(n => n.id === id)?.pinned });
}

export function toggleArchive(state, id) {
  return updateNote(state, id, { archived: !(state?.notes || []).find(n => n.id === id)?.archived });
}

export function exportMarkdown(note) {
  if (!note) return '';
  const lines = [`# ${note.title}`, ''];
  const meta = [];
  if (note.folder) meta.push(`📁 ${note.folder}`);
  if (note.tags.length) meta.push(`🏷️ ${note.tags.join(', ')}`);
  meta.push(`📝 ${note.wordCount} từ`);
  lines.push(meta.join('  ·  '), '', note.body);
  return lines.join('\n');
}

// ---------- v2: top tags + export all ----------
export function topTags(state, n = 6) {
  const counts = new Map();
  for (const note of state?.notes || []) {
    if (note.archived) continue;
    for (const t of note.tags) counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

export function exportAllMarkdown(state) {
  const notes = [...(state?.notes || [])].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  if (!notes.length) return '';
  const lines = ['# ⚒️ NotesForge — Export', '', `> ${notes.length} ghi chú · ${new Date().toLocaleString('vi-VN')}`, '', '---', ''];
  for (const n of notes) {
    lines.push(`## 📌 ${n.title}${n.pinned ? ' (ghim)' : ''}`);
    lines.push('');
    lines.push(`- 📁 ${n.folder}`);
    if (n.tags.length) lines.push(`- 🏷️ ${n.tags.join(', ')}`);
    lines.push(`- 📝 ${n.wordCount} từ`);
    lines.push(`- 🕒 ${n.updatedAt.slice(0, 19).replace('T', ' ')}`);
    lines.push('');
    lines.push(n.body || '_(trống)_');
    lines.push('', '---', '');
  }
  return lines.join('\n');
}
