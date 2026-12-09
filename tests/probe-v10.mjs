/* Probe v10 (v8.0.0) — ARMAS DO OBLÍVIO: Relógio de Bolso (dados + jogo de verdade, jsdom) */
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
import assert from 'assert';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(`${root}/index.html`, 'utf8');
let js = readFileSync(`${root}/js/app.js`, 'utf8');

// ---------- Firestore de mentira (em memória) ----------
// Obs.: em código avaliado com eval, só declarações de FUNÇÃO ficam globais
// (let/const ficam no escopo do eval). Por isso o teste só chama funções.
const store = { users: {}, cards: {}, gifts: {}, market: {}, arena_matches: {}, oblivion_weapons: {} };
let seq = 0;
let rulesPublished = false;   // regras v5.4.0 publicadas? (coleção oblivion_weapons)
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
const doc = (db, col, id) => ({ col, id });
const snapOf = (ref) => { const d = globalThis.__store[ref.col]?.[ref.id]; return { exists: () => d !== undefined, data: () => d, id: ref.id, ref }; };
const getDoc = async (ref) => {
  if (ref.col === 'oblivion_weapons' && !globalThis.__rulesPublished) throw new Error('Missing or insufficient permissions.');
  return snapOf(ref);
};
const getDocs = async (q) => {
  let docs = Object.entries(globalThis.__store[q.col] || {}).map(([id, d]) => ({ id, data: () => d, ref: { col: q.col, id } }));
  for (const f of q.filters) docs = docs.filter((x) => x.data()[f[0]] === f[2]);
  return { empty: docs.length === 0, docs, size: docs.length, forEach: (fn) => docs.forEach(fn) };
};
const addDoc = async (colRef, data) => { const id = 'id' + (++globalThis.__seq); const m = globalThis.__store[colRef.col] = globalThis.__store[colRef.col] || {}; m[id] = { ...data }; return { id }; };
const setDoc = async (ref, patch) => { const m = globalThis.__store[ref.col] = globalThis.__store[ref.col] || {}; m[ref.id] = { ...(m[ref.id] || {}), ...patch }; };
const updateDoc = setDoc;
const query = (colRef, ...rest) => ({ col: colRef.col, filters: rest.filter((r) => Array.isArray(r)) });
const where = (f, op, v) => [f, op, v];
const orderBy = () => ({});
const limit = (n) => ({ limit: n });
const onSnapshot = () => () => {};
const serverTimestamp = () => ({ toMillis: () => Date.now() });
const increment = (n) => n;
const runTransaction = async (db, fn) => fn({ get: async (ref) => snapOf(ref), set: async (ref, patch) => setDoc(ref, patch) });`);

const dom = new JSDOM(html, { url: 'https://good-vibes.example/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
window.CryptoJS = { AES: { encrypt: (t) => `enc(${t})`, decrypt: () => ({ toString: () => 'x' }) }, enc: { Utf8: 'utf8' } };
window.scrollTo = () => {};
window.Element.prototype.scrollIntoView = () => {};
Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { get() { return 100; } });
window.addEventListener('error', (e) => console.error('WINDOW ERROR:', e.message));
window.__store = store;
window.__seq = 0;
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
const MIN = 60 * 1000;
const W = 'arma_relogio_de_bolso';
const OBV = window.GV_OBLIVION;
/* muda o meu doc e recarrega a economia (é o que o app faria ao abrir) */
const reload = () => ev('reloadEconomyFromServer()');
const setObv = async (patch) => { me().oblivion = { ...me().oblivion, ...patch }; await reload(); };

// =====================================================================
// 1) DADOS PUROS: as regras do Relógio
// =====================================================================
const data = ev(`(() => {
  const O = window.GV_OBLIVION;
  const out = {};
  out.hours = O.MECHANISMS.map((m) => m.hour).sort((a, b) => a - b);
  out.bad = O.MECHANISMS.filter((m) => !m.name || !m.text || !(m.cost >= 0)).map((m) => m.hour);
  out.modes = O.FRAGMENTADO_MODES.map((m) => m.id);
  out.modeCosts = O.FRAGMENTADO_MODES.map((m) => m.cost);
  const f = O.freshState('u1', 'Ana', 1000);
  out.fresh = { age: f.age, energy: f.energy, cycles: f.cycles, pts: f.skillPts, mode: f.mode12 };
  // custo: base − floor(ciclos/2) − (nível−1), mínimo 2; grátis continua grátis
  out.cost = [O.costOf(f, 1, 5), O.costOf({ ...f, cycles: 2 }, 1, 5), O.costOf({ ...f, cycles: 5 }, 1, 5), O.costOf({ ...f, cycles: 99 }, 1, 5), O.costOf({ ...f, cycles: 99 }, 12, 0), O.costOf({ ...f, mech: { 1: { uses: 4, level: 2 } } }, 1, 5), O.costOf({ ...f, mech: { 1: { uses: 12, level: 3 } } }, 1, 5)];
  // gastar energia: fecha ciclo ao zerar
  const s = { ...f, cycles: 10, energy: 12 };
  const steps = [];
  for (let i = 0; i < 6; i++) { const r = O.spend(s, 1, 5, 1000); steps.push([r.cost, s.energy, r.cycle, s.cycles, s.skillPts]); }
  out.spend = steps;
  out.afterCycle = { energy: s.energy, cycles: s.cycles, pts: s.skillPts, uses: s.mech[1].uses, level: s.mech[1].level };
  const noE = O.spend({ ...O.freshState('u1', 'Ana', 1000), energy: 3 }, 1, 5, 1000);
  out.noEnergy = [noE.noEnergy, noE.cost];
  out.levels = [O.levelForUses(0), O.levelForUses(3), O.levelForUses(4), O.levelForUses(11), O.levelForUses(12)];
  // idade: 1 ano por volta; ferido: 2 anos e cura 1 (crítico primeiro); teto 50; conta offline
  const a = O.freshState('u1', 'Ana', 0);
  out.adv5 = (() => { const r = O.advance(a, 5 * 60000); return [r.turns, r.aged, r.healed, a.age, a.lastTurnAt]; })();
  out.advPartial = O.advance(a, 5 * 60000 + 30000).turns;
  const b = O.freshState('u1', 'Ana', 0);
  O.addWound(b, 'grave', 0); O.addWound(b, 'critico', 0); O.addWound(b, 'grave', 0);
  const r1 = O.advance(b, 60000);
  out.wound1 = [r1.aged, r1.healed, b.age, b.wounds.map((w) => w.sev)];
  const r2 = O.advance(b, 2 * 60000);
  out.wound2 = [r2.aged, r2.healed, b.age, b.wounds.length];
  const c = { ...O.freshState('u1', 'Ana', 0), age: 48 };
  const r3 = O.advance(c, 10 * 60000);
  out.cap = [r3.aged, c.age];
  out.maxWounds = (() => { const w = O.freshState('u1', 'Ana', 0); let n = 0; for (let i = 0; i < 10; i++) if (O.addWound(w, 'grave', 0)) n++; return [n, w.wounds.length]; })();
  // interferência
  out.fail = [O.failChance({ age: 44 }), O.failChance({ age: 45 }), O.failChance({ age: 50 }), O.failChance({ age: 50, skills: { estabilidade: 5 } }), O.failChance({ age: 80 })];
  // ponteiros
  out.hand = [O.hourHandAngle(f), O.hourHandAngle({ ...f, energy: 6 }), O.hourHandAngle({ ...f, energy: 0 })];
  out.turn = [O.turnProgress(f, 1000), O.turnProgress(f, 1000 + 30000), O.turnProgress(f, 1000 + 60000)];
  // habilidades
  const k = { ...f, skillPts: 2, skills: {} };
  out.skill = [O.applySkill(k, 'reserva'), k.energy, k.skills.reserva, k.skillPts, O.applySkill(k, 'reserva'), k.energy, k.skills.reserva, k.skillPts];
  const k2 = { ...f, skillPts: 9, skills: { recuperacao: 3 } };
  out.skillMax = O.applySkill(k2, 'recuperacao');
  out.formulas = [O.energyMax({ skills: { reserva: 3 } }), O.rejuvenateYears({ skills: { rejuvenescimento: 2 } }), O.healPerTurn({ skills: { recuperacao: 2 } }), O.durationMul({ skills: { duracao: 5 } }), O.efficiency({ cycles: 7 })];
  // cartas
  const card = { name: 'Bola de Fogo', category: 'dano_fogo', cost: 3, power: 3, effect: 'x', flavor: 'f', emoji: '🔥', ownerId: 'u1' };
  out.fields = O.cardFields({ ...card, cost: 9, power: 0, name: 'x'.repeat(60) });
  out.sig = O.cardSig(card) === O.cardSig({ ...card, emoji: '💧', ownerId: 'u2' }) && O.cardSig(card) !== O.cardSig({ ...card, power: 4 });
  const cats = ['dano', 'dano_fogo', 'cura'];
  out.changes = O.CHANGES.map((ch) => { const r = ch.apply(O.cardFields(card), cats); return r ? [ch.id, r.power, r.cost, r.category] : [ch.id, null]; });
  out.limits = O.CHANGES.filter((ch) => ch.id !== 'categoria').map((ch) => { const r = ch.apply({ ...O.cardFields(card), power: 5, cost: 1 }, cats); return r ? ch.id : null; }).filter(Boolean);
  // normalização
  const n = O.normalizeState({ v: 1, age: 99, energy: 999, cycles: -3, skills: { reserva: 42 }, mech: { 1: { uses: 20 } }, wounds: [{ sev: 'x' }, { sev: 'grave' }], mode12: 'nada' }, 'u2', 'Bia', 500);
  out.norm = [n.age, n.energy, n.cycles, n.skills.reserva, n.mech[1].level, n.wounds.length, n.mode12, n.holder, n.holderName, n.since];
  out.normGarbage = O.normalizeState({ v: 2 }, 'u2', 'Bia', 500).age;
  return out;
})()`);
assert.deepEqual(data.hours, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'um mecanismo por hora do mostrador');
assert.deepEqual(data.bad, [], 'todo mecanismo tem nome, texto e custo');
assert.deepEqual(data.modes, ['rejuvenescer', 'dose', 'avancar', 'montar'], 'as 4 funções do Fragmentado (12h)');
assert.deepEqual(data.modeCosts, [0, 3, 4, 6], 'Rejuvenescer é grátis');
assert.deepEqual(data.fresh, { age: 26, energy: 12, cycles: 0, pts: 0, mode: 'rejuvenescer' }, 'relógio novo: 26 anos, 12 de energia');
assert.deepEqual(data.cost, [5, 4, 3, 2, 0, 4, 3], 'custo: −1 a cada 2 ciclos e −1 por nível, mínimo 2; grátis fica grátis');
assert.deepEqual(data.spend, [[2, 10, false, 10, 0], [2, 8, false, 10, 0], [2, 6, false, 10, 0], [2, 4, false, 10, 0], [2, 2, false, 10, 0], [2, 12, true, 11, 1]], 'gastar energia; ao zerar, a reserva renova e o ciclo sobe');
assert.deepEqual(data.afterCycle, { energy: 12, cycles: 11, pts: 1, uses: 6, level: 2 }, 'ciclo completo: +1 ponto de habilidade; 4 usos → nível II');
assert.deepEqual(data.noEnergy, [true, 5], 'sem energia não gasta');
assert.deepEqual(data.levels, [1, 1, 2, 2, 3], 'níveis I, II (4 usos) e III (12 usos)');
assert.deepEqual(data.adv5, [5, 5, 0, 31, 300000], '5 voltas offline: +5 anos, sem ferimento');
assert.equal(data.advPartial, 0, 'meia volta não conta');
assert.deepEqual(data.wound1, [2, 1, 28, ['grave', 'grave']], 'ferido: +2 anos e cura 1 — o crítico primeiro');
assert.deepEqual(data.wound2, [2, 1, 30, 1], 'segunda volta: +2 e cura mais 1');
assert.deepEqual(data.cap, [2, 50], 'a idade não passa dos 50');
assert.deepEqual(data.maxWounds, [6, 6], 'no máximo 6 ferimentos');
assert.deepEqual(data.fail, [0, 0.06, 0.36, 0.06, 0.6], 'interferência só a partir dos 45; Estabilidade reduz; teto de 60%');
assert.deepEqual(data.hand, [0, 180, 360], 'ponteiro das horas = energia gasta');
assert.deepEqual(data.turn, [0, 0.5, 0], 'ponteiro dos segundos: 1 volta por minuto');
assert.deepEqual(data.skill, [true, 13, 1, 1, true, 14, 2, 0], 'Reserva: +1 de energia na hora; gasta 1 ponto por nível');
assert.equal(data.skillMax, false, 'habilidade no nível máximo não sobe');
assert.deepEqual(data.formulas, [15, 12, 3, 2, 3], 'fórmulas das habilidades e dos ciclos');
assert.equal(data.fields.cost, 5); assert.equal(data.fields.power, 1); assert.equal(data.fields.name.length, 40); assert.equal(data.fields.emoji, undefined, 'cardFields só mexe nos campos de jogo');
assert.ok(data.sig, 'assinatura da carta ignora emoji e dono');
assert.deepEqual(data.changes, [['poder', 4, 3, 'dano_fogo'], ['custo', 3, 2, 'dano_fogo'], ['ambos', 4, 4, 'dano_fogo'], ['categoria', 3, 3, 'cura']], 'as 4 alterações');
assert.deepEqual(data.limits, [], 'poder 5 e custo 1 não têm para onde ir');
assert.deepEqual(data.norm, [50, 17, 0, 5, 3, 1, 'rejuvenescer', 'u2', 'Bia', 500], 'normalização: limites, níveis recalculados, dono novo');
assert.equal(data.normGarbage, 26, 'estado inválido vira relógio novo');
console.log('✓ dados: 12 mecanismos, custos por ciclo/nível, idade, ferimentos, interferência, ponteiros, habilidades e alterações');

// =====================================================================
// 2) ESTÁTICO: o app e as regras têm o que precisam
// =====================================================================
assert.ok(html.includes('<script src="js/oblivion-data.js"></script>'), 'index.html carrega os dados do Relógio');
assert.ok(html.includes('id="app-oblivion"') && html.includes('id="oblivion-popup"') && html.includes('id="arena-oblivion-proposals"'), 'app, modal e caixa de propostas no HTML');
assert.ok(readFileSync(`${root}/sw.js`, 'utf8').includes("'./js/oblivion-data.js'"), 'service worker guarda o arquivo novo');
assert.ok(readFileSync(`${root}/css/style.css`, 'utf8').includes('.tile-oblivion'), 'CSS do ícone e do mostrador');
const rules = readFileSync(`${root}/firestore.rules`, 'utf8');
assert.ok(rules.includes('match /oblivion_weapons/{weaponId}'), 'regras: registro de unicidade');
const giftsRule = rules.slice(rules.indexOf('match /gifts/{giftId}'), rules.indexOf('match /market/{listingId}'));
assert.ok(giftsRule.includes("'type'") && giftsRule.includes("'marketId'"), 'regras: presentes aceitam type e marketId (avisos do Relógio)');
assert.ok(/buffValue\('oblivion_luz'\)/.test(js) && /oblivionArmedNow\(\)/.test(js), 'pagamento do trabalho e coleta leem o Relógio');
console.log('✓ estático: HTML, CSS, service worker, regras e pontos de integração');

// =====================================================================
// 3) JOGO: sem o item, o app não existe
// =====================================================================
store.users.u123 = { gold: 5000, name: 'Ana' };
$('#unlock-btn').click();
await sleep(50);
ev('globalThis.__authCb && globalThis.__authCb({ uid: "u123", metadata: { creationTime: "2025-01-01T00:00:00Z" } })');
await sleep(400);
assert.ok($('#home-screen').classList.contains('active'), 'home visível');
assert.equal($('#app-grid [data-open-app="oblivion"]'), null, 'sem o Relógio: nenhum ícone na grade');
ev('openApp("oblivion")');
await sleep(50);
assert.ok(!$('#app-oblivion').classList.contains('active'), 'sem o Relógio: o app não abre');
assert.ok($$('#toast-container .toast-text').some((t) => t.textContent.includes('não carrega')), 'avisa que você não carrega o Relógio');

// =====================================================================
// 4) FORJA: só o dono, pelo código, e só uma vez
// =====================================================================
const forge = async (code) => { $('#oblivion-code').value = code; $('#oblivion-forge-btn').click(); await sleep(250); return $('#oblivion-forge-msg').textContent; };
assert.ok((await forge('errado')).includes('Código incorreto'), 'código errado não forja');
assert.equal(me().inv?.[W] || 0, 0, 'nada no baú');
assert.ok((await forge('OBLIVIO')).includes('forjado'), 'código certo forja');
assert.equal(me().inv[W], 1, '1 Relógio de Bolso no baú');
assert.deepEqual([obv().v, obv().holder, obv().age, obv().energy, obv().cycles], [1, 'u123', 26, 12, 0], 'estado do Relógio criado para mim');
assert.ok($('#app-grid [data-open-app="oblivion"]'), 'o app Relógio apareceu na grade');
assert.ok((await forge('oblivio')).includes('já está com você'), 'forjar de novo não duplica');
assert.equal(me().inv[W], 1, 'continua 1');
console.log('✓ forja: código do dono, item único, o app só aparece para quem carrega');

// =====================================================================
// 5) MOSTRADOR: arrastar seleciona, confirmar executa
// =====================================================================
$('#app-grid [data-open-app="oblivion"]').click();
await sleep(200);
assert.ok($('#app-oblivion').classList.contains('active'), 'app Relógio aberto');
assert.ok($('#obv-dial') && $('#obv-hand-h') && $('#obv-hand-m') && $('#obv-hand-s') && $('#obv-center'), 'mostrador com 3 ponteiros e centro');
assert.deepEqual([$('#obv-age').textContent, $('#obv-energy').textContent, $('#obv-cycles').textContent, $('#obv-wounds').textContent], ['26', '12', '0', '0'], 'painel: idade, energia, ciclos, ferimentos');
assert.equal($$('#obv-panels .obv-row').length, 5 + 12, '5 habilidades + 12 mecanismos na lista');
assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(0.0 100 100)', 'ponteiro das horas em 12 (reserva cheia)');

const fire = (type, x, y) => { $('#obv-dial').dispatchEvent(new window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); };
const hand = () => $('#obv-hand-m').getAttribute('transform');
fire('pointerdown', 100, 0); fire('pointermove', 100, 1);
assert.equal(hand(), 'rotate(90.0 100 100)', 'arrastar o ponteiro dos minutos até as 3h');
assert.equal(obv().energy, 12, 'arrastar não gasta energia');
assert.ok(!$('#oblivion-popup').classList.contains('active'), 'arrastar não abre nada sozinho');
fire('pointerup', 100, 0);
await sleep(120);
assert.ok($('#oblivion-popup').classList.contains('active'), 'soltar abre o aviso da hora');
assert.equal($('#obv-pop-title').textContent, '3h — Alarme', 'aviso do Alarme');
assert.ok($('#obv-pop-cost').textContent.includes('Custa 4 de energia'), 'aviso mostra o custo');
assert.equal(obv().energy, 12, 'ainda não executou');
$('#obv-pop-ok').click();
await sleep(250);
assert.ok(!$('#oblivion-popup').classList.contains('active'), 'aviso fecha ao confirmar');
assert.equal(obv().energy, 8, 'Alarme custou 4 de energia');
assert.ok(obv().armed > Date.now(), 'relógio armado');
assert.ok($('#obv-hand-h').getAttribute('transform').startsWith('rotate(120'), 'ponteiro das horas andou 4/12 da volta');
assert.ok($('#obv-panels').textContent.includes('Armado'), 'alerta de armado no painel');

// centro: hora 12 (Rejuvenescer) — executa direto, sem popup
fire('pointerdown', 0, -100); fire('pointerup', 0, -100);
await sleep(120);
assert.equal($('#obv-pop-title').textContent, '12h — Fragmentado', 'aviso do Fragmentado');
$('#oblivion-popup .close-modal').click();
await sleep(50);
assert.ok(!$('#oblivion-popup').classList.contains('active'), 'aviso fechado no X');
await setObv({ lastTurnAt: Date.now() - 3 * MIN - 500 });
await ev('oblivionTickOnce()');
assert.equal(obv().age, 29, '3 voltas: 26 → 29 anos');
assert.equal($('#obv-age').textContent, '29', 'painel acompanha');
$('#obv-center').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await sleep(250);
assert.equal(obv().age, 26, 'Rejuvenescer: volta aos 26 e não passa disso');
assert.equal(obv().energy, 8, 'Rejuvenescer é grátis');
console.log('✓ mostrador: arrastar só seleciona; confirmar ou tocar no centro executa; idade anda 1 ano por volta');

// =====================================================================
// 6) COLETA: com o Alarme, a coleta rende o máximo sem toques
// =====================================================================
const invTotal = () => Object.values(me().inv).reduce((a, b) => a + Number(b || 0), 0);
const gather = async (loc) => { ev(`startGatherGame("${loc}")`); await ev('finishMashGame()'); await sleep(50); };
const before = invTotal();
await gather('floresta');
assert.equal(invTotal(), before + 3, 'armado: 3 materiais com ZERO toques');
assert.equal(obv().armed, 0, 'o Alarme se gasta na coleta');
await gather('mina');
assert.equal(invTotal(), before + 3, 'sem Alarme e sem toques: não vem nada');
console.log('✓ Alarme: a coleta rende o máximo sem depender dos toques');

// =====================================================================
// 7) OS 12 MECANISMOS
// =====================================================================
const topUp = async () => { await setObv({ energy: OBV.energyMax(obv()) }); };
const use = async (hour, sel = {}) => { await ev(`oblivionExecute(${hour}, ${JSON.stringify(sel)})`); };
const setEco = async (patch) => { Object.assign(me(), patch); await reload(); };
store.cards = {
  c1: { ownerId: 'u123', ownerName: 'Ana', name: 'Bola de Fogo', category: 'dano_fogo', cost: 3, power: 3, effect: '', flavor: '', emoji: '', artUrl: '' },
  c2: { ownerId: 'other', ownerName: 'Bia', name: 'Escudo', category: 'defesa', cost: 2, power: 2, effect: '', flavor: '', emoji: '', artUrl: '' }
};
const giftsTo = (uid) => Object.values(store.gifts).filter((g) => g.to === uid && g.status === 'pending');
const cardsOf = (uid) => Object.entries(store.cards).filter(([, c]) => c.ownerId === uid);

// 10h Aurora em mim: +50% no ouro do trabalho
await topUp(); await use(10, { userUid: 'u123' });
const luz = me().buffs.find((b) => b.effectId === 'oblivion_luz');
assert.ok(luz && luz.value === 0.5, 'Aurora: +50% no ouro do trabalho');
assert.equal(obv().energy, 8, 'Aurora custou 4 de energia');

// 4h Acelerador: carta própria aplica na hora
await topUp(); await use(4, { cardId: 'c1', changeId: 'poder' });
assert.equal(store.cards.c1.power, 4, 'Acelerador na minha carta: +1 de poder na hora');
assert.equal(obv().journal.at(-1).status, 'aprovada', 'diário: alteração aprovada');

// 4h Acelerador: carta alheia vira proposta
await topUp(); await use(4, { cardId: 'c2', changeId: 'custo' });
assert.equal(store.cards.c2.cost, 2, 'carta alheia não muda sem o dono');
assert.equal(giftsTo('other').length, 1, 'proposta enviada ao dono');
assert.equal(giftsTo('other')[0].type, 'oblivion', 'aviso do Relógio');
assert.equal(obv().journal.at(-1).status, 'pendente', 'diário: proposta pendente');

// 6h Eco: cópia na minha coleção, original intacto
await topUp(); await use(6, { cardId: 'c2' });
const eco = cardsOf('u123').find(([, c]) => c.origin === 'eco');
assert.ok(eco && eco[1].name === 'Escudo (eco)' && eco[1].category === 'defesa' && eco[1].power === 2, 'Eco: “Escudo (eco)” na minha coleção');
assert.deepEqual([store.cards.c2.power, store.cards.c2.cost, store.cards.c2.ownerId], [2, 2, 'other'], 'o original não mudou');

// 9h Fratura: variação na minha coleção
await topUp(); await use(9, { cardId: 'c1' });
const fr = cardsOf('u123').find(([, c]) => c.origin === 'fratura');
assert.ok(fr && fr[1].name === 'Bola de Fogo (fratura)' && fr[1].category !== 'dano_fogo', 'Fratura: outra categoria');
assert.ok(fr[1].power >= 1 && fr[1].power <= 5 && fr[1].cost >= 1 && fr[1].cost <= 5, 'poder e custo dentro das regras');
assert.equal(store.cards.c1.power, 4, 'o original continua como estava');

// 5h Estase + 8h Desvio: altera a cópia e propõe ao dono
await topUp(); await use(5, { cardId: 'c2' });
assert.equal(obv().stasis.length, 1, 'Estase: 1 cópia temporal');
await topUp(); await use(8, { slot: 0, changeId: 'poder' });
const prop = giftsTo('other').at(-1);
assert.equal(JSON.parse(prop.marketId).after.power, 3, 'Desvio: proposta de +1 de poder a partir da cópia');
assert.equal(store.cards.c2.power, 2, 'o dono ainda não aprovou');

// 1h Retrasar: desfaz a última alteração aprovada na minha carta + recuo
await topUp(); await use(1, { entry: obv().journal.find((j) => j.cardId === 'c1' && j.status === 'aprovada').id });
assert.equal(store.cards.c1.power, 3, 'Retrasar: a carta voltou ao que era');
assert.ok(obv().recuo > Date.now(), 'recuo ativo: minhas cartas protegidas');
assert.equal(obv().journal.find((j) => j.cardId === 'c1').status, 'revertida', 'diário: revertida');

// 7h Âncora + 2h Retorno: marca o ponto, estraga tudo, depois volta
await topUp(); await use(7, { cardId: 'c1' });
assert.equal(obv().anchors.length, 1, 'Âncora: versão exata guardada');
assert.ok(obv().point, 'Âncora marcou o ponto de retorno');
const pointStamina = obv().point.stamina;
await setEco({ jobCd: { freelancer: Date.now() + 10 * MIN }, stamina: 3, dishes: { 'x@1': 7 } });
await topUp(); await use(2);
assert.deepEqual(me().jobCd, {}, 'Retorno: recargas de trabalho voltaram ao ponto');
assert.equal(me().stamina, pointStamina, 'Retorno: energia do Trabalho voltou ao ponto');
assert.deepEqual(me().dishes, {}, 'Retorno: despensa voltou ao ponto');
assert.equal(obv().point, null, 'o ponto se gasta');

// 11h Crepúsculo: véu
await topUp(); await use(11);
assert.ok(obv().veil > Date.now(), 'Crepúsculo: véu ativo');

// 12h Fragmentado: Dose, Avançar e Montar
await setObv({ wounds: [{ sev: 'grave', at: Date.now() }] });
await topUp(); await use(12, { mode: 'dose' });
assert.equal(obv().wounds.length, 0, 'Dose calmante: ferimentos curados');
await setEco({ farm: { unlocked: 6, plots: Array.from({ length: 24 }, (_, i) => (i < 3 ? { crop: 'tomate', plantedAt: Date.now(), water: 0 } : null)) } });
await topUp(); await use(12, { mode: 'avancar', target: 'farm' });
assert.ok(me().farm.plots.slice(0, 3).every((p) => Date.now() - p.plantedAt > 30 * MIN), 'Avançar: plantações amadureceram');
const first = ev('obvCraftable(300)[0]');
const had = me().inv[first.out] || 0;
await topUp(); await use(12, { mode: 'montar', recipe: first.id });
assert.equal(me().inv[first.out], had + 1, 'Montar item: +1 sem gastar materiais');
assert.equal(ev('obvCraftable(300).some((r) => r.out === "arma_relogio_de_bolso")'), false, 'não dá para montar outra arma');
console.log('✓ os 12 mecanismos: Aurora, Acelerador, Eco, Fratura, Estase, Desvio, Retrasar, Âncora, Retorno, Crepúsculo, Alarme e Fragmentado');

// =====================================================================
// 8) PROPOSTAS: quem recebe decide na Arena
// =====================================================================
store.cards.c3 = { ownerId: 'u123', ownerName: 'Ana', name: 'Minha Carta', category: 'dano', cost: 3, power: 2, effect: '', flavor: '', emoji: '', artUrl: '' };
const proposal = { kind: 'proposta', id: 'p1', cardId: 'c3', cardName: 'Minha Carta', ownerId: 'u123', before: { name: 'Minha Carta', category: 'dano', cost: 3, power: 2, effect: '', flavor: '' }, after: { name: 'Minha Carta', category: 'dano', cost: 2, power: 2, effect: '', flavor: '' }, at: Date.now(), status: 'pendente', from: 'other', fromName: 'Bia' };
const receive = async () => { ev(`(() => { const patch = {}; const received = []; oblivionApplyPayload(patch, { oblivionInbox: [] }, ${JSON.stringify(JSON.stringify(proposal))}, received); saveEconomy(patch); })()`); await sleep(150); ev('renderArenaCardsUI()'); };
await receive();
assert.ok(!$('#arena-oblivion-proposals').hidden, 'proposta aparece na aba Cartas');
assert.ok($('#arena-oblivion-proposals').textContent.includes('Minha Carta') && $('#arena-oblivion-proposals').textContent.includes('custo 3 → 2'), 'mostra quem quer o quê');
assert.ok($('#arena-oblivion-proposals').textContent.includes('Recuo ativo'), 'o recuo do Retrasar ainda está valendo: nada de botões');
await ev('oblivionDecideProposal("p1", true)');
assert.equal(store.cards.c3.cost, 3, 'com recuo ativo, a aprovação é recusada');
await setObv({ recuo: 0 });
ev('renderArenaCardsUI()');
$('[data-obv-decline="p1"]').click();
await sleep(200);
assert.equal(me().oblivionInbox.length, 0, 'recusar limpa a proposta');
assert.equal(store.cards.c3.cost, 3, 'recusar não muda a carta');
await receive();
$('[data-obv-approve="p1"]').click();
await sleep(250);
assert.equal(store.cards.c3.cost, 2, 'aprovar aplica a alteração');
assert.equal(me().oblivionInbox.length, 0, 'proposta aprovada sai da caixa');
assert.ok(giftsTo('other').some((g) => JSON.parse(g.marketId).kind === 'aprovado'), 'o proponente é avisado');
console.log('✓ propostas: aparecem na Arena, recusar não muda a carta, aprovar aplica e avisa quem propôs');

// =====================================================================
// 9) FERIMENTOS: derrota na Arena
// =====================================================================
await ev('oblivionCheckLosses([{ id: "m1", status: "finished", winner: "other", potGold: 100 }, { id: "m2", status: "settled", winner: "other", potGold: 0 }, { id: "m3", status: "finished", winner: "other", potGold: 0 }])');
assert.deepEqual(obv().wounds.map((w) => w.sev), ['critico', 'grave', 'grave'], 'derrota com aposta = crítico; sem aposta = grave');
await ev('oblivionCheckLosses([{ id: "m1", status: "finished", winner: "other", potGold: 100 }])');
assert.equal(obv().wounds.length, 3, 'a mesma partida não conta duas vezes');
await setObv({ lastTurnAt: Date.now() - 125000, age: 26 });
await ev('oblivionTickOnce()');
assert.deepEqual([obv().age, obv().wounds.map((w) => w.sev)], [30, ['grave']], '2 voltas ferido: +4 anos e o crítico curado primeiro');
console.log('✓ ferimentos: derrota vira ferimento; ferido, a idade sobe 2 anos por minuto e cura 1 por minuto');

// =====================================================================
// 10) TROCA DE MÃOS: quem perde o item perde o app e o domínio
// =====================================================================
// (a) eu entrego o Relógio para Bia: fica o presente; meu estado guarda para quem foi
await setObv({ cycles: 9, skills: { ...obv().skills, reserva: 2 }, mech: { ...obv().mech, 3: { uses: 5, level: 2 } }, age: 41, wounds: [{ sev: 'grave', at: Date.now() }] });
const mine = JSON.parse(JSON.stringify(obv()));
store.users.other = { name: 'Bia', inv: { [W]: 1 }, oblivion: { ...mine, holder: 'other', holderName: 'Bia' } };
store.gifts.g1 = { from: 'u123', fromName: 'Ana', to: 'other', status: 'pending', createdAt: { toMillis: () => Date.now() }, materialId: W, materialQty: 1 };
delete me().inv[W];
await setObv({ handedTo: 'other' });
assert.equal($('#app-grid [data-open-app="oblivion"]'), null, 'sem o item, o app some da grade na hora');
ev('openApp("oblivion")'); await sleep(350);   // closeApp anima 240ms
assert.ok(!$('#app-oblivion').classList.contains('active'), 'o app que estava aberto fechou sozinho, e não abre de novo');
await ev('oblivionBootstrap()');
assert.equal(me().oblivion, null, 'quem entregou perde o estado (o app e o domínio)');
// (b) Bia me devolve: eu recebo o item e a memória dele
store.gifts.g2 = { from: 'other', fromName: 'Bia', to: 'u123', status: 'pending', createdAt: { toMillis: () => Date.now() }, materialId: W, materialQty: 1 };
await ev('claimGifts()');
assert.equal(me().inv[W], 1, 'presente resgatado: o Relógio está no meu baú');
assert.deepEqual([obv().holder, obv().holderName, obv().cycles, obv().skills.reserva, obv().mech[3].level, obv().age, obv().energy, obv().wounds.length], ['u123', 'Ana', 9, 2, 2, 26, 14, 0], 'herda ciclos, habilidades e níveis; idade e ferimentos zeram');
assert.ok($('#app-grid [data-open-app="oblivion"]'), 'o app Relógio voltou para a minha grade');
console.log('✓ troca de mãos: ciclos e habilidades vão junto; quem entrega perde o app e o domínio');

// =====================================================================
// 11) REGISTRO DE UNICIDADE (regras v5.4.0 publicadas)
// =====================================================================
rulesPublished = true;
delete me().inv[W];
delete store.users.other.inv[W];
delete store.users.other.oblivion;
me().oblivion = null; await reload();
assert.ok((await forge('oblivio')).includes('forjado'), 'com as regras novas, a forja cria o registro');
assert.deepEqual([store.oblivion_weapons[W].holder, me().inv[W]], ['u123', 1], 'registro criado e item no baú');
assert.ok((await forge('oblivio')).includes('já existe'), 'e nunca um segundo Relógio');
assert.equal(Object.keys(store.oblivion_weapons).length, 1, 'um único registro');
// o registro manda: com o item em trânsito (presente pendente, anúncio aberto) ou perdido, não se forja outro
delete me().inv[W]; await reload();
assert.ok((await forge('oblivio')).includes('já existe'), 'registro presente: nada de segunda forja, mesmo com o item fora dos baús');
assert.equal(me().inv[W] || 0, 0, 'nenhum item duplicado');
delete store.oblivion_weapons[W];   // "perder" a arma de vez: o dono apaga o documento no Console
me().oblivion = null; await reload();
assert.ok((await forge('oblivio')).includes('forjado'), 'depois de apagar o registro, a forja volta a funcionar');
console.log('✓ registro de unicidade: com as regras novas, a forja é única no banco');

console.log('🎉 PROBE v10 PASSOU — Relógio de Bolso: dados, mostrador, 12 mecanismos, propostas, ferimentos, troca de mãos e unicidade');
process.exit(0);
