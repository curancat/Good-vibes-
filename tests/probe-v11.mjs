/* Probe v11 (v9.0.0) — ARMAS DO OBLÍVIO: o Relógio de Bolso quebra o tempo do app inteiro (dados + jogo de verdade, jsdom) */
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
const store = { users: {}, gifts: {}, market: {}, arena_matches: {}, oblivion_weapons: {}, posts: {}, chats_global: {} };
let seq = 0;
let rulesPublished = false;   // regras v5.4.0 publicadas? (coleção oblivion_weapons)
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
const doc = (db, col, id) => ({ col, id });
const docsOf = (col) => Object.entries(globalThis.__store[col] || {}).map(([id, d]) => ({ id, data: () => d, ref: { col, id } }));
const snapOf = (ref) => { const d = globalThis.__store[ref.col]?.[ref.id]; return { exists: () => d !== undefined, data: () => d, id: ref.id, ref }; };
const getDoc = async (ref) => {
  if (ref.col === 'oblivion_weapons' && !globalThis.__rulesPublished) throw new Error('Missing or insufficient permissions.');
  return snapOf(ref);
};
const getDocs = async (q) => {
  let docs = docsOf(q.col);
  for (const f of q.filters) docs = docs.filter((x) => x.data()[f[0]] === f[2]);
  return { empty: docs.length === 0, docs, size: docs.length, forEach: (fn) => docs.forEach(fn) };
};
const addDoc = async (colRef, data) => { const id = 'id' + (++globalThis.__seq); const m = globalThis.__store[colRef.col] = globalThis.__store[colRef.col] || {}; m[id] = { ...data }; return { id }; };
const setDoc = async (ref, patch) => { const m = globalThis.__store[ref.col] = globalThis.__store[ref.col] || {}; m[ref.id] = { ...(m[ref.id] || {}), ...patch }; };
const updateDoc = setDoc;
const deleteDoc = async (ref) => { const m = globalThis.__store[ref.col]; if (m) delete m[ref.id]; };
const query = (colRef, ...rest) => ({ col: colRef.col, filters: rest.filter((r) => Array.isArray(r)) });
const where = (f, op, v) => [f, op, v];
const orderBy = () => ({});
const limit = (n) => ({ limit: n });
const feedSnap = () => { const docs = docsOf('posts').sort((a, b) => (b.data().timestamp?.toMillis?.() || 0) - (a.data().timestamp?.toMillis?.() || 0)); return { docs, empty: docs.length === 0, docChanges: () => [] }; };
const onSnapshot = (q, cb) => { if (q.col === 'posts') setTimeout(() => cb(feedSnap()), 0); return () => {}; };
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
// Relógio de verdade: o app cria um intervalo de 1 s para o ponteiro dos segundos.
// Aqui nenhum intervalo roda sozinho — o teste avança o tempo chamando oblivionTickOnce().
window.__intervals = [];
window.setInterval = (fn, ms) => { window.__intervals.push({ fn, ms }); return window.__intervals.length; };
window.Math.random = () => 0.5;   // determinístico: pagamento, embaralhamento e desvio previsíveis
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
const ECO = window.GV_ECO;
/* muda o meu doc e recarrega a economia (é o que o app faria ao abrir) */
const reload = () => ev('reloadEconomyFromServer()');
const setObv = async (patch) => { me().oblivion = { ...me().oblivion, ...patch }; await reload(); };
const setEco = async (patch) => { Object.assign(me(), patch); await reload(); };
const feed = async () => { ev('loadFeed()'); await sleep(40); };   // o app recebe o feed de novo
const feedOrder = () => Object.entries(store.posts).sort((a, b) => (b[1].timestamp?.toMillis?.() || 0) - (a[1].timestamp?.toMillis?.() || 0)).map(([id]) => id);
const domFeed = () => $$('#feed-container > .post').map((p) => p.dataset.postId);
const ownPosts = () => Object.entries(store.posts).filter(([, p]) => p.userId === 'u123');
const giftsTo = (uid) => Object.values(store.gifts).filter((g) => g.to === uid && g.status === 'pending');

// =====================================================================
// 1) DADOS PUROS: as regras do Relógio
// =====================================================================
const data = ev(`(() => {
  const O = window.GV_OBLIVION;
  const out = {};
  out.hours = O.MECHANISMS.map((m) => m.hour).sort((a, b) => a - b);
  out.bad = O.MECHANISMS.filter((m) => !m.name || !m.text || !(m.cost >= 0)).map((m) => m.hour);
  out.costs = Object.fromEntries(O.MECHANISMS.map((m) => [m.hour, m.cost]));
  out.cardish = O.MECHANISMS.filter((m) => /carta|deck|arena/i.test(m.id + ' ' + m.name + ' ' + m.text)).map((m) => m.hour);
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
  // texto: Fratura e Desvio
  out.split = O.splitText('o relogio quebrou o tempo do app inteiro hoje');
  out.splitShort = [O.splitText('curto'), O.splitText('palavragrandona'), O.splitText('   ')];
  out.splitJoin = (() => { const t = 'um dois tres quatro cinco seis sete oito nove dez onze doze'; const p = O.splitText(t); return p && p.join(' ') === t; })();
  out.scr = O.scramble('o relogio quebrou o tempo');
  out.scrSame = O.scramble('o relogio quebrou o tempo').split(' ').slice().sort().join(' ') === 'o relogio quebrou o tempo'.split(' ').slice().sort().join(' ');
  out.scrOne = [O.scramble('amor'), O.scramble('')];
  out.sale = [O.salePctFor(1), O.salePctFor(2), O.salePctFor(3)];
  // normalização
  const n = O.normalizeState({ v: 1, age: 99, energy: 999, cycles: -3, skills: { reserva: 42 }, mech: { 1: { uses: 20 } }, wounds: [{ sev: 'x' }, { sev: 'grave' }], mode12: 'nada' }, 'u2', 'Bia', 500);
  out.norm = [n.age, n.energy, n.cycles, n.skills.reserva, n.mech[1].level, n.wounds.length, n.mode12, n.holder, n.holderName, n.since];
  out.normGarbage = O.normalizeState({ v: 2 }, 'u2', 'Bia', 500).age;
  out.normOld = Object.keys(O.normalizeState({ v: 1, stasis: [1], journal: [2], recuo: 3, balbucio: 'x', postMoves: [{ ids: ['a'] }, null, { kind: 'eco', ids: [] }] }, 'u2', 'Bia', 500)).filter((k) => ['stasis', 'journal', 'recuo'].includes(k));
  out.normNew = (() => { const x = O.normalizeState({ v: 1, balbucio: 'x', postMoves: [{ ids: ['a'] }, null, { kind: 'eco', ids: [] }] }, 'u2', 'Bia', 500); return [x.balbucio, x.postMoves.length]; })();
  out.noCardApi = ['cardFields', 'cardSig', 'CHANGES', 'CARD_SOFT_CAP', 'STASIS_MAX', 'ANCHOR_MAX', 'JOURNAL_MAX'].filter((k) => k in O);
  return out;
})()`);
assert.deepEqual(data.hours, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'um mecanismo por hora do mostrador');
assert.deepEqual(data.bad, [], 'todo mecanismo tem nome, texto e custo');
assert.deepEqual(data.costs, { 1: 3, 2: 6, 3: 4, 4: 5, 5: 3, 6: 5, 7: 4, 8: 2, 9: 5, 10: 4, 11: 6, 12: 0 }, 'custos base');
assert.deepEqual(data.cardish, [], 'nenhum mecanismo fala de cartas ou da Arena');
assert.deepEqual(data.noCardApi, [], 'a API de cartas saiu dos dados');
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
assert.deepEqual(data.split, ['o relogio quebrou o tempo', 'do app inteiro hoje'], 'Fratura: racha no espaço mais perto do meio');
assert.deepEqual(data.splitShort, [null, null, null], 'post curto ou de uma palavra só não racha');
assert.ok(data.splitJoin, 'os dois pedaços formam o post original');
assert.deepEqual(data.scr, 'o o relogio tempo quebrou', 'Desvio: palavras trocadas');
assert.ok(data.scrSame, 'Desvio: as mesmas palavras, em outra ordem');
assert.deepEqual(data.scrOne, ['roma', ''], 'Desvio: uma palavra só vira de trás para frente');
assert.deepEqual(data.sale, [0.3, 0.4, 0.5], 'Âncora: 30%, 40% e 50% de desconto por nível');
assert.deepEqual(data.norm, [50, 17, 0, 5, 3, 1, 'rejuvenescer', 'u2', 'Bia', 500], 'normalização: limites, níveis recalculados, dono novo');
assert.equal(data.normGarbage, 26, 'estado inválido vira relógio novo');
assert.deepEqual(data.normOld, [], 'estado da v8 (cartas) não deixa campos velhos');
assert.deepEqual(data.normNew, [false, 2], 'normalização: balbucio só booleano; mexidas inválidas saem');
console.log('✓ dados: 12 mecanismos sem cartas, custos por ciclo/nível, idade, ferimentos, interferência, ponteiros, habilidades, Fratura e Desvio');

// =====================================================================
// 2) ESTÁTICO: o app e as regras têm o que precisam
// =====================================================================
assert.ok(html.includes('<script src="js/oblivion-data.js"></script>'), 'index.html carrega os dados do Relógio');
assert.ok(html.includes('id="app-oblivion"') && html.includes('id="oblivion-popup"'), 'app e modal no HTML');
assert.ok(!html.includes('arena-oblivion-proposals'), 'a caixa de propostas de cartas saiu do HTML');
assert.ok(!js.includes('oblivionLoadCards') && !js.includes('renderOblivionProposals') && !js.includes('obvAlter'), 'o app não tem mais mecanismos de cartas');
assert.ok(readFileSync(`${root}/sw.js`, 'utf8').includes("'./js/oblivion-data.js'"), 'service worker guarda o arquivo novo');
const css = readFileSync(`${root}/css/style.css`, 'utf8');
assert.ok(css.includes('.tile-oblivion') && css.includes('#obv-penumbra') && css.includes('.post-obv-tag') && css.includes('.obv-feed-banner'), 'CSS do ícone, da penumbra, do selo e do aviso do feed');
const rules = readFileSync(`${root}/firestore.rules`, 'utf8');
assert.ok(rules.includes('match /oblivion_weapons/{weaponId}'), 'regras: registro de unicidade');
const postsRule = rules.slice(rules.indexOf('match /posts/{postId}'), rules.indexOf('match /comments/{commentId}'));
assert.ok(postsRule.includes('allow delete: if signedIn() && resource.data.userId == request.auth.uid'), 'regras: o autor apaga o próprio post (Fratura e Retrasar)');
assert.ok(/buffValue\('oblivion_luz'\)/.test(js) && /oblivionArmedNow\(\)/.test(js) && /oblivionNow\(\)\.doubleJob/.test(js) && /oblivionMutedNow\(\)/.test(js) && /obvSalePct\(\)/.test(js) && /OBV\.scramble/.test(js) && /obvPenumbraNow\(\)/.test(js), 'trabalho, coleta, Loja, Chat, Avisos e tela leem o Relógio');
console.log('✓ estático: HTML, CSS, service worker, regras e pontos de integração');

// =====================================================================
// 3) JOGO: sem o item, o app não existe
// =====================================================================
store.users.u123 = { gold: 5000, name: 'Ana' };
store.posts = {
  p1: { userId: 'other', authorName: 'Bia', text: 'post da bia', timestamp: tms(-30 * MIN), likes: 0, dislikes: 0 },
  p2: { userId: 'u123', authorName: 'Ana', text: 'o relogio quebrou o tempo do app inteiro hoje cedo', timestamp: tms(-20 * MIN), likes: 3, dislikes: 0, mediaUrl: '' },
  p3: { userId: 'other', authorName: 'Bia', text: 'outro post da bia', timestamp: tms(-10 * MIN), likes: 0, dislikes: 0 }
};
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
assert.deepEqual(domFeed(), ['p3', 'p2', 'p1'], 'feed na ordem do tempo, sem o Relógio');
assert.equal($('#obv-penumbra'), null, 'sem o Relógio: nada de penumbra');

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

// 9h Fratura: o último post racha em dois (o original é apagado)
const P2 = 'o relogio quebrou o tempo do app inteiro hoje cedo';
await topUp(); await use(9); await feed();
const frag = Object.entries(store.posts).filter(([, p]) => p.oblivion === 'fratura');
assert.equal(frag.length, 2, 'Fratura: dois pedaços');
assert.deepEqual(frag.map(([, p]) => p.text).join(' '), P2, 'os pedaços formam o post original');
assert.equal(frag[0][1].userId, 'u123', 'os pedaços são meus');
assert.equal(store.posts.p2, undefined, 'o post original foi apagado');
assert.equal(ownPosts().length, 2, 'só os dois pedaços são meus');
assert.deepEqual([obv().postMoves.length, obv().postMoves[0].kind, obv().postMoves[0].ids.length, obv().postMoves[0].original.text], [1, 'fratura', 2, P2], 'o Relógio lembra da fratura');
assert.ok($$('#feed-container .post-obv-tag').length === 2, 'os pedaços aparecem com o selo ⏱️ fratura');
await setObv({ energy: 1 }); await use(9);
assert.equal(Object.values(store.posts).filter((p) => p.oblivion === 'fratura').length, 2, 'sem energia: não racha de novo');

// 1h Retrasar: desfaz a fratura e vira o feed de trás para frente
await topUp(); await use(1); await feed();
assert.equal(Object.values(store.posts).filter((p) => p.oblivion === 'fratura').length, 0, 'Retrasar: os pedaços sumiram');
assert.deepEqual(ownPosts().map(([, p]) => p.text), [P2], 'Retrasar: o post voltou inteiro');
assert.deepEqual([ownPosts()[0][1].likes, ownPosts()[0][1].userId], [3, 'u123'], 'com as curtidas de antes');
assert.equal(obv().postMoves.length, 0, 'nada mais para desfazer');
assert.ok(obv().rewind > Date.now(), 'feed virado por 10 min');
assert.equal($('#feed-container > .obv-feed-banner')?.textContent.includes('voltou no tempo'), true, 'aviso no topo do feed');
assert.deepEqual(domFeed(), feedOrder().reverse(), 'feed de trás para frente');
await setObv({ rewind: 0 }); await ev('oblivionTickOnce()');
assert.deepEqual(domFeed(), feedOrder(), 'acabou o Retrasar: o feed volta à ordem do tempo');
assert.equal($('#feed-container > .obv-feed-banner'), null, 'sem aviso');

// 6h Eco: o último post é publicado de novo
await topUp(); await use(6); await feed();
const echo = Object.entries(store.posts).filter(([, p]) => p.oblivion === 'eco');
assert.deepEqual([echo.length, echo[0][1].text, echo[0][1].userId], [1, P2, 'u123'], 'Eco: cópia do meu último post');
assert.equal(ownPosts().length, 2, 'o original continua lá');
assert.equal(obv().postMoves.at(-1).kind, 'eco', 'o Relógio lembra do eco');
await topUp(); await use(1); await feed();
assert.equal(Object.values(store.posts).filter((p) => p.oblivion === 'eco').length, 0, 'Retrasar: o eco foi apagado');
assert.equal(ownPosts().length, 1, 'e o original fica');
await setObv({ rewind: 0 }); await ev('oblivionTickOnce()');
// sem post meu: não inventa
await setEco({}); store.posts = { p1: store.posts.p1 }; await feed();
await topUp(); await use(6);
assert.equal(ownPosts().length, 0, 'sem post meu, o Eco não faz nada');
store.posts.p2 = { userId: 'u123', authorName: 'Ana', text: P2, timestamp: tms(-20 * MIN), likes: 3, dislikes: 0, mediaUrl: '' };
store.posts.p3 = { userId: 'other', authorName: 'Bia', text: 'outro post da bia', timestamp: tms(-10 * MIN), likes: 0, dislikes: 0 };
await feed();

// 8h Desvio: a próxima mensagem sai com as palavras trocadas
await topUp(); await use(8);
assert.equal(obv().balbucio, true, 'Desvio armado');
assert.equal(await ev('sendChatMessageText("o relogio quebrou o tempo")'), true);
assert.equal(Object.values(store.chats_global).at(-1).text, 'enc(o o relogio tempo quebrou)', 'a mensagem saiu trocada');
await sleep(80);
assert.equal(obv().balbucio, false, 'o Desvio se gasta na mensagem');
await ev('sendChatMessageText("oi tudo bem")');
assert.equal(Object.values(store.chats_global).at(-1).text, 'enc(oi tudo bem)', 'a seguinte sai normal');
await topUp(); await use(8);
await ev('sendChatMessageText("https://exemplo.com/foto.png")');
assert.equal(Object.values(store.chats_global).at(-1).text, 'enc(https://exemplo.com/foto.png)', 'link de foto fica intacto');
assert.equal(obv().balbucio, true, 'e o Desvio continua armado para a próxima mensagem de verdade');
await ev('sendChatMessageText("amor")');
assert.equal(Object.values(store.chats_global).at(-1).text, 'enc(roma)', 'uma palavra só vira de trás para frente');
await sleep(80);
assert.equal(obv().balbucio, false, 'e o Desvio se gasta');

// 5h Estase: os avisos congelam
await topUp(); await use(5);
assert.ok(obv().mute > Date.now(), 'Estase: avisos congelados');
ev('setBadge("notifications", 0)');
const n0 = $$('#notifications-list .notif-item').length;
ev('pushNotification({ title: "Teste", body: "nao deve aparecer" })');
assert.equal($('[data-badge="notifications"]').textContent, '0', 'Estase: o aviso não chega (o badge não sobe)');
assert.equal($$('#notifications-list .notif-item').length, n0, 'nem entra na lista');
assert.ok(!$$('#toast-container .toast-text').some((t) => t.textContent.includes('nao deve aparecer')), 'nem toast');
await setObv({ mute: 0 });
ev('pushNotification({ title: "Teste", body: "agora aparece" })');
assert.equal($('[data-badge="notifications"]').textContent, '1', 'sem Estase: o aviso chega');
assert.equal($$('#notifications-list .notif-item').length, n0 + 1, 'e entra na lista');

// 4h Acelerador: o próximo trabalho rende em dobro
await setEco({ buffs: [], jobCd: {}, gold: 1000 });
const basePay = (j) => Math.floor(j.goldMin + 0.5 * (j.goldMax - j.goldMin + 1));
await topUp(); await use(4);
assert.equal(obv().doubleJob, true, 'Acelerador armado');
await ev(`doJob("${ECO.JOBS[0].id}")`);
assert.equal(me().gold, 1000 + 2 * basePay(ECO.JOBS[0]), 'Acelerador: pagamento em dobro');
assert.equal(obv().doubleJob, false, 'o Acelerador se gasta no primeiro trabalho');
await ev(`doJob("${ECO.JOBS[1].id}")`);
assert.equal(me().gold, 1000 + 2 * basePay(ECO.JOBS[0]) + basePay(ECO.JOBS[1]), 'sem Acelerador: pagamento normal');

// 7h Âncora: desconto na Loja + ponto de retorno; 2h Retorno: volta ao ponto
await setEco({ buffs: [], jobCd: {}, gold: 100000, cosmetics: [] });   // ponto limpo: sem recargas
await topUp(); await use(7);
assert.deepEqual([obv().sale > Date.now(), obv().salePct], [true, 0.3], 'Âncora: 30% de desconto na Loja');
assert.ok(obv().point, 'Âncora marcou o ponto de retorno');
const cos = ECO.COSMETICS.filter((c) => c.price > 0).sort((a, b) => a.price - b.price)[0];
await ev(`buyCosmetic("${cos.id}")`);
assert.equal(me().gold, 100000 - Math.floor(cos.price * 0.7), 'Âncora: o cosmético saiu 30% mais barato');
assert.ok(me().cosmetics.includes(cos.id), 'e entrou no baú');
const pointStamina = obv().point.stamina;
await setEco({ jobCd: { [ECO.JOBS[0].id]: Date.now() + 10 * MIN }, stamina: 3, dishes: { 'x@1': 7 }, gold: 50 });
await topUp(); await use(2);
assert.deepEqual(me().jobCd, {}, 'Retorno: recargas de trabalho voltaram ao ponto');
assert.equal(me().stamina, pointStamina, 'Retorno: energia do Trabalho voltou ao ponto');
assert.deepEqual(me().dishes, {}, 'Retorno: despensa voltou ao ponto');
assert.equal(me().gold, 50, 'Retorno: gold não volta');
assert.equal(obv().point, null, 'o ponto se gasta');

// 10h Aurora: em mim e em outra pessoa
await setEco({ buffs: [], gold: 1000, jobCd: {} });
await topUp(); await use(10, { userUid: 'u123' });
const luz = me().buffs.find((b) => b.effectId === 'oblivion_luz');
assert.ok(luz && luz.value === 0.5, 'Aurora: +50% no ouro do trabalho');
const mat0 = Object.keys(ECO.MATERIAL_BY_ID)[0];
store.users.other = { name: 'Bia', gold: 777, inv: { [mat0]: 4 }, jobCd: { [ECO.JOBS[2].id]: Date.now() + 5 * MIN }, gatherCd: {}, farm: { plots: [] }, dishes: {} };
await topUp(); await use(10, { userUid: 'other' });
const aviso = giftsTo('other').at(-1);
assert.deepEqual([aviso.type, aviso.materialId, JSON.parse(aviso.marketId).kind], ['oblivion', 'aviso', 'luz'], 'Aurora: luz enviada para Bia');
assert.ok($('#obv-panels').textContent.includes('Rastros de Bia') && $('#obv-panels').textContent.includes('777'), 'Aurora: rastros de Bia no painel');
const recv = ev(`(() => { const patch = {}; const received = []; oblivionApplyPayload(patch, { buffs: [] }, ${JSON.stringify(aviso.marketId)}, received); return [patch.buffs[0].effectId, patch.buffs[0].value, received.length]; })()`);
assert.deepEqual(recv, ['oblivion_luz', 0.5, 1], 'quem recebe a luz ganha o bônus');
const old = ev(`(() => { const patch = {}; const received = []; oblivionApplyPayload(patch, { buffs: [] }, JSON.stringify({ kind: 'proposta', id: 'x' }), received); return [Object.keys(patch).length, received.length]; })()`);
assert.deepEqual(old, [0, 0], 'aviso antigo de proposta (v8) é ignorado');

// 11h Crepúsculo: o app inteiro sai do tempo
const canonApps = $$('#app-grid [data-open-app]').map((b) => b.dataset.openApp);
assert.equal(canonApps.length, 20, 'todos os ícones na grade (19 apps + Relógio)');
const canonFeed = feedOrder();
assert.deepEqual(domFeed(), canonFeed, 'antes: feed em ordem');
assert.deepEqual($$('#app-grid [data-open-app]').map((b) => b.dataset.openApp), canonApps, 'antes: ícones em ordem');
await topUp(); await use(11);
await setObv({ veilAt: Date.now() - 120 * MIN });   // (para o teste do relógio: a penumbra começou há 2 h)
assert.ok(obv().veil > Date.now(), 'Crepúsculo: penumbra ativa');
assert.ok($('#obv-penumbra'), 'tela em penumbra');
assert.notDeepEqual(domFeed(), canonFeed, 'feed fora de ordem');
assert.notDeepEqual($$('#app-grid [data-open-app]').map((b) => b.dataset.openApp), canonApps, 'ícones fora de ordem');
ev('tickClock()');
const hhmm = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const back = hhmm(new Date(2 * obv().veilAt - Date.now()));
assert.equal($('#lock-time').textContent, back, 'o relógio da tela anda para trás');
assert.notEqual(back, hhmm(new Date()), 'e está horas atrás do relógio de verdade');
assert.deepEqual((await ev('obvTraces("u123")')).lines, ['Penumbra: os rastros estão ocultos.'], 'quem me ilumina não vê meus rastros');
await setObv({ veil: 0 }); await ev('oblivionTickOnce()');
assert.equal($('#obv-penumbra'), null, 'acabou a penumbra: tela normal');
assert.deepEqual(domFeed(), canonFeed, 'feed de volta à ordem');
assert.deepEqual($$('#app-grid [data-open-app]').map((b) => b.dataset.openApp), canonApps, 'ícones de volta à ordem');
ev('tickClock()');
assert.equal($('#lock-time').textContent, hhmm(new Date()), 'relógio da tela normal de novo');

// penumbra + Retrasar ao mesmo tempo: no fim, tudo volta à ordem
await topUp(); await use(11); await topUp(); await use(1);
await feed(); await ev('oblivionTickOnce()');
assert.notDeepEqual(domFeed(), feedOrder(), 'penumbra e feed virado: fora de ordem');
assert.ok($('#feed-container > .obv-feed-banner'), 'com o aviso do feed virado');
await setObv({ veil: 0, rewind: 0 }); await ev('oblivionTickOnce()');
assert.deepEqual(domFeed(), feedOrder(), 'acabou tudo: feed na ordem do tempo');
assert.equal($('#feed-container > .obv-feed-banner'), null, 'e sem aviso');
assert.equal($('#obv-penumbra'), null, 'tela normal');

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
console.log('✓ os 12 mecanismos: Fratura, Retrasar, Eco, Desvio, Estase, Acelerador, Âncora, Retorno, Aurora, Crepúsculo, Alarme e Fragmentado — posts, chat, avisos, trabalho, Loja, conta e app inteiro');

// =====================================================================
// 8) FERIMENTOS: derrota na Arena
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
// 9) TROCA DE MÃOS: quem perde o item perde o app e o domínio
// =====================================================================
// (a) eu entrego o Relógio para Bia: fica o presente; meu estado guarda para quem foi
await setObv({ cycles: 9, skills: { ...obv().skills, reserva: 2 }, mech: { ...obv().mech, 3: { uses: 5, level: 2 } }, age: 41, wounds: [{ sev: 'grave', at: Date.now() }], balbucio: true, doubleJob: true, veil: Date.now() + 60000, postMoves: [{ kind: 'eco', ids: ['x'], at: 1 }] });
const mine = JSON.parse(JSON.stringify(obv()));
store.users.other = { name: 'Bia', inv: { [W]: 1 }, oblivion: { ...mine, holder: 'other', holderName: 'Bia' } };
store.gifts.g1 = { from: 'u123', fromName: 'Ana', to: 'other', status: 'pending', createdAt: { toMillis: () => Date.now() }, materialId: W, materialQty: 1 };
delete me().inv[W];
await setObv({ handedTo: 'other' });
assert.equal($('#app-grid [data-open-app="oblivion"]'), null, 'sem o item, o app some da grade na hora');
ev('openApp("oblivion")'); await sleep(350);   // closeApp anima 240ms
assert.ok(!$('#app-oblivion').classList.contains('active'), 'o app que estava aberto fechou sozinho, e não abre de novo');
await ev('oblivionTickOnce()');
assert.equal($('#obv-penumbra'), null, 'sem o item, a penumbra some');
await ev('oblivionBootstrap()');
assert.equal(me().oblivion, null, 'quem entregou perde o estado (o app e o domínio)');
// (b) Bia me devolve: eu recebo o item e a memória dele
store.gifts.g2 = { from: 'other', fromName: 'Bia', to: 'u123', status: 'pending', createdAt: { toMillis: () => Date.now() }, materialId: W, materialQty: 1 };
await ev('claimGifts()');
assert.equal(me().inv[W], 1, 'presente resgatado: o Relógio está no meu baú');
assert.deepEqual([obv().holder, obv().holderName, obv().cycles, obv().skills.reserva, obv().mech[3].level, obv().age, obv().energy, obv().wounds.length], ['u123', 'Ana', 9, 2, 2, 26, 14, 0], 'herda ciclos, habilidades e níveis; idade e ferimentos zeram');
assert.deepEqual([obv().balbucio, obv().doubleJob, obv().veil, obv().postMoves.length], [false, false, 0, 0], 'efeitos do dono anterior não vazam');
assert.ok($('#app-grid [data-open-app="oblivion"]'), 'o app Relógio voltou para a minha grade');
console.log('✓ troca de mãos: ciclos e habilidades vão junto; quem entrega perde o app e o domínio');

// =====================================================================
// 10) REGISTRO DE UNICIDADE (regras v5.4.0 publicadas)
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

console.log('🎉 PROBE v11 PASSOU — Relógio de Bolso: dados, mostrador, 12 mecanismos pelo app inteiro (posts, chat, avisos, trabalho, Loja, conta, penumbra), ferimentos, troca de mãos e unicidade');
process.exit(0);
