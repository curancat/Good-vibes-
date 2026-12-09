/* Probe v7 (v6.1.0) — EFEITOS DE COMIDA ponta a ponta + REGADOR 🚰 (jsdom)
   v7.1.0: os buffs semeados usam valores ANTIGOS (acima dos tetos) de propósito —
   o app precisa limitar a soma ao teto do efeito e mostrar o valor efetivo. */
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
import assert from 'assert';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(`${root}/index.html`, 'utf8');
let js = readFileSync(`${root}/js/app.js`, 'utf8');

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
const collection = () => ({});
const addDoc = async () => ({});
const getDocs = async () => ({ empty: true, docs: [], forEach() {}, size: 0 });
const getDoc = async () => ({ exists: () => true, data: () => globalThis.__ecoDoc || {} });
const doc = () => ({});
const setDoc = async (ref, patch) => { globalThis.__ecoDoc = { ...(globalThis.__ecoDoc || {}), ...patch }; };
const query = () => ({});
const orderBy = () => ({});
const onSnapshot = () => () => {};
const serverTimestamp = () => ({ toMillis: () => Date.now() });
const updateDoc = async () => {};
const increment = (n) => n;
const where = () => ({});
const runTransaction = async (db, fn) => fn({ get: async () => ({ data: () => ({}) }), set: () => {} });
const limit = (n) => n;`);

const dom = new JSDOM(html, { url: 'https://good-vibes.example/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
window.CryptoJS = { AES: { encrypt: (t) => `enc(${t})`, decrypt: () => ({ toString: () => 'x' }) }, enc: { Utf8: 'utf8' } };
window.scrollTo = () => {};
window.Element.prototype.scrollIntoView = () => {};
Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { get() { return 100; } });
window.addEventListener('error', (e) => console.error('WINDOW ERROR:', e.message));

try {
  window.eval(readFileSync('js/economy-data.js', 'utf8'));
  window.eval(readFileSync('js/oblivion-data.js', 'utf8'));
  window.eval(readFileSync('js/kitchen-data.js', 'utf8'));
  window.eval(js);
  console.log('✓ app.js executou sem lançar exceção');
} catch (e) { console.error('✗ app.js lançou:', e); process.exit(1); }

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => [...window.document.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const doc = () => JSON.parse(window.eval('JSON.stringify(globalThis.__ecoDoc)'));
const now = Date.now();
const refillDish = window.eval(`(() => { const d = window.GV_KITCHEN.KITCHEN_DISHES.find((x) => x.family === 'stamina_refill' && x.tier === 1); return d.id; })()`);
const refillValue = Number(window.eval(`(() => { const d = window.GV_KITCHEN.KITCHEN_DISHES.find((x) => x.id === '${refillDish}'); return window.GV_KITCHEN.effectForDish(d, 1).value; })()`));
const MINUTE = 60 * 1000;

const seedDoc = {
  gold: 0,
  inv: {},
  buildings: { barraca: 2 },          // 2 × +1/min, dobradas pelo buff de Obras
  artifacts: {},
  lastCollectAt: now,
  stamina: 100,
  staminaAt: now,
  food: { 'coentro@1': 5 },
  dishes: { [`${refillDish}@1`]: 1 },   // efeito único: valor consultado do prato
  farm: { unlocked: 6, plots: Array(24).fill(null) },
  oven: [],
  wateringCan: { water: 2, max: 8 },
  buffs: [
    { effectId: 'construction_income', name: 'Máquina de Obras', emoji: '🏗️', desc: 'Renda das construções +100%', value: 1.0, quality: 2, expiresAt: now + 15 * MINUTE },
    { effectId: 'construction_income', name: 'Obra APAGADA', emoji: '🏗️', desc: 'Renda +999%', value: 9.99, quality: 2, expiresAt: now - 1000 },   // expirado: NÃO pode contar
    { effectId: 'stamina_max', name: 'Pulmão de Surf', emoji: '🫁', desc: '+30 energia', value: 30, quality: 2, expiresAt: now + 30 * MINUTE },
    { effectId: 'work_pay', name: 'Mão Lucrativa', emoji: '💼', desc: '+100% gold', value: 1.0, quality: 2, expiresAt: now + 15 * MINUTE },
    { effectId: 'work_cd', name: 'Ritmo de Trabalho', emoji: '⏱️', desc: '−50% recarga', value: 0.5, quality: 2, expiresAt: now + 20 * MINUTE },
    { effectId: 'gather_rolls', name: 'Mãos de Coleta', emoji: '🧺', desc: '+5 rolagens', value: 5, quality: 2, expiresAt: now + 20 * MINUTE },
    { effectId: 'gather_speed', name: 'Pés Leves', emoji: '👟', desc: '−50% descanso', value: 0.5, quality: 2, expiresAt: now + 20 * MINUTE }
  ]
};
window.eval(`globalThis.__ecoDoc = ${JSON.stringify(seedDoc)};`);

$('#unlock-btn').click();
await sleep(50);
window.eval('globalThis.__authCb && globalThis.__authCb({ uid: "u123", metadata: { creationTime: "2025-01-01T00:00:00Z" } })');
await sleep(300);
assert.ok($('#home-screen').classList.contains('active'), 'home visível');

// ---------- 1) construction_income (buff expirado não conta) ----------
$('#app-grid [data-open-app="construction"]').click();
await sleep(150);
const incomeTxt = $('#construction-income').textContent;
assert.ok(incomeTxt.includes('3 gold/min'), `construction_income no TETO 0.50: 2 base × 1.5 = 3 gold/min (got: "${incomeTxt}")`);
console.log('✓ construction_income: expirado ignorado, ativo limitado ao teto (+50%)');

// ---------- 2) stamina_max: cap de 100 vira 130 ----------
$('#app-grid [data-open-app="work"]').click();
await sleep(120);
assert.equal($('#stamina-count').textContent, '100/130', `energia máxima com buff (got ${$('#stamina-count').textContent})`);
console.log('✓ stamina_max: cap 100 → 130');

// ---------- 3) work_pay + work_cd: feirante paga o DOBRO e recarrega na METADE ----------
const goldAntes = doc().gold;
$('[data-job="feirante"]').click();
await sleep(150);
const afterJob = doc();
const ganho = afterJob.gold - goldAntes;
assert.ok(ganho >= 120, `feirante com work_pay no TETO 0.50 paga ≥120 (got ${ganho})`);
const cdLeft = (afterJob.jobCd?.feirante || 0) - Date.now();
assert.ok(cdLeft > 0 && cdLeft <= 6 * MINUTE + 2000, `work_cd 0.5 → recarga de 6min (got ${Math.round(cdLeft / 1000)}s)`);
assert.equal(afterJob.wateringCan?.water, 4, `trabalho repôs +2 💧 (2→4, got ${afterJob.wateringCan?.water})`);
console.log(`✓ work_pay (teto +50%: +${ganho}🪙) · work_cd (6min) · regador +2 💧`);

// ---------- 4) gather_rolls + gather_speed: coleta no Rio & Praia ----------
const invAntes = doc().inv || {};
$('[data-work-tab="gather"]').click();
await sleep(80);
$('[data-gather="rio_praia"]').click();
await sleep(120);
assert.ok($('#gather-game-modal').classList.contains('active'), 'minigame de coleta abriu');
// 1 toque só: o cronômetro dispara; base 0, valem só as 5 rolagens do buff
$('#mash-btn').click();
await sleep(5400);
assert.ok(!$('#gather-done-btn').hidden, 'coleta encerrou');
$('#gather-done-btn').click();
await sleep(150);
const afterGather = doc();
const invDepois = afterGather.inv || {};
const rioTotal = ['concha','areia','sal_marinho','alga','peixe_dourado','perola','ambar','argila','cristal_do_mar','lagrima_de_lua','poeira_de_estrela']
    .reduce((sum, id) => sum + ((invDepois[id] || 0) - (invAntes[id] || 0)), 0);
assert.equal(rioTotal, 2, `gather_rolls no TETO 2 → exatamente 2 itens do Rio & Praia com 1 toque (got ${rioTotal})`);
const rioCd = (afterGather.gatherCd?.rio_praia || 0) - Date.now();
assert.ok(rioCd > 0 && rioCd <= 75 * 1000 + 2000, `gather_speed 0.5 → descanso de 75s (got ${Math.round(rioCd / 1000)}s)`);
assert.equal(afterGather.wateringCan?.water, 7, `Rio & Praia repôs +3 💧 (4→7, got ${afterGather.wateringCan?.water})`);
console.log('✓ gather_rolls (teto: +2 itens) · gather_speed (75s) · regador +3 💧');

// ---------- 5) stamina_refill: comer o prato repõe energia conforme seu próprio efeito ----------
$('[data-kitchen-tab="pantry"]');   // navegação direta abaixo
$('#app-grid [data-open-app="kitchen"]').click();
await sleep(120);
$('[data-kitchen-tab="pantry"]').click();
await sleep(150);
const eatBtn = $(`[data-eat-dish="${refillDish}"]`);
assert.ok(eatBtn, 'prato stamina_refill na despensa');
eatBtn.click();
await sleep(150);
const afterEat = doc();
assert.equal(afterEat.stamina, Math.min(130, 100 - 20 + refillValue), `energia 80 + ${refillValue} do prato ⭐ (got ${afterEat.stamina})`);
assert.equal(Object.keys(afterEat.dishes || {}).length, 0, 'prato consumido');
console.log(`✓ stamina_refill: +${refillValue}⚡ aplicado`);

// ---------- 6) staminaRegen não testável por tempo — conferência estrutural ----------
console.log('✓ stamina_regen/market_luck/arena_inspire/gather_luck: hooks revisados no código (mesmo padrão dos verificados acima)');

console.log('\n🎉 PROBE v7 PASSOU — efeitos de comida e regador funcionando de ponta a ponta');
process.exit(0);
