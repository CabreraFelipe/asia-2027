// Synthetic V10.6 encrypted backups ("asia84-portable-v1" inside "asia84-encrypted-v1").
// Every byte of format comes from the real V10.6 code: make844 builds + encrypts, read844 re-validates.
// Usage: node metele/tools/backup-fixtures/make.mjs   (writes ./out/*.json + out/manifest.json)
import {writeFileSync, mkdirSync} from 'node:fs';
import {deflateSync} from 'node:zlib';
import {make844, read844} from '../../../backup844.mjs';
import {inspectLegacy88} from '../../../migration88.mjs';
import {seedGym, applyGym} from '../../../gym84.mjs';
import {empty84} from '../../../model84.mjs';

const OUT = new URL('./out/', import.meta.url);

// ---- deterministic helpers ----------------------------------------------------------
function prng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const addDay = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const r1 = n => Math.round(n * 10) / 10;
const hex = (rnd, n) => Array.from({length: n}, () => Math.floor(rnd() * 16).toString(16)).join('');
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];

// ---- synthetic images (no real photos) ------------------------------------------------
// 16x16 gradient JPEG produced once by `sips` from a generated PNG; enlarged with COM segments.
const JPEG16 = Buffer.from('/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAEKADAAQAAAABAAAAEAAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgAEAAQAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMABAQEBAQEBgQEBgkGBgYJDAkJCQkMDwwMDAwMDxIPDw8PDw8SEhISEhISEhUVFRUVFRkZGRkZHBwcHBwcHBwcHP/bAEMBBAUFBwcHDAcHDB0UEBQdHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHR0dHf/dAAQAAf/aAAwDAQACEQMRAD8A+f8ASfCn3fkr03SfCnT5K9K0nwp935K9M0nwp935K6M04n394OBeMfg94//Z', 'base64');
function jpeg(rnd, bytes = 0) { // valid JPEG; padding goes in COM (0xFFFE) segments decoders skip
  const segs = [];
  for (let left = bytes; left > 0; left -= 65533) {
    const n = Math.min(65533, left), seg = Buffer.alloc(n + 4);
    seg[0] = 0xff; seg[1] = 0xfe; seg.writeUInt16BE(n + 2, 2);
    for (let i = 4; i < seg.length; i++) seg[i] = Math.floor(rnd() * 255); // never 0xFF
    segs.push(seg);
  }
  return 'data:image/jpeg;base64,' + Buffer.concat([JPEG16.subarray(0, 2), ...segs, JPEG16.subarray(2)]).toString('base64');
}
function png(rnd, w = 8, h = 8) { // noise PNG (incompressible -> predictable size)
  const crcT = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let x = ~0; for (const v of b) x = crcT[(x ^ v) & 255] ^ (x >>> 8); return (~x) >>> 0; };
  const chunk = (ty, d) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), td = Buffer.concat([Buffer.from(ty), d]); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let i = 0; i < raw.length; i++) raw[i] = i % (w * 3 + 1) ? Math.floor(rnd() * 256) : 0;
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

// ---- legacy diary ("asia2027-v1") -----------------------------------------------------
const ORIGINAL = globalThis.asiaGym826.defaults; // [{name, ex:[[name, sets, reps, rest, technique]]}]
const SLOT_BY_WEEKDAY = {1: 0, 2: 1, 4: 2, 5: 3}; // Mon..Fri as in schedule829.base
const FOODS = [['Avena', '60 g', 228, 8, 40, 4], ['Huevos', '2 unidades', 156, 12.6, 1.2, 10.6], ['Pechuga de pollo', '150 g', 248, 46, 0, 5.4], ['Arroz cocido', '200 g', 260, 5.4, 56, 0.6], ['Yogur natural', '170 g', 100, 17, 6, 0.7], ['Banana', '1 unidad', 105, 1.3, 27, 0.4], ['Lentejas cocidas', '200 g', 232, 18, 40, 0.8], ['Atún al natural', '120 g', 130, 29, 0, 1]];
const MEALS = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Snack'];
const food = (rnd, extra = {}) => { const [name, basis, kcal, protein, carbs, fat] = pick(rnd, FOODS); return {name, basis, kcal, protein, carbs, fat, source: 'manual', meal830: pick(rnd, MEALS), ...extra}; };
const CUSTOM_ROUTINES = [
  {name: 'Full body corto', entries: [{exercise: 'Sentadilla con barra', sets: 3, min: 6, max: 8, rest: 150}, {exercise: 'Press banca con barra', sets: 3, min: 6, max: 8, rest: 150}, {exercise: 'Remo sentado en polea', sets: 3, min: 10, max: 12, rest: 90}]},
  {name: 'Brazos y core', entries: [{exercise: 'Curl de bíceps con mancuernas', sets: 3, min: 10, max: 15, rest: 60}, {exercise: 'Extensión de tríceps en polea', sets: 3, min: 10, max: 15, rest: 60}, {exercise: 'Crunch con disco', sets: 3, min: 12, max: 12, rest: 60}]}];

function workout(rnd, slot, routines, {nullSets = false} = {}) {
  const ex = slot < 4 ? ORIGINAL[slot].ex.map(([n, s]) => [n, s]) : routines[slot - 4].entries.map(e => [e.exercise, e.sets]);
  const w = {ex: {}, sub53: {}};
  for (const [i, [n, sets]] of ex.entries()) {
    w.ex[n] = Array.from({length: sets}, (_, k) => {
      if (nullSets && (i + k) % 3 === 0) return {kg: null, reps: null, done: false}; // left blank in the form
      const s = {kg: r1(20 + rnd() * 60), reps: 5 + Math.floor(rnd() * 8), done: rnd() > 0.1};
      if (rnd() > 0.6) s.rir828 = Math.floor(rnd() * 4);
      return s;
    });
  }
  Object.assign(w, {cardioMin: rnd() > 0.5 ? String(10 + Math.floor(rnd() * 20)) : '', cardioSpeed: '', cardioIncline: '', cardioRPE: '', trainNotes: ''});
  w.effort43 = Object.fromEntries(Object.keys(w.ex).slice(0, 2).map(n => [n, {rir: Math.floor(rnd() * 3), technique: rnd() > 0.3}]));
  w.durationSec = 2400 + Math.floor(rnd() * 2400);
  return w;
}

function diary(seed, {start, days, foodsPerDay = 3, workEvery = 1, photoDays = [], bodyPhotoDays = [], photo = r => jpeg(r), full = false, edge = false}) {
  const rnd = prng(seed), d = {body: {}, diet: {}, work: {}, settings: {baseline: 86.4, height: 1.78}};
  if (full) d.settings.routines826 = CUSTOM_ROUTINES;
  let kg = 86, workouts = 0;
  for (let i = 0; i < days; i++) {
    const day = addDay(start, i), wd = new Date(day + 'T12:00:00Z').getUTCDay();
    kg -= 0.05 + (rnd() - 0.5) * 0.3;
    if (rnd() > 0.15) { // most days have a weigh-in; some carry the full Xiaomi composition
      const b = {weight: r1(kg)};
      if (rnd() > 0.4) Object.assign(b, {fat: r1(22 + rnd() * 3), muscle: r1(60 + rnd()), skeletal: r1(36 + rnd()), visceral: 9, water: r1(55 + rnd() * 2), protein: r1(17 + rnd()), bmr: 1720 + Math.floor(rnd() * 40), bmi: r1(kg / 1.78 ** 2), bone: 3.2, bodyAge: 34, bodyScore: 70 + Math.floor(rnd() * 10)});
      if (b.fat) b.fatMass = r1(b.weight * b.fat / 100);
      if (full && i % 7 === 0) Object.assign(b, {waist: r1(92 - i * 0.03), hip896: 101.5, chest896: 104, arm896: 36.5, thigh896: 58});
      b.photo = bodyPhotoDays.includes(i) ? photo(rnd) : '';
      d.body[day] = b;
    }
    if (rnd() > 0.1) {
      const r = {ad: pick(rnd, ['yes', 'yes', 'partial', 'no']), steps: String(4000 + Math.floor(rnd() * 9000)), energy: String(1 + Math.floor(rnd() * 5)), notes: '', sleep: String(6 + Math.floor(rnd() * 3)), recovery: String(1 + Math.floor(rnd() * 5))};
      if (foodsPerDay) r.foods52 = Array.from({length: foodsPerDay + Math.floor(rnd() * 2)}, () => food(rnd));
      if (rnd() > 0.5) r.water52 = 1500 + Math.floor(rnd() * 1500);
      if (full && rnd() > 0.7) r.checkin89 = {energy: 4, hunger: 2, rest: 3, stress: 2, soreness: 3};
      d.diet[day] = r;
    }
    const slot = SLOT_BY_WEEKDAY[wd];
    if (slot !== undefined && workouts % workEvery === 0) d.work[day + '_' + slot] = workout(rnd, slot, CUSTOM_ROUTINES);
    if (full && wd === 6 && i % 2 === 0) d.work[day + '_' + (4 + (i % 4 === 0 ? 0 : 1))] = workout(rnd, 4 + (i % 4 === 0 ? 0 : 1), CUSTOM_ROUTINES);
    if (slot !== undefined) workouts++;
    if (photoDays.includes(i)) for (const view of ['Frente', 'Perfil']) d.photos = {...d.photos, [day + '_' + view]: {date: day, view, img: photo(rnd)}};
  }
  if (full) {
    d.settings.favorites52 = [food(rnd, {fiber830: 2.5, barcode830: '7790000000017', origin830: 'Etiqueta'}), food(rnd), food(rnd)];
    d.settings.recipes52 = [{name: 'Bowl de pollo y arroz', servings: 2, ingredients: [food(rnd), food(rnd)]}, {name: 'Avena con yogur', servings: 1, ingredients: [food(rnd), food(rnd), food(rnd)]}, {name: 'Guiso de lentejas', servings: 4, ingredients: [food(rnd)]}];
    d.settings.exerciseLibrary104 = [{name: 'Hip thrust con barra', equipment: 'Gimnasio completo', part: 'lower', groups: ['Glúteos'], technique: 'Mentón adentro, pelvis en retroversión arriba.', unilateral: false}];
    d.settings.exercisePhotos104 = {'Press banca con barra': jpeg(rnd)};
    d.settings.schedule829 = [{from: '2026-11-23', to: '2026-11-25'}]; // Monday session moved to free Wednesday
    d.settings.programmes102 = [{id: 'prog-' + hex(rnd, 32), name: 'Bloque post Asia', start: '2027-03-15', end: '2027-05-31', objective: 'Hipertrofia', equipment: 'Gimnasio completo', minutes: 60, days: [{weekday: 2, slot: 4}, {weekday: 5, slot: 5}], cancelled: false}];
    d.settings.goals101 = {version: 1, primary: 'asia-2027', items: [{id: 'asia-2027', title: 'Asia 2027', kind: 'Peso corporal', target: '72 kg', motivation: '', start: '2026-11-16', deadline: '2027-03-08', status: 'Activa', closedOn: '', result: ''}, {id: 'goal-' + hex(rnd, 32), title: 'Dominadas estrictas', kind: 'Fuerza', target: '8 repeticiones', motivation: 'Sentirme fuerte', start: '2026-12-01', deadline: '', status: 'Activa', closedOn: '', result: ''}]};
    d.settings.profile100 = {version: 1, displayName: 'Usuario sintético', personalContext: 'Datos de prueba generados.', motivation: 'Viaje de prueba'};
    d.settings.nutrition103 = {version: 1, plans: [{id: 'nut-' + hex(rnd, 32), name: 'Déficit moderado', kind: 'Pérdida de grasa', created: '2026-11-20', review: '', calories: 2100, protein: 160, fat: 65, shares: [25, 35, 15, 25]}], history: []};
    d.diet['2026-11-30'] = {...d.diet['2026-11-30'], weeklyReview896: {priority: 'Mejorar el registro', note: 'Semana sintética de prueba.'}};
    d.journal96 = Object.fromEntries(Array.from({length: 15}, (_, i) => [addDay(start, i * 8), 'Nota del día ' + (i + 1) + ': entrenamiento y descanso ok.']));
  }
  if (edge) {
    const [a, b, c, e] = [0, 1, 2, 3].map(i => addDay(start, i));
    d.body = {[a]: {weight: 80}, [b]: {weight: 79.9, fat: 21.4, photo: null}, [c]: {weight: 79.75, photo: png(rnd)}}; // weight-only, null photo, PNG capture
    d.diet = {
      [a]: {notes: 'Comí asado 🥩 con amigos — ñandú, crème brûlée, 寿司, مرحبا, "comillas" y \\barras\\'},
      [b]: {ad: 'partial', steps: '', energy: '', notes: ''}, // all-empty strings as the form saves them
      [c]: {foods52: [{name: 'Café ☕', basis: 'Porción', kcal: 5, protein: 0.3, carbs: null, fat: null, source: 'manual'}, {name: 'Factura de dulce de leche', basis: '1 unidad', kcal: 320, protein: 5, carbs: null, fat: 14, source: 'label', fiber830: null, meal830: ''}]},
      [e]: {water52: 2000}};
    d.work = {
      [a + '_0']: workout(rnd, 0, [], {nullSets: true}), // blank kg/reps, done:false
      [c + '_1']: {ex: {'Sentadilla con barra': [{kg: 0, reps: 12, done: true}, {kg: null, reps: 10, done: false}], 'Dominadas': []}}, // minimal, no durationSec, empty set list
    };
    d.photos = {[c + '_Otra']: {date: c, view: 'Otra', img: png(rnd, 4, 4)}};
    d.journal96 = {[a]: '¡Primer día! 💪🇺🇾 — "probando" ünïcödé 日本語', [e]: 'x'};
    d.settings = {baseline: 80};
  }
  return d;
}

// ---- PRO gym (IndexedDB 'gym' module) built only through the real applyGym ----------------
function gymState(seed, sessions, start) {
  const rnd = prng(seed);
  let g = seedGym();
  g = applyGym(g, {type: 'routine', routine: {id: 'custom-push', name: 'Empuje propio', entries: [{id: 'cp-1', exerciseId: 'legacy-ex-1', sets: 3, reps: '6–8', rest: 150, group: ''}, {id: 'cp-2', exerciseId: 'legacy-ex-3', sets: 3, reps: '8–10', rest: 90, group: 'A'}, {id: 'cp-3', exerciseId: 'legacy-ex-5', sets: 3, reps: '12–15', rest: 60, group: 'A'}]}});
  g = applyGym(g, {type: 'plan', id: 'plan-1', date: addDay(start, sessions * 2 + 1), routineId: 'original-0'});
  for (let i = 0; i < sessions; i++) {
    const date = addDay(start, i * 2), t0 = Date.parse(date + 'T18:00:00Z'), routineId = i % 5 === 4 ? 'custom-push' : 'original-' + (i % 4);
    g = applyGym(g, {type: 'start', id: 'pro-' + (i + 1), routineId, date}, t0);
    if (i === 0) g = applyGym(g, {type: 'warmup', entryId: g.active.entries[0].id, target: 60, minimum: 20, step: 2.5}, t0 + 1000);
    let t = t0 + 60000;
    for (const e of g.active.entries) e.series.forEach((s, k) => { if (s.kind !== 'effective') return; t += 90000; g = applyGym(g, {type: 'set', entryId: e.id, index: k, values: {kg: r1(20 + rnd() * 60), reps: 6 + Math.floor(rnd() * 6), rir: rnd() > 0.5 ? 2 : null, done: rnd() > 0.15 || k === 0}}, t); });
    g = applyGym(g, {type: 'detail', entryId: g.active.entries[0].id, discomfort: i % 3 ? null : 2, note: i % 3 ? '' : 'Hombro algo cargado'}, t);
    g = applyGym(g, {type: 'finish'}, t + 60000);
    if (i === 1) g = applyGym(g, {type: 'watchLink', id: 'pro-2', watchId: 'watch-synthetic-0001'});
  }
  return g;
}

// ---- preferences module ('preferences', validate84) -------------------------------------
function preferences(seed, start, n) {
  const rnd = prng(seed), p = empty84();
  for (let i = 0; i < n; i++) { const [name, , kcal, protein, carbs, fat] = pick(rnd, FOODS); p.foods.push({id: 'f-' + (i + 1), day: addDay(start, i), meal: pick(rnd, ['Desayuno', 'Almuerzo', 'Cena']), name, source: 'Manual', kcal, protein, carbs, fat, fiber: null}); }
  p.measurements.push({id: 'm-1', day: start, kind: 'Cintura', cm: 92.5});
  p.reminders.push({id: 'r-1', day: start, time: '07:30', note: 'Pesarse en ayunas', done: false});
  p.legacyLibrary89 = [{id: 'v6lib-' + hex(rnd, 64), kind: 'favorite', archived: false, item: {name: 'Avena', basis: '60 g', source: 'manual', kcal: 228, protein: 8, carbs: 40, fat: 4}}];
  p.audit.push({at: Date.parse(start + 'T10:00:00Z'), action: 'upsert foods'});
  return p;
}

// ---- presentation + coach (localStorage keys copied verbatim by make844) -----------------
const layout = order => JSON.stringify({order, hidden: order.slice(-1), folded: order.slice(0, 1)});
const PRESENTATION = {
  'asia-theme-v4': 'dark:ocean',
  'asia-layout-v51': layout(['day', 'workout', 'weight', 'coach', 'backup']),
  'asia-layout-v541-diet': layout(['overview', 'daily', 'foods', 'photos']),
  'asia-layout-v541-training': JSON.stringify({order: ['work', 'strength', 'sessions'], hidden: [], folded: [], singleOpen: true}),
  'asia-layout-v541-health': null,
  'asia-layout-v541-progress54': layout(['overview', 'stats', 'photos']),
  'asia-layout-v822': JSON.stringify({metrics: {order: ['weight', 'steps', 'kcal'], hidden: ['water']}, shortcuts: {order: ['gym', 'diet', 'coach'], hidden: []}, compact: true})};
const COACH = {
  'asia-coach-v50': JSON.stringify({messages: [{role: 'user', text: '¿Cómo voy esta semana?', shared: true, memory: false}, {role: 'assistant', text: 'Respuesta sintética de prueba.', shared: true, memory: false}], weekly: {control: '2026-11-23', text: 'Resumen semanal sintético.'}, usage: [{day: '2026-11-24', input: 1200, output: 300}]}),
  'asia-coach-memory-v55': JSON.stringify([{id: 'mem-1', category: 'Preferencia', text: 'Prefiere entrenar de tarde.', day: '2026-11-20', health: false}]),
  'asia-chat-v4': JSON.stringify([{role: 'user', text: 'Hola'}, {role: 'assistant', text: 'Hola, respuesta sintética.'}]),
  'asia-weekly-ai-v4': JSON.stringify({control: '2026-11-23', at: '2026-11-24', text: 'Semana sintética.'})};

// ---- fixtures --------------------------------------------------------------------------
const FIXTURES = {
  empty: {pass: 'fixture-empty-passphrase', legacy: () => ({body: {}, diet: {}, work: {}})},
  small: {pass: 'fixture-small-passphrase', legacy: () => diary(11, {start: '2026-11-16', days: 30, foodsPerDay: 2, workEvery: 2, photoDays: [3]})},
  full: {pass: 'fixture-full-passphrase-ñ', legacy: () => diary(22, {start: '2026-11-16', days: 120, foodsPerDay: 3, photoDays: [0, 60, 119], bodyPhotoDays: [10, 70], full: true}),
    storage: {...PRESENTATION, ...COACH}, gym: () => gymState(23, 30, '2026-11-17'), prefs: () => preferences(24, '2026-11-16', 25)},
  'photos-heavy': {pass: 'fixture-photos-heavy-passphrase', legacy: () => diary(33, {start: '2026-11-16', days: 20, foodsPerDay: 1, workEvery: 3, photoDays: [0, 9, 19], bodyPhotoDays: [1, 2], photo: r => jpeg(r, 150_000)})},
  edge: {pass: 'fixture-edge passphrase ✓', legacy: () => diary(44, {start: '2026-11-23', days: 0, edge: true}), storage: {'asia-theme-v4': 'light', 'asia-chat-v4': '[]'}, gym: () => seedGym()},
};

function counts(p) {
  const L = p.legacy, sets = Object.values(L.work).flatMap(w => Object.values(w.ex)).flat();
  return {
    bodyDays: Object.keys(L.body).length,
    weights: Object.values(L.body).filter(b => typeof b.weight === 'number').length,
    dietDays: Object.keys(L.diet).length,
    foodEntries: Object.values(L.diet).reduce((n, r) => n + (r.foods52?.length || 0), 0),
    workoutSessions: Object.keys(L.work).length,
    workoutSets: sets.length,
    workoutSetsDone: sets.filter(s => s.done === true).length,
    photosLegacy: Object.keys(L.photos || {}).length,
    photosBody: Object.values(L.body).filter(b => b.photo).length,
    gymSessions: p.gym.sessions.length,
    gymRoutines: p.gym.routines.length,
    customRoutines: L.settings?.routines826?.length || 0,
    recipes: L.settings?.recipes52?.length || 0,
    favorites: L.settings?.favorites52?.length || 0,
    journalEntries: Object.keys(L.journal96 || {}).length,
    prefsFoods: p.preferences.foods.length,
    coachKeys: Object.values(p.coach844).filter(v => v !== null).length,
    presentationKeys: Object.values(p.presentation844).filter(v => v !== null).length,
  };
}

async function build(name, f) {
  const legacy = f.legacy(), kv = {'asia2027-v1': JSON.stringify(legacy), ...(f.storage || {})};
  const storage = {getItem: k => (Object.hasOwn(kv, k) ? kv[k] : null)};
  const pair = {preferences: f.prefs ? {revision: 3, payload: f.prefs()} : {revision: 0, payload: {}}, gym: f.gym ? {revision: 7, payload: f.gym()} : {revision: 0, payload: {}}};
  const envelope = await make844(storage, {readPair: async () => structuredClone(pair)}, f.pass); // real V10.6 writer
  const payload = await read844(envelope, f.pass); // real V10.6 reader: decrypt + sha256 + every validator
  return {envelope, entry: {file: name + '.json', passphrase: f.pass, inspectLegacy88: inspectLegacy88(payload.legacy), counts: counts(payload)}};
}

mkdirSync(OUT, {recursive: true});
const manifest = {note: 'Synthetic data only. Generated by make.mjs with the V10.6 make844/read844.', fixtures: {}};
for (const [name, f] of Object.entries(FIXTURES)) {
  const {envelope, entry} = await build(name, f);
  writeFileSync(new URL(name + '.json', OUT), JSON.stringify(envelope));
  manifest.fixtures[name] = entry;
  if (name === 'small') { // corrupt.json: valid envelope, one ciphertext byte flipped -> AES-GCM auth failure
    const c = Buffer.from(envelope.cipher, 'base64'); c[Math.floor(c.length / 2)] ^= 0x01;
    writeFileSync(new URL('corrupt.json', OUT), JSON.stringify({...envelope, cipher: c.toString('base64')}));
    manifest.corrupt = {file: 'corrupt.json', passphrase: f.pass, expect: 'decrypt fails (OperationError)'};
  }
  console.log(name, JSON.stringify(entry.counts));
}
writeFileSync(new URL('manifest.json', OUT), JSON.stringify(manifest, null, 2) + '\n');
