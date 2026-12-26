import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FOLDERS, NOTE_COLORS, genId, dateStr, formatDate, normalizeFolder,
  normalizeTags, normalizeColor, normalizeNote, wordCount, excerpt,
  normalizeState, validateState, noteCount, pinnedCount, archivedCount,
  totalWords, tagCount, folderCount, allTags, allFolders, filterNotes,
  sortNotes, stats, folderBreakdown, recentNotes, updateNote, addNote,
  deleteNote, togglePin, toggleArchive, exportMarkdown,
} from '../js/utils.js';
import { SEED_NOTES } from '../js/data.js';

test('genId unique', () => { assert.notEqual(genId('x'), genId('x')); });

test('dateStr format', () => {
  assert.equal(dateStr(new Date(2026, 11, 26)), '2026-12-26');
});

test('formatDate returns Hôm nay for today', () => {
  assert.equal(formatDate(new Date().toISOString()), 'Hôm nay');
});

test('formatDate returns Hôm qua for yesterday', () => {
  const d = new Date(); d.setDate(d.getDate() - 1);
  assert.equal(formatDate(d.toISOString()), 'Hôm qua');
});

test('normalizeFolder coerces and defaults', () => {
  assert.equal(normalizeFolder('Công việc'), 'Công việc');
  assert.equal(normalizeFolder('  '), 'Sáng tạo');
  assert.equal(normalizeFolder('xyz'), 'xyz');
});

test('normalizeTags filters/dedupes/limits', () => {
  assert.deepEqual(normalizeTags(['A', 'b', 'a']), ['a', 'b']);
  assert.deepEqual(normalizeTags('a, b, a'), ['a', 'b']);
  assert.deepEqual(normalizeTags([]), []);
  assert.equal(normalizeTags(['x'.repeat(30)]).length, 0);
});

test('normalizeColor coerces', () => {
  assert.equal(normalizeColor('rose'), 'rose');
  assert.equal(normalizeColor('bogus'), 'amber');
});

test('normalizeNote requires title', () => {
  assert.equal(normalizeNote({}), null);
  assert.equal(normalizeNote({ title: '  ' }), null);
  const n = normalizeNote({ title: 'Hello', body: 'some text', folder: 'Dự án', tags: ['a'], color: 'sky' });
  assert.equal(n.title, 'Hello');
  assert.equal(n.wordCount, 2);
  assert.equal(n.color, 'sky');
});

test('wordCount handles empty and whitespace', () => {
  assert.equal(wordCount(''), 0);
  assert.equal(wordCount('   '), 0);
  assert.equal(wordCount('one two  three'), 3);
});

test('excerpt trims', () => {
  assert.equal(excerpt('short'), 'short');
  assert.ok(excerpt('a'.repeat(200), 50).length <= 51);
  assert.ok(excerpt('x'.repeat(100), 30).endsWith('…'));
});

test('normalizeState produces default', () => {
  const s = normalizeState(null);
  assert.deepEqual(s.notes, []);
  assert.equal(s.version, 1);
});

test('validateState sanitizes', () => {
  const s = validateState({ notes: [{ title: 'A', tags: ['a', 'a'] }] });
  assert.equal(s.notes[0].tags.length, 1);
});

test('counts', () => {
  const s = { version: 1, notes: [
    { title: 'A', pinned: true, archived: false, wordCount: 5, tags: ['t1'] },
    { title: 'B', pinned: false, archived: true, wordCount: 10, tags: ['t1', 't2'] },
  ]};
  assert.equal(noteCount(s), 2);
  assert.equal(pinnedCount(s), 1);
  assert.equal(archivedCount(s), 1);
  assert.equal(totalWords(s), 15);
  assert.equal(tagCount(s), 2);
  assert.equal(folderCount(s) >= 0, true);
});

test('allTags and allFolders', () => {
  const s = { notes: [
    { folder: 'A', tags: ['x', 'y'] },
    { folder: 'B', tags: ['x'] },
  ]};
  assert.deepEqual(allTags(s), ['x', 'y']);
  assert.deepEqual(allFolders(s), ['A', 'B']);
});

test('filterNotes by folder/tag/archived/query', () => {
  const s = { notes: [
    { title: 'A', folder: 'Dev', tags: ['x'], archived: false, body: 'one two' },
    { title: 'B', folder: 'Dev', tags: ['y'], archived: true, body: 'three' },
    { title: 'C', folder: 'Ops', tags: ['x'], archived: false, body: 'four' },
  ]};
  assert.equal(filterNotes(s, { folder: 'Dev' }).length, 2);
  assert.equal(filterNotes(s, { tag: 'x' }).length, 2);
  assert.equal(filterNotes(s, { archived: 'active' }).length, 2);
  assert.equal(filterNotes(s, { archived: 'archived' }).length, 1);
  assert.equal(filterNotes(s, { query: 'three' }).length, 1);
  assert.equal(filterNotes(s, { query: 'dev' }).length, 2);
});

test('sortNotes by updatedAt/title/words/pinned', () => {
  const notes = [
    { title: 'Beta', wordCount: 5, pinned: false, updatedAt: '2026-01-01T00:00:00Z' },
    { title: 'Alpha', wordCount: 20, pinned: true, updatedAt: '2026-01-02T00:00:00Z' },
    { title: 'Gamma', wordCount: 10, pinned: false, updatedAt: '2026-01-03T00:00:00Z' },
  ];
  assert.equal(sortNotes(notes, 'title')[0].title, 'Alpha');
  assert.equal(sortNotes(notes, 'words')[0].wordCount, 20);
  assert.equal(sortNotes(notes, 'pinned')[0].pinned, true);
  assert.equal(sortNotes(notes, 'updatedAt')[0].title, 'Gamma');
});

test('stats computes totals', () => {
  const s = { notes: [
    { title: 'A', archived: false, pinned: true, tags: ['x'], wordCount: 10, folder: 'F1' },
    { title: 'B', archived: true, pinned: false, tags: ['x', 'y'], wordCount: 5, folder: 'F2' },
  ]};
  const st = stats(s);
  assert.equal(st.total, 2);
  assert.equal(st.active, 1);
  assert.equal(st.pinned, 1);
  assert.equal(st.archived, 1);
  assert.equal(st.tags, 2);
  assert.equal(st.words, 15);
});

test('folderBreakdown counts active notes', () => {
  const s = { notes: [
    { folder: 'A', archived: false },
    { folder: 'A', archived: false },
    { folder: 'B', archived: true },
  ]};
  const bb = folderBreakdown(s);
  assert.equal(bb.A, 2);
  assert.equal(bb.B, undefined);
});

test('recentNotes returns active notes sorted by updatedAt', () => {
  const s = { notes: [
    { title: 'A', archived: false, updatedAt: '2026-01-01T00:00:00Z' },
    { title: 'B', archived: false, updatedAt: '2026-01-03T00:00:00Z' },
    { title: 'C', archived: true, updatedAt: '2026-01-05T00:00:00Z' },
  ]};
  const r = recentNotes(s, 2);
  assert.equal(r[0].title, 'B');
  assert.equal(r.length, 2);
});

test('updateNote patches and bumps updatedAt', () => {
  const s = { version: 1, notes: [{ id: 'a', title: 'A', body: '', folder: 'X', tags: [], color: 'amber', pinned: false, archived: false, wordCount: 0, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }] };
  const after = updateNote(s, 'a', { title: 'B', tags: ['x'] });
  assert.equal(after.notes[0].title, 'B');
  assert.ok(after.notes[0].updatedAt > '2026-01-01T00:00:00Z');
});

test('addNote appends', () => {
  const s = addNote({ version: 1, notes: [] }, { title: 'X', body: 'body text' });
  assert.equal(s.notes.length, 1);
  assert.equal(s.notes[0].wordCount, 2);
});

test('deleteNote removes', () => {
  const s = { version: 1, notes: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] };
  assert.equal(deleteNote(s, 'a').notes.length, 1);
});

test('togglePin and toggleArchive flip', () => {
  const s = { version: 1, notes: [{ id: 'a', title: 'A', pinned: false, archived: false, body: '', folder: 'X', tags: [], color: 'amber', wordCount: 0, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }] };
  const after = togglePin(s, 'a');
  assert.equal(after.notes[0].pinned, true);
  const after2 = toggleArchive(after, 'a');
  assert.equal(after2.notes[0].archived, true);
});

test('exportMarkdown includes title/folder/tags/body', () => {
  const note = { title: 'My Note', folder: 'Dev', tags: ['a', 'b'], wordCount: 25, body: 'Hello world' };
  const md = exportMarkdown(note);
  assert.match(md, /# My Note/);
  assert.match(md, /📁 Dev/);
  assert.match(md, /🏷️ a, b/);
  assert.match(md, /Hello world/);
});

test('seed data structure', () => {
  assert.ok(SEED_NOTES.length >= 6);
  assert.ok(SEED_NOTES.every(n => n.title));
});

import { topTags, exportAllMarkdown } from '../js/utils.js';

test('topTags returns top tags by frequency (active only)', () => {
  const s = { notes: [
    { id: 'a', title: 'A', body: 'x', folder: 'F', tags: ['x', 'y'], color: 'amber', pinned: false, archived: false, updatedAt: '2026-01-01' },
    { id: 'b', title: 'B', body: 'x', folder: 'F', tags: ['x'], color: 'amber', pinned: false, archived: false, updatedAt: '2026-01-02' },
    { id: 'c', title: 'C', body: 'x', folder: 'F', tags: ['x', 'z'], color: 'amber', pinned: false, archived: true, updatedAt: '2026-01-03' },
  ]};
  const top = topTags(s, 5);
  assert.equal(top[0][0], 'x');
  assert.equal(top[0][1], 2);
  assert.ok(top.find(([t]) => t === 'y'));
  assert.ok(!top.find(([t]) => t === 'z')); // archived excluded
});

test('exportAllMarkdown produces single markdown doc', () => {
  const s = { notes: [
    { id: 'a', title: 'A1', body: 'body one', folder: 'F1', tags: ['t1'], color: 'amber', pinned: true, archived: false, updatedAt: '2026-12-01T10:00:00Z' },
    { id: 'b', title: 'B2', body: 'body two', folder: 'F2', tags: [], color: 'amber', pinned: false, archived: false, updatedAt: '2026-12-02T10:00:00Z' },
  ]};
  const md = exportAllMarkdown(s);
  assert.ok(md.includes('NotesForge'));
  assert.ok(md.includes('A1'));
  assert.ok(md.includes('B2'));
  assert.ok(md.includes('body one'));
  assert.ok(md.includes('Body one') === false); // raw body preserved
  assert.match(md, /A1/);
});

test('exportAllMarkdown empty state', () => {
  assert.equal(exportAllMarkdown({ notes: [] }), '');
});
