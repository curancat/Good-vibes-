/* Probe v13 (v11.0.0 · etapa 1) — RELÓGIO DE BOLSO: a base
   forja por código (conferida pelas regras), registro de unicidade, mostrador,
   energia 10 (+10 por hora), idade 20→60 (1 ano por minuto só com o app aberto),
   Rejuvenescer grátis, perda de tudo aos 60 e entrega do Relógio.

   O código do dono NÃO fica no repositório. Para testar a forja com o código
   certo, o probe lê de OBV_FORGE_CODE, de OBV_FORGE_CODE_FILE ou do arquivo
   local /home/user/codigo-da-forja.txt. Sem ele, a parte do app é pulada. */
import { JSDOM } from 'jsdom';
import { readFileSync, existsSync } from 'fs';
import assert from 'assert';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(`${root}/index.html`, 'utf8');
let js = readFileSync(`${root}/js/app.js`, 'utf8');
const rules = readFileSync(`${root}/firestore.rules`, 'utf8');
const css = readFileSync(`${root}/css/style.css`, 'utf8');
const sw = readFileSync(`${root}/sw.js`, 'utf8');

const codeFile = process.env.OBV_FORGE_CODE_FILE || '/home/user/codigo-da-forja.txt';
const FORGE_CODE = (process.env.OBV_FORGE_CODE || (existsSync(codeFile) ? (readFileSync(codeFile, 'utf8').match(/[a-z0-9]{5}(?:-[a-z0-9]{5}){3}/i) || [''])[0] : '')).trim();
const sha = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
const normCode = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const hashInRules = (rules.match(/codeHash == '([0-9a-f]{64})'/) || [])[1] || '';

// ---------- Firestore de mentira (em memória) ----------
// Obs.: em código avaliado com eval, só declarações de FUNÇÃO ficam globais
// (let/const ficam no escopo do eval). Por isso o teste só chama funções.
const W = 'arma_relogio_de_bolso';
const store = { users: {}, gifts: {}, market: {}, arena_matches: {}, oblivion_weapons: {}, posts: {}, chats_global: {} };
let rulesPublished = false;   // regras v6.0.0 publicadas? (sem elas, o registro não existe para o app)
const tms = (ms) => ({ toMillis: () => Date.now() + ms });
js = js
  .replace(/import \{ initializeApp \}[^;]+;/, `const initializeApp = () => ({});`)
  .replace(/import \{ getAuth[^;]+;/, `const getAuth = () => ({});
const signInWithEmailAndPassword = async () => { throw new Error('stub'); };
const createUserWithEmailAndPassword = async () => ({ user: { uid: 'u123' } });
const signOut = async () => {};
const onAuthStateChanged = (auth, cb) => { globalThis.__authCb = cb; };
const deleteUser = async () => {};
const updatePassword = async () => {};
const sendPasswordResetEmail = async () => {};`)
  .replace(/import \{ getFirestore[^;]+;/, `const getFirestore = () => ({});
const collection = (db, col) => ({ col });
const doc = (db, col, id) => (typeof db === 'object' && db.col ? { col: db.col, id: id || 'id' + (++globalThis.__seq) } : { col, id: id || 'id' + (++globalThis.__seq) });   // doc(collection(db, 'x')) = documento novo; doc(db, 'x', id) = documento existente
const docsOf = (col) => Object.entries(globalThis.__store[col] || {}).map(([id, d]) => ({ id, data: () => d, ref: { col, id } }));
const snapOf = (ref) => { const d = globalThis.__store[ref.col]?.[ref.id]; return { exists: () => d !== undefined, data: () => d, id: ref.id, ref }; };
const deny = () => { throw new Error('Missing or insufficient permissions.'); };
/* miniatura das regras v6.0.0 (oblivion_weapons e gifts) */
const ALLOWED = ['holder', 'holderName', 'forgedAt', 'codeHash'];
const GIFT_KEYS = ['from', 'fromName', 'to', 'status', 'createdAt', 'gold', 'materialId', 'materialQty', 'type', 'jobId', 'marketId'];
const checkWeapons = (op, ref, patch) => {
  if (!globalThis.__rulesPublished) deny();
  const cur = globalThis.__store.oblivion_weapons[ref.id];
  const uid = globalThis.__uid;
  if (op === 'create') {
    if (cur !== undefined) deny();
    if (patch.holder !== uid || typeof patch.holderName !== 'string' || patch.codeHash !== globalThis.__hash || Object.keys(patch).some((k) => !ALLOWED.includes(k))) deny();
    return;
  }
  if (cur === undefined) deny();
  const merged = { ...cur, ...patch };
  const forge = cur.holder === '' && merged.holder === uid && typeof merged.holderName === 'string' && merged.codeHash === globalThis.__hash && Object.keys(merged).every((k) => ALLOWED.includes(k));
  const move = cur.holder === uid && typeof merged.holder === 'string' && merged.holder !== uid && typeof merged.holderName === 'string' && Object.keys(patch).every((k) => k === 'holder' || k === 'holderName');
  if (!forge && !move) deny();
};
const checkGift = (d) => {
  if (d.from !== globalThis.__uid || d.to === globalThis.__uid || d.status !== 'pending') deny();
  if (Object.keys(d).some((k) => !GIFT_KEYS.includes(k))) deny();
  if (!(typeof d.gold === 'number' || typeof d.materialId === 'string')) deny();
  if (d.materialId === 'arma_relogio_de_bolso' && (globalThis.__store.oblivion_weapons.arma_relogio_de_bolso || {}).holder !== globalThis.__uid) deny();
};
const emitRegistry = () => { for (const l of globalThis.__regListeners.slice()) { if (!globalThis.__rulesPublished) { if (l.err) l.err(new Error('Missing or insufficient permissions.')); } else l.cb(snapOf(l.ref)); } };
globalThis.__emitRegistry = emitRegistry;
const getDoc = async (ref) => {
  if (ref.col === 'oblivion_weapons' && !globalThis.__rulesPublished) deny();
  return snapOf(ref);
};
const getDocs = async (q) => {
  let docs = docsOf(q.col);
  for (const f of q.filters) docs = docs.filter((x) => x.data()[f[0]] === f[2]);
  return { empty: docs.length === 0, docs, size: docs.length, forEach: (fn) => docs.forEach(fn) };
};
const addDoc = async (colRef, data) => {
  if (colRef.col === 'gifts') checkGift(data);
  const id = 'id' + (++globalThis.__seq); const m = globalThis.__store[colRef.col] = globalThis.__store[colRef.col] || {}; m[id] = { ...data }; return { id };
};
const checkGiftUpdate = (ref, patch) => {   // só o destinatário marca como 'claimed'
  const cur = globalThis.__store.gifts[ref.id];
  if (!cur || cur.to !== globalThis.__uid) deny();
  if (Object.keys(patch).some((k) => k !== 'status' && k !== 'claimedAt') || patch.status !== 'claimed') deny();
};
const setDoc = async (ref, patch) => {
  if (ref.col === 'oblivion_weapons') { checkWeapons(globalThis.__store[ref.col][ref.id] === undefined ? 'create' : 'update', ref, patch); setTimeout(emitRegistry, 0); }
  if (ref.col === 'gifts') { if (globalThis.__store.gifts[ref.id] === undefined) checkGift(patch); else checkGiftUpdate(ref, patch); }
  const m = globalThis.__store[ref.col] = globalThis.__store[ref.col] || {}; m[ref.id] = { ...(m[ref.id] || {}), ...patch };
};
const updateDoc = async (ref, patch) => {
  if (ref.col === 'oblivion_weapons') { checkWeapons('update', ref, patch); setTimeout(emitRegistry, 0); }
  const m = globalThis.__store[ref.col] = globalThis.__store[ref.col] || {}; m[ref.id] = { ...(m[ref.id] || {}), ...patch };
};
const deleteDoc = async (ref) => { const m = globalThis.__store[ref.col]; if (m) delete m[ref.id]; };
const query = (colRef, ...rest) => ({ col: colRef.col, filters: rest.filter((r) => Array.isArray(r)) });
const where = (f, op, v) => [f, op, v];
const orderBy = () => ({});
const limit = (n) => ({ limit: n });
const feedSnap = () => { const docs = docsOf('posts').sort((a, b) => (b.data().timestamp?.toMillis?.() || 0) - (a.data().timestamp?.toMillis?.() || 0)); return { docs, empty: docs.length === 0, docChanges: () => [] }; };
const onSnapshot = (q, cb, err) => {
  if (q.col === 'posts') setTimeout(() => cb(feedSnap()), 0);
  if (q.col === 'oblivion_weapons') {
    const l = { ref: q, cb, err };
    globalThis.__regListeners.push(l);
    setTimeout(emitRegistry, 0);
    return () => { const i = globalThis.__regListeners.indexOf(l); if (i >= 0) globalThis.__regListeners.splice(i, 1); };
  }
  return () => {};
};
const serverTimestamp = () => ({ toMillis: () => Date.now() });
const increment = (n) => n;
const runTransaction = async (db, fn) => fn({ get: async (ref) => snapOf(ref), set: async (ref, patch) => setDoc(ref, patch), update: async (ref, patch) => updateDoc(ref, patch) });`);

const dom = new JSDOM(html, { url: 'https://good-vibes.example/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
window.CryptoJS = { AES: { encrypt: (t) => `enc(${t})`, decrypt: () => ({ toString: () => 'x' }) }, enc: { Utf8: 'utf8' } };
window.scrollTo = () => {};
window.Element.prototype.scrollIntoView = () => {};
Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { get() { return 100; } });
window.addEventListener('error', (e) => console.error('WINDOW ERROR:', e.message));
window.__store = store;
window.__seq = 0;
window.__uid = 'u123';
window.__hash = hashInRules;
window.__regListeners = [];
// Relógio de verdade: o app cria um intervalo de 1 s. Aqui nenhum intervalo roda
// sozinho — o teste avança o relógio e chama oblivionTickOnce().
let clock = Date.now();
window.Date.now = () => clock;
window.__intervals = [];
window.__intSeq = 0;
window.setInterval = (fn, ms) => { const id = ++window.__intSeq; window.__intervals.push({ id, fn, ms }); return id; };
window.clearInterval = (id) => { const i = window.__intervals.findIndex((x) => x.id === id); if (i >= 0) window.__intervals.splice(i, 1); };
let vis = 'visible';
Object.defineProperty(window.document, 'visibilityState', { configurable: true, get: () => vis });
window.Math.random = () => 0.5;   // determinístico
Object.defineProperty(window, '__rulesPublished', { get: () => rulesPublished });

try {
  window.eval(readFileSync(`${root}/js/economy-data.js`, 'utf8'));
  window.eval(readFileSync(`${root}/js/oblivion-data.js`, 'utf8'));
  window.eval(readFileSync(`${root}/js/kitchen-data.js`, 'utf8'));
  window.eval(js);
  console.log('✓ app.js executou sem lançar exceção');
} catch (e) { console.error('✗ app.js lançou:', e); process.exit(1); }

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => [...window.document.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (code) => window.eval(code);
const me = () => store.users.u123;
const obv = () => me().oblivion;
const reg = () => store.oblivion_weapons[W];
const MIN = 60 * 1000;
const reload = () => ev('reloadEconomyFromServer()');
const setObv = async (patch) => { me().oblivion = { ...me().oblivion, ...patch }; await reload(); };
const setEco = async (patch) => { Object.assign(me(), patch); await reload(); };
const tick = () => ev('oblivionTickOnce()');
const runSeconds = async (n) => { for (let i = 0; i < n; i++) { clock += 1000; await tick(); } };
const toasts = () => $$('#toast-container .toast-text').map((t) => t.textContent);
const clearToasts = () => { $('#toast-container').innerHTML = ''; };
const icon = () => $('#app-grid [data-open-app="oblivion"]');
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const login = async (uid) => { window.__uid = uid; ev(`globalThis.__authCb && globalThis.__authCb({ uid: "${uid}", metadata: { creationTime: "2025-01-01T00:00:00Z" } })`); await sleep(500); };
const logout = async () => { ev('globalThis.__authCb(null)'); await sleep(120); $('#unlock-btn').click(); await sleep(50); };

// =====================================================================
// 1) DADOS PUROS: as regras do Relógio
// =====================================================================
const data = ev(`(() => {
  const O = window.GV_OBLIVION;
  const out = {};
  out.version = O.VERSION;
  out.hours = O.MECHANISMS.map((m) => m.hour).sort((a, b) => a - b);
  out.bad = O.MECHANISMS.filter((m) => !m.name || !m.text || !(m.cost >= 0) || typeof m.target !== 'boolean' || !m.who || !m.undo).map((m) => m.hour);
  out.names = O.MECHANISMS.map((m) => m.name);
  out.costs = Object.fromEntries(O.MECHANISMS.map((m) => [m.hour, m.cost]));
  out.targets = O.MECHANISMS.filter((m) => m.target).map((m) => m.hour);
  out.undo = Object.fromEntries(O.MECHANISMS.map((m) => [m.hour, m.undo]));
  out.lendable = O.LENDABLE_HOURS;
  out.consts = [O.ENERGY_MAX, O.ENERGY_REGEN_MS, O.AGE_START, O.AGE_LIMIT, O.AGE_MS, O.AGE_WARN, O.AGE_DANGER, O.REJUVENATE_YEARS, O.EYES_MS, O.PAUSE_MS, O.MACHINE_MS, O.REPLICA_MS, O.PIRACY_MAX];
  out.unique = [O.isUnique(O.WEAPON_ID), O.isUnique('madeira')];
  const f = O.freshState('u1', 'Ana', 1000);
  out.fresh = { v: f.v, age: f.age, energy: f.energy, holder: f.holder, name: f.holderName };
  out.normV10 = O.normalizeState({ v: 1, age: 49, energy: 12, cycles: 3, mech: { 1: {} }, wounds: [] }, 'u2', 'Bia', 500);
  out.norm = (() => { const n = O.normalizeState({ v: 2, age: 99, energy: 999, energyAt: 1e15, ageAt: 1e15, since: -5 }, 'u2', 'Bia', 500); return [n.age, n.energy, n.energyAt, n.ageAt, n.since, n.holder, n.holderName]; })();
  out.normGarbage = [O.normalizeState(null, 'u2', 'Bia', 5).age, O.normalizeState('x', 'u2', 'Bia', 5).age, O.normalizeState({ v: 2, age: 'x', energy: 'y' }, 'u2', 'Bia', 5).age];
  // energia: +1 a cada 6 min, teto 10
  const e = (energy, dt) => O.energyNow({ energy, energyAt: 1000 }, 1000 + dt);
  out.regen = [e(3, 0).energy, e(3, 6 * 60000 - 1).energy, e(3, 6 * 60000).energy, e(3, 6 * 60000).energyAt, e(3, 36 * 60000).energy, e(3, 36 * 60000).energyAt, e(10, 0).energyAt, e(0, 3600000).energy];
  const s = { ...f, energy: 3, energyAt: 1000 };
  out.refresh = (() => { const v = O.refreshEnergy(s, 1000 + 12 * 60000); return [v, s.energy, s.energyAt]; })();
  out.can = [O.canUse({ ...f, energy: 3 }, 1, 1000).code, O.canUse({ ...f, energy: 3 }, 2, 1000).code, O.canUse({ ...f, energy: 3 }, 12, 1000).code, O.canUse({ ...f }, 12, 1000, { markOpen: true }).code, O.canUse({ ...f, age: 60 }, 12, 1000).code, O.canUse(null, 1, 1000).code, O.canUse(f, 13, 1000).code];
  out.spend = (() => { const x = { ...f, energy: 6, energyAt: 1000 }; return [O.spend(x, 1, 1000), x.energy, O.spend(x, 1, 1000), x.energy, O.spend(x, 4, 1000), x.energy, O.spend(x, 12, 1000), x.energy, O.spend(x, 11, 1000), x.energy]; })();
  // idade: 1 ano por minuto; teto 60; o tempo com o app fechado não conta
  const a = O.freshState('u1', 'Ana', 0);
  out.age = [O.ageTick(a, 59000), a.age, O.ageTick(a, 60000), a.age, a.ageAt, O.ageTick(a, 60000 + 125000), a.age, a.ageAt];
  out.ageCap = (() => { const c = { ...f, age: 59, ageAt: 0 }; const y = O.ageTick(c, 10 * 60000); return [y, c.age]; })();
  out.reopen = (() => { const c = { ...f, age: 30, ageAt: 0 }; O.reopenClock(c, 5000); return [c.ageAt, O.ageTick(c, 59000), c.age]; })();
  out.rej = [O.rejuvenate({ ...f, age: 59 }), O.rejuvenate({ ...f, age: 25 }), O.rejuvenate({ ...f }), O.rejuvenate({ ...f, age: 59 })];
  out.young = [O.isYoung({ age: 59 }), O.isYoung({ age: 60 }), O.yearsLeft({ age: 59 }), O.yearsLeft({ age: 60 })];
  // ponteiros
  out.hand = [O.hourHandAngle({ ...f, energy: 10 }, 1000), O.hourHandAngle({ ...f, energy: 5 }, 1000), O.hourHandAngle({ ...f, energy: 0 }, 1000)];
  out.turn = [O.turnProgress({ ...f, ageAt: 1000 }, 1000), O.turnProgress({ ...f, ageAt: 1000 }, 1000 + 30000), O.turnProgress({ ...f, ageAt: 1000 }, 1000 + 60000)];
  // código da forja
  out.normCode = [O.normForgeCode(' AB-cd 12\\n'), O.normForgeCode(''), O.normForgeCode('OLÁ-ÇÃÕ')];
  out.shaIn = ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'olá çãõ 🕛', 'jOBTsVBCK2pnEY7c-G5v', 'x'.repeat(1000)];
  out.sha = out.shaIn.map((t) => O.sha256Hex(t));
  return out;
})()`);
assert.equal(data.version, '11.0.0', 'versão dos dados');
assert.deepEqual(data.hours, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'um poder por hora do mostrador');
assert.deepEqual(data.bad, [], 'toda hora tem nome, texto, custo, alvo e volta');
assert.deepEqual(data.names, ['Impostor', 'Olhos em você', 'Repassar', 'Chantagem', 'Pausa', 'Ilusão', 'Pirataria', 'Teletransporte', 'Mecanismo', 'Réplica', 'Comunicação', 'Rejuvenescer'], 'os nomes das 12 horas');
assert.deepEqual(data.costs, { 1: 6, 2: 2, 3: 4, 4: 3, 5: 6, 6: 3, 7: 3, 8: 5, 9: 5, 10: 4, 11: 1, 12: 0 }, 'custos da tabela');
assert.deepEqual(data.targets, [1, 2, 3, 4, 6, 7, 8, 11], 'as horas que pedem uma pessoa');
assert.deepEqual(data.undo, { 1: 'holder', 2: 'holder', 3: 'holder', 4: 'holder', 5: 'self', 6: 'holder', 7: 'none', 8: 'none', 9: 'self', 10: 'self', 11: 'holder', 12: 'none' }, 'como cada hora termina');
assert.deepEqual(data.lendable, [2, 4, 6, 7, 8, 9, 10, 11], 'as horas que o Repassar pode emprestar');
assert.deepEqual(data.consts, [10, 360000, 20, 60, 60000, 50, 58, 8, 2 * 3600000, 300000, 6 * 3600000, 3600000, 3], 'energia 10 (+1 a cada 6 min); idade 20→60; durações');
assert.deepEqual(data.unique, [true, false], 'só o Relógio é item único');
assert.deepEqual(data.fresh, { v: 2, age: 20, energy: 10, holder: 'u1', name: 'Ana' }, 'relógio novo: 20 anos, 10 de energia');
assert.deepEqual(data.normV10, ev(`window.GV_OBLIVION.freshState('u2', 'Bia', 500)`), 'estado da v10 vira relógio novo (20 anos)');
assert.deepEqual(data.norm, [60, 10, 500, 500, 0, 'u2', 'Bia'], 'normalização: limites e datas no passado');
assert.deepEqual(data.normGarbage, [20, 20, 20], 'estado inválido vira relógio novo');
assert.deepEqual(data.regen, [3, 3, 4, 361000, 9, 2161000, 1000, 10], 'energia: +1 a cada 6 min, teto 10 (10 por hora)');
assert.deepEqual(data.refresh, [5, 5, 721000], 'regeneração aplicada no estado');
assert.deepEqual(data.can, ['energy', 'ok', 'ok', 'blocked', 'old', 'noClock', 'unknown'], 'regras de uso: sem energia, marca aberta, 60 anos');
assert.deepEqual(data.spend, [true, 0, false, 0, false, 0, true, 0, false, 0], 'gastar: cobra o custo, não cobra sem energia, grátis não gasta');
assert.deepEqual(data.age, [0, 20, 1, 21, 60000, 2, 23, 180000], 'idade: 1 ano por minuto, sem perder segundos');
assert.deepEqual(data.ageCap, [10, 60], 'a idade não passa dos 60');
assert.deepEqual(data.reopen, [5000, 0, 30], 'reabrir: o tempo parado não conta');
assert.deepEqual(data.rej, [8, 5, 0, 8], 'Rejuvenescer: 8 anos a menos, mínimo 20');
assert.deepEqual(data.young, [true, false, 1, 0], 'jovem enquanto não chega aos 60');
assert.deepEqual(data.hand, [0, 180, 360], 'ponteiro das horas = energia gasta');
assert.deepEqual(data.turn, [0, 0.5, 0], 'ponteiro dos segundos = o ano que está passando');
assert.deepEqual(data.normCode, ['abcd12', '', 'ol'], 'código normalizado: só letras e números, minúsculas');
assert.deepEqual(data.sha, data.shaIn.map(sha), 'SHA-256 em JS puro bate com o do Node');
console.log('✓ dados: as 12 horas, custos, energia 10 (+10/h), idade 20→60, Rejuvenescer e código da forja');

// =====================================================================
// 2) ESTÁTICO: o app e as regras têm o que precisam (e nada da v10)
// =====================================================================
assert.ok(html.includes('<script src="js/oblivion-data.js"></script>'), 'index.html carrega os dados do Relógio');
assert.ok(html.includes('id="app-oblivion"') && html.includes('id="oblivion-popup"'), 'app e modal no HTML');
assert.ok(!html.includes('obv-hit-banner'), 'o aviso de golpe da v10 saiu do HTML');
assert.ok(sw.includes("'./js/oblivion-data.js'") && sw.includes('good-vibes-v11.0.0'), 'service worker: v11 e o arquivo de dados');
assert.ok(css.includes('.tile-oblivion') && css.includes('.obv-picked') && css.includes('.obv-pips') && css.includes('.obv-stat.danger'), 'CSS do Relógio novo');
assert.ok(!css.includes('#obv-penumbra') && !css.includes('.post-obv-tag') && !css.includes('.obv-hit-banner'), 'CSS da v10 saiu');
assert.ok(js.includes("const APP_VERSION = '11.0.0'"), 'versão do app');
const gone = ['oblivionApplyPayload', 'obvApplyHit', 'oblivionRegistryMove', 'oblivionReceiveFrom', 'obvOrderFeed', 'obvPenumbraSync', 'obvHitBannerSync', 'obvConsume', 'normalizeObvHit', 'obvShuffle', 'oblivionCheckLosses', 'obvSenderHoldsWeapon', 'obvPayloadKind', 'oblivionHasWeapon', 'obvSalePct', 'obvBalbucioNow', 'obvDoubleJobNow', 'oblivionArmedNow', 'obvClockNow', 'obvVeilAt', 'oblivionMutedNow', 'OBV.scramble', "buffValue('oblivion_luz')", 'FRAGMENTADO_MODES', 'HIT_TTL_MS', 'obvTraces', 'oblivionLoadCards'];
assert.deepEqual(gone.filter((k) => js.includes(k)), [], 'nenhum resto da v10 no app');
assert.ok(rules.includes('v6.0.0') && /match \/oblivion_weapons\/\{weaponId\}/.test(rules), 'regras v6.0.0: registro de unicidade');
const weaponsRule = rules.slice(rules.indexOf('match /oblivion_weapons/{weaponId}'), rules.indexOf('match /inbox/{notifId}'));
assert.equal((weaponsRule.match(/codeHash == '([0-9a-f]{64})'/g) || []).length, 2, 'regras: a forja confere o resumo do código (criar e forjar de novo)');
assert.ok(weaponsRule.includes("resource.data.holder == ''") && weaponsRule.includes("hasOnly(['holder', 'holderName', 'forgedAt', 'codeHash'])"), 'regras: Relógio guardado pode ser forjado de novo; nada além dos 4 campos');
assert.ok(weaponsRule.includes('allow delete: if false;'), 'regras: o registro não pode ser apagado');
assert.ok(rules.includes("request.resource.data.materialId != 'arma_relogio_de_bolso'"), 'regras: só o portador presenteia o Relógio');
if (FORGE_CODE) {
  assert.equal(hashInRules, sha(normCode(FORGE_CODE)), 'o resumo nas regras é o do código do dono');
  assert.ok(!js.includes(FORGE_CODE) && !rules.toLowerCase().includes(FORGE_CODE.toLowerCase()), 'o código do dono não está no app nem nas regras');
}
console.log('✓ estático: HTML, CSS, service worker e regras v6.0.0; nenhum resto da v10');

// =====================================================================
// 3) SEM O REGISTRO: o app não existe
// =====================================================================
store.users.u123 = { gold: 5000, name: 'Ana' };
store.users.u999 = { name: 'Bia' };
store.posts = {
  p1: { userId: 'other', authorName: 'Bia', text: 'post da bia', timestamp: tms(-30 * MIN), likes: 0, dislikes: 0 },
  p2: { userId: 'u123', authorName: 'Ana', text: 'post da ana', timestamp: tms(-20 * MIN), likes: 3, dislikes: 0 },
  p3: { userId: 'other', authorName: 'Bia', text: 'outro post da bia', timestamp: tms(-10 * MIN), likes: 0, dislikes: 0 }
};
$('#unlock-btn').click();
await sleep(50);
await login('u123');
assert.ok($('#home-screen').classList.contains('active'), 'home visível');
assert.equal(icon(), null, 'sem o registro: nenhum ícone na grade');
ev('openApp("oblivion")');
await sleep(50);
assert.ok(!$('#app-oblivion').classList.contains('active'), 'sem o registro: o app não abre');
assert.ok(toasts().some((t) => t.includes('não está com você')), 'avisa que o Relógio não está com você');
await tick();
const forge = async (code) => { $('#oblivion-code').value = code; $('#oblivion-forge-btn').click(); await sleep(250); return $('#oblivion-forge-msg').textContent; };
assert.ok((await forge(FORGE_CODE || 'qualquer')).includes('regras novas (v6.0.0)'), 'regras não publicadas: a forja não acontece');
assert.deepEqual(store.oblivion_weapons, {}, 'nenhum registro criado');
console.log('✓ sem o registro (regras não publicadas): sem ícone, sem app, sem forja');

if (!FORGE_CODE) {
  console.log('↷ etapas 4 a 10 puladas: o código do dono não está neste ambiente (OBV_FORGE_CODE ou OBV_FORGE_CODE_FILE)');
} else {
  // =====================================================================
  // 4) FORJA: só o dono, pelo código, e só uma vez
  // =====================================================================
  rulesPublished = true;
  window.__emitRegistry();
  await sleep(80);
  assert.equal(icon(), null, 'regras publicadas, registro vazio: ainda sem ícone');
  assert.ok((await forge('errado-errado-errado-errado')).includes('O código não passou'), 'código errado não forja');
  assert.deepEqual(store.oblivion_weapons, {}, 'nenhum registro com código errado');
  assert.equal(me().inv?.[W] || 0, 0, 'nada no baú');
  assert.equal(icon(), null, 'sem ícone');
  const msg = await forge(FORGE_CODE);
  assert.ok(msg.includes('forjado'), `código certo forja (${msg})`);
  assert.deepEqual(Object.keys(reg()).sort(), ['codeHash', 'forgedAt', 'holder', 'holderName'], 'registro com exatamente os 4 campos');
  assert.deepEqual([reg().holder, reg().holderName, reg().codeHash], ['u123', 'Ana', hashInRules], 'registro: portador, nome e resumo do código');
  const dump = JSON.stringify(store).toLowerCase();
  assert.ok(!dump.includes(FORGE_CODE.toLowerCase()) && !dump.includes(normCode(FORGE_CODE)), 'o código em si não foi parar em lugar nenhum do banco');
  assert.equal(me().inv[W], 1, '1 Relógio de Bolso no baú');
  assert.deepEqual([obv().v, obv().holder, obv().age, obv().energy], [2, 'u123', 20, 10], 'relógio novo: 20 anos, 10 de energia');
  assert.ok(icon(), 'o app Relógio apareceu na grade');
  assert.ok((await forge(FORGE_CODE)).includes('já está com você'), 'forjar de novo não duplica');
  assert.equal(me().inv[W], 1, 'continua 1');
  console.log('✓ forja: código do dono (só o resumo vai ao banco), item único, o app só aparece para o portador');

  // =====================================================================
  // 5) MOSTRADOR: arrastar seleciona, confirmar executa
  // =====================================================================
  click(icon());
  await sleep(250);
  assert.ok($('#app-oblivion').classList.contains('active'), 'app Relógio aberto');
  assert.ok($('#obv-dial') && $('#obv-hand-h') && $('#obv-hand-m') && $('#obv-hand-s') && $('#obv-center'), 'mostrador com 3 ponteiros e centro');
  assert.deepEqual([$('#obv-age').textContent, $('#obv-energy').textContent], ['20', '10'], 'painel: 20 anos, 10 de energia');
  assert.equal($$('#obv-panels .obv-row').length, 12, 'as 12 horas na lista');
  assert.equal($$('#obv-panels .obv-row-off').length, 11, 'só a 12h está construída na etapa 1');
  assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(0.0 100 100)', 'ponteiro das horas em 12 (energia cheia)');
  const fire = (type, x, y) => { $('#obv-dial').dispatchEvent(new window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); };
  const hand = () => $('#obv-hand-m').getAttribute('transform');
  fire('pointerdown', 100, 0); fire('pointermove', 100, 1);
  assert.equal(hand(), 'rotate(90.0 100 100)', 'arrastar o ponteiro dos minutos até as 3h');
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'arrastar não abre nada sozinho');
  fire('pointerup', 100, 0);
  await sleep(200);
  assert.ok($('#oblivion-popup').classList.contains('active'), 'soltar abre o aviso da hora');
  assert.equal($('#obv-pop-title').textContent, '3h — Repassar', 'aviso do Repassar');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 4 de energia · você tem 10'), 'aviso mostra o custo');
  assert.equal($('#obv-pop-ok').disabled, true, 'hora ainda não construída: confirmar desativado');
  $('#obv-pop-ok').click();
  await sleep(100);
  assert.equal(obv().energy, 10, 'nada foi gasto');
  assert.ok($('#oblivion-popup').classList.contains('active'), 'o aviso continua aberto');
  $('#oblivion-popup .close-modal').click();
  await sleep(50);
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'aviso fechado no X');
  clearToasts();
  await ev('oblivionUse(3, {})');
  assert.equal(obv().energy, 10, 'hora não construída não gasta energia');
  assert.ok(toasts().some((t) => t.includes('ainda não foi construída')), 'avisa que a hora ainda não foi construída');
  click($('#obv-panels [data-obv-use="12"]'));
  await sleep(200);
  assert.equal($('#obv-pop-title').textContent, '12h — Rejuvenescer', 'aviso do Rejuvenescer');
  assert.equal($('#obv-pop-ok').disabled, false, '12h construída: confirmar ativo');
  assert.equal($('#obv-pop-cost').textContent, 'Grátis', 'Rejuvenescer é grátis');
  assert.ok($('#obv-pop-options').textContent.includes('Você tem 20 anos. Vai para 20.'), 'aviso mostra a idade');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(250);
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'aviso fecha ao confirmar');
  assert.equal(obv().age, 20, 'com 20 anos, não passa disso');
  assert.equal(obv().energy, 10, 'não custou energia');
  assert.ok(toasts().some((t) => t.includes('já está no auge')), 'avisa que já está no auge');
  console.log('✓ mostrador: arrastar só seleciona; soltar abre o aviso; confirmar usa a hora');

  // =====================================================================
  // 6) ENERGIA E IDADE: +10 por hora; 1 ano por minuto só com o app aberto
  // =====================================================================
  const t0 = clock;
  await setObv({ energy: 3, energyAt: t0 });
  await runSeconds(60 * 6 - 1);
  assert.equal(obv().energy, 3, '5 min 59 s: ainda 3 de energia');
  assert.equal(obv().energyAt, t0, 'o tempo que sobrou não se perde');
  await runSeconds(1);
  assert.equal(obv().energy, 4, '6 min: +1 de energia');
  assert.equal(obv().energyAt, t0 + 6 * MIN, 'a contagem continua de onde parou');
  assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(216.0 100 100)', 'ponteiro das horas: 4 de 10 gastos');
  assert.equal($('#obv-energy').textContent, '4', 'painel acompanha a energia');
  clock += 36 * MIN - 1000;   // o tempo passa com o app parado (fechado): a energia volta, a idade não
  await tick();
  assert.equal(obv().energy, 4, 'a energia é conferida no próximo tick');
  await runSeconds(1);
  assert.equal(obv().energy, 10, '36 min depois: energia cheia (10 por hora)');
  assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(0.0 100 100)', 'ponteiro das horas de volta ao 12');
  clock += 16 * 1000;   // app parado por 16 s: o tick seguinte só realinha o relógio (e zera a contagem do ano)
  await tick();
  const a0 = obv().age;
  assert.equal(a0, 26, '6 min de app aberto: 20 → 26 anos');
  await runSeconds(59);
  assert.equal(obv().age, a0, '59 s: ainda não fez um ano');
  await runSeconds(1);
  assert.equal(obv().age, a0 + 1, '60 s de app aberto: +1 ano');
  assert.equal($('#obv-age').textContent, String(a0 + 1), 'painel acompanha a idade');
  vis = 'hidden';
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await sleep(40);
  clock += 10 * MIN;
  await tick();
  assert.equal(obv().age, a0 + 1, 'app fechado por 10 min: a idade congelou');
  vis = 'visible';
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await sleep(40);
  await tick();
  assert.equal(obv().age, a0 + 1, 'ao voltar, o relógio recomeça de onde parou');
  await runSeconds(60);
  assert.equal(obv().age, a0 + 2, 'e volta a contar 1 ano por minuto');
  clock += 5 * MIN;
  await tick();
  assert.equal(obv().age, a0 + 2, 'app parado por 5 min (aparelho dormindo): o tempo não conta');
  await setObv({ age: 49 });
  clearToasts();
  await runSeconds(60);
  assert.equal(obv().age, 50, '49 → 50');
  assert.ok(toasts().some((t) => t.includes('Você tem 50 anos')), 'aviso aos 50');
  assert.ok($('#obv-status .obv-stat.warn'), 'painel em estado de atenção');
  await setObv({ age: 57 });
  clearToasts();
  await runSeconds(60);
  assert.equal(obv().age, 58, '57 → 58');
  assert.ok(toasts().some((t) => t.includes('58 anos!')), 'aviso de perigo aos 58');
  assert.ok($('#obv-status .obv-stat.danger') && $('#obv-status .obv-warn.danger'), 'painel em estado de perigo');
  await setObv({ age: 59 });
  click($('#obv-panels [data-obv-use="12"]'));
  await sleep(200);
  assert.ok($('#obv-pop-options').textContent.includes('Você tem 59 anos. Vai para 51.'), 'aviso: 59 → 51');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(250);
  assert.equal(obv().age, 51, 'Rejuvenescer: 8 anos a menos');
  assert.equal(obv().energy, 10, 'de graça');
  assert.ok(toasts().some((t) => t.includes('rejuvenesceu 8 anos')), 'avisa o rejuvenescimento');
  assert.equal($('#obv-age').textContent, '51', 'painel acompanha');
  console.log('✓ energia: +1 a cada 6 min (10 por hora); idade: 1 ano por minuto só com o app aberto; Rejuvenescer 8 anos');

  // =====================================================================
  // 7) AOS 60: perde tudo, inclusive os poderes; o Relógio fica guardado
  // =====================================================================
  store.posts.pm = { userId: 'u123', authorName: 'Ana', text: 'post meu', timestamp: tms(-5 * MIN), likes: 0, dislikes: 0 };
  await setEco({ gold: 5000, inv: { madeira: 10, [W]: 1 }, artifacts: { core_evo: 1 }, arenaRelics: ['rel1'], cosmetics: ['cos1'] });
  await setObv({ age: 59 });
  clearToasts();
  await runSeconds(60);
  await sleep(450);
  assert.equal(obv(), null, 'aos 60: o estado do Relógio sumiu');
  assert.deepEqual([me().gold, me().inv, me().oblivion], [0, {}, null], 'perdeu gold, os itens do Baú e o Relógio');
  assert.deepEqual([me().artifacts, me().arenaRelics, me().cosmetics], [{ core_evo: 1 }, ['rel1'], ['cos1']], 'o resto da conta fica: artefatos, relíquias, perfil e cosméticos');
  assert.deepEqual(Object.keys(store.posts).filter((id) => store.posts[id].userId === 'u123'), [], 'os posts foram apagados');
  assert.ok(Object.keys(store.posts).some((id) => store.posts[id].userId === 'other'), 'os posts dos outros ficam');
  assert.deepEqual([reg().holder, reg().holderName], ['', ''], 'o Relógio ficou guardado');
  assert.equal(icon(), null, 'o app sumiu da grade');
  assert.ok(!$('#app-oblivion').classList.contains('active'), 'o app fechou');
  assert.ok(toasts().some((t) => t.includes('60 anos')), 'avisa a perda');
  await tick();
  assert.equal(reg().holder, '', 'depois disso, o tick não faz nada');
  const msg2 = await forge(FORGE_CODE);
  assert.ok(msg2.includes('forjado'), `com o Relógio guardado, o dono forja de novo (${msg2})`);
  assert.deepEqual([reg().holder, reg().codeHash], ['u123', hashInRules], 'registro de novo com o portador');
  assert.deepEqual([obv().age, obv().energy], [20, 10], 'relógio novo');
  assert.equal(me().inv[W], 1, 'item de volta ao baú');
  assert.ok(icon(), 'app de volta');
  console.log('✓ aos 60: perde tudo, inclusive os poderes; o Relógio fica guardado até uma nova forja');

  // =====================================================================
  // 8) ENTREGA: só pelo app Relógio; o registro muda de mãos
  // =====================================================================
  const msel = $('#market-item-select');
  msel.innerHTML = `<option value="${W}">Relógio de Bolso</option>`;
  msel.value = W;
  $('#market-qty').value = '1';
  $('#market-price').value = '10';
  clearToasts();
  await ev('publishMarketListing()');
  assert.ok(toasts().some((t) => t.includes('não pode ser anunciado')), 'Mercado: o Relógio não pode ser anunciado');
  assert.deepEqual(store.market, {}, 'nenhum anúncio');
  click($('[data-gift-tab="material"]'));
  await sleep(60);
  ev('populateGiftMaterialOptions()');
  const gsel = $('#gift-material-select');
  gsel.value = W;
  assert.equal(gsel.value, W, 'o Relógio aparece entre os itens do baú');
  $('#gift-material-qty').value = '1';
  clearToasts();
  await ev('sendGift("u999", "Bia")');
  assert.ok(toasts().some((t) => t.includes('só pode ser entregue pelo app Relógio')), 'Presente: o Relógio não sai pelo modal de presentes');
  assert.equal(me().inv[W], 1, 'continua no meu baú');
  assert.deepEqual(Object.values(store.gifts).filter((g) => g.to === 'u999'), [], 'nenhum presente enviado');
  click(icon());
  await sleep(250);
  click($('#obv-gift-btn'));
  await sleep(200);
  assert.equal($('#obv-gift-box').hidden, false, 'caixa de presente aberta');
  const usel = $('#obv-gift-user');
  assert.deepEqual([...usel.options].map((o) => o.value), ['u999'], 'lista de pessoas (menos eu)');
  usel.value = 'u999';
  clearToasts();
  click($('#obv-gift-go'));
  await sleep(120);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  $('#confirm-ok-btn').click();
  await sleep(450);
  assert.deepEqual([reg().holder, reg().holderName], ['u999', 'Bia'], 'o registro mudou de mãos');
  assert.equal(me().inv[W], undefined, 'saiu do meu baú');
  assert.equal(me().oblivion, null, 'meu estado foi apagado');
  const pending = Object.values(store.gifts).filter((g) => g.to === 'u999' && g.status === 'pending');
  assert.deepEqual(pending.map((g) => [g.from, g.materialId, g.materialQty]), [['u123', W, 1]], 'o presente do Relógio está esperando Bia');
  assert.equal(icon(), null, 'o app sumiu da minha grade');
  assert.ok(!$('#app-oblivion').classList.contains('active'), 'o app fechou');
  assert.ok(toasts().some((t) => t.includes('entregue')), 'avisa a entrega');
  console.log('✓ entrega: nem Mercado nem presente comum; pelo app Relógio o registro muda de mãos');

  // =====================================================================
  // 9) QUEM RECEBE: relógio novo, 20 anos
  // =====================================================================
  await logout();
  await login('u999');
  const bia = () => store.users.u999;
  assert.ok($('#home-screen').classList.contains('active'), 'home da Bia');
  assert.deepEqual([bia().oblivion?.v, bia().oblivion?.holder, bia().oblivion?.age, bia().oblivion?.energy], [2, 'u999', 20, 10], 'Bia: relógio novo, 20 anos, 10 de energia');
  assert.equal(bia().inv[W], 1, 'o item chegou ao baú dela');
  assert.ok(Object.values(store.gifts).every((g) => g.status === 'claimed'), 'o presente foi resgatado');
  assert.ok(icon(), 'o app Relógio apareceu para Bia');
  click(icon());
  await sleep(250);
  assert.deepEqual([$('#obv-age').textContent, $('#obv-energy').textContent], ['20', '10'], 'painel da Bia');
  assert.equal($$('#obv-panels .obv-row').length, 12, 'as 12 horas para ela também');
  console.log('✓ quem recebe: o app abre, relógio novo aos 20 anos');

  // =====================================================================
  // 10) O REGISTRO É A VERDADE: quem não é portador não fica com o item
  // =====================================================================
  await logout();
  store.users.u123.inv = { madeira: 2, [W]: 1 };   // item sobrando na conta de quem não é portador
  await login('u123');
  assert.equal(me().inv[W], undefined, 'o Relógio sobrando foi embora do baú');
  assert.equal(me().inv.madeira, 2, 'o resto do baú fica');
  assert.equal(icon(), null, 'sem ícone');
  console.log('✓ o registro decide: quem não é portador não fica com o Relógio no baú');
}

console.log('✓ probe-v13 (v11.0.0 · etapa 1) passou');
