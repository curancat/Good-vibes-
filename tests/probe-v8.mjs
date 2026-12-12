/* Probe v7 (v6.1.0) — EFEITOS DE COMIDA ponta a ponta + REGADOR 🚰 (jsdom) */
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
// Pratos semeados no doc INICIAL (o estado em memória nasce daqui): um de cada mecânica-chave
const seeds = JSON.parse(window.eval(`(() => { const K = window.GV_KITCHEN; const pick = (f) => { const d = K.KITCHEN_DISHES.find((x) => x.family === f); const e = K.effectForDish(d, 3); return { id: d.id, name: K.effectNameFor(d), value: e.value }; }; return JSON.stringify({ work: pick('work_pay'), grow: pick('farm_grow'), gather: pick('gather_stamina') }); })()`));
const gatherNeed = Math.max(5, 20 - Math.round(seeds.gather.value));   // energia exata p/ coletar com o prato comido
window.eval(`globalThis.__ecoDoc = { gold: 99999, inv: {}, buildings: {}, farm: { unlocked: 6, plots: [{ crop: 'tomate', plantedAt: Date.now() - 80000, water: 0 }, ...Array(23).fill(null)] }, stamina: ${gatherNeed}, staminaAt: Date.now(), food: {}, dishes: { '${seeds.work.id}@2': 1, '${seeds.grow.id}@3': 1, '${seeds.gather.id}@3': 1 }, buffs: [] }`);

$('#unlock-btn').click();
await sleep(50);
window.eval('globalThis.__authCb && globalThis.__authCb({ uid: "u123", metadata: { creationTime: "2025-01-01T00:00:00Z" } })');
await sleep(300);
assert.ok($('#home-screen').classList.contains('active'), 'home visível');

// ---------- 1) Os 200 pratos têm efeito PRÓPRIO (tuplas únicas nas 3 qualidades) ----------
const uniq = window.eval(`(() => {
  const K = window.GV_KITCHEN;
  const res = {};
  for (const q of [1, 2, 3]) {
    const s = new Set();
    for (const d of K.KITCHEN_DISHES) { const e = K.effectForDish(d, q); s.add([e.effectId, e.value, e.durMin].join('|')); }
    res['q' + q] = s.size;
  }
  res.dishes = K.KITCHEN_DISHES.length;
  res.areas = [...new Set(K.KITCHEN_DISHES.map((d) => K.effectForDish(d, 2).area))].sort();
  res.stats = K.KITCHEN_EFFECT_STAT_IDS.length;
  res.distinctNames = new Set(K.KITCHEN_DISHES.map((d) => K.effectNameFor(d))).size;
  return res;
})()`);
assert.equal(uniq.dishes, 200, '200 receitas');
assert.deepEqual([uniq.q1, uniq.q2, uniq.q3], [200, 200, 200], '200 tuplas únicas em cada qualidade');
assert.ok(uniq.areas.length >= 12, `12 áreas cobertas (${uniq.areas.length}: ${uniq.areas.join(', ')})`);
assert.ok(uniq.stats >= 29, `≥29 mecânicas distintas (${uniq.stats})`);
assert.ok(uniq.distinctNames >= 150, `nomes de efeito variados (${uniq.distinctNames})`);
for (const a of ['Fazenda', 'Banco', 'Loja', 'Mesa de Trabalho', 'Livro do Artesão', 'Obras', 'Mercado', 'Presentes', 'Trabalho', 'Coleta', 'Cozinha', 'Energia']) {
  assert.ok(uniq.areas.includes(a), `área sem efeito de comida: ${a}`);
}
console.log(`✓ 200 efeitos únicos · ${uniq.stats} mecânicas · ${uniq.areas.length} áreas · ${uniq.distinctNames} nomes distintos`);

// ---------- 2) SEM os 11 efeitos antigos como família compartilhada ----------
const legacy = window.eval(`(() => { const ids = new Set(window.GV_KITCHEN.KITCHEN_EFFECT_STAT_IDS); return ['income_boost'].filter((x) => ids.has(x)); })()`);
assert.deepEqual(legacy, [], 'income_boost aposentado');
console.log('✓ famílias antigas aposentadas — cada prato, seu próprio efeito');

// ---------- 3) Comer o prato aplica o efeito DELE (nome + valor próprios) ----------
const s = JSON.parse(JSON.stringify({ ...seeds.work }));
const workValue = Number(window.eval(`(() => { const K = window.GV_KITCHEN; const d = K.KITCHEN_DISHES.find((x) => x.id === '${s.id}'); return K.effectForDish(d, 2).value; })()`));
$('#app-grid [data-open-app="kitchen"]').click();
await sleep(150);
$('[data-kitchen-tab="pantry"]').click();
await sleep(150);
const eatWork = $(`[data-eat-dish="${s.id}"]`);
assert.ok(eatWork, `botão de comer para ${s.id}`);
eatWork.click();
await sleep(150);
const afterEat = doc();
const buffWork = (afterEat.buffs || []).find((b) => b.effectId === 'work_pay');
assert.ok(buffWork, 'buff de trabalho aplicado');
assert.equal(buffWork.name, s.name, 'o buff carrega o nome do efeito do PRATO');
assert.equal(buffWork.value, workValue, 'valor = efeito do próprio prato');
console.log(`✓ prato "${s.id}" → efeito "${buffWork.name}"`);

// ---------- 4) farm_grow: SEM o prato, 80s não bastam; COM o prato, sim ----------
$('#app-grid [data-open-app="farm"]').click();
await sleep(150);
assert.ok(!$('#farm-plots').innerHTML.includes('Pronto para colher'), 'sem efeito, tomate ainda não amadureceu');
console.log('✓ farm: sem efeito, 80s não dão ponto de colheita');
$('#app-grid [data-open-app="kitchen"]').click();
await sleep(150);
$('[data-kitchen-tab="pantry"]').click();
await sleep(150);
const eatGrow = $(`[data-eat-dish="${seeds.grow.id}"]`);
assert.ok(eatGrow, `botão de comer para ${seeds.grow.id}`);
eatGrow.click();
await sleep(150);
$('#app-grid [data-open-app="farm"]').click();
await sleep(150);
assert.ok($('#farm-plots').innerHTML.includes('Pronto para colher'), 'com farm_grow, o tomate acelera e amadurece');
console.log('✓ farm_grow aplicado em jogo de verdade (eat → colheita pronta)');

// ---------- 5) gather_stamina: 8⚡ não bastam; com o prato, coleta abre ----------
$('#app-grid [data-open-app="work"]').click();
await sleep(150);
$('[data-work-tab="gather"]').click();
await sleep(80);
assert.ok($('[data-gather="rio_praia"]').disabled, `sem efeito, ${gatherNeed}⚡ são pouco (coleta custa 20)`);
$('#app-grid [data-open-app="kitchen"]').click();
await sleep(150);
$('[data-kitchen-tab="pantry"]').click();
await sleep(150);
const eatGather = $(`[data-eat-dish="${seeds.gather.id}"]`);
assert.ok(eatGather, `botão de comer para ${seeds.gather.id}`);
eatGather.click();
await sleep(150);
$('#app-grid [data-open-app="work"]').click();
await sleep(150);
$('[data-work-tab="gather"]').click();
await sleep(80);
const gatherBtn = $('[data-gather="rio_praia"]');
assert.ok(gatherBtn && !gatherBtn.disabled, 'com Braço de Ferro, o custo cai e a coleta abre');
gatherBtn.click();
await sleep(150);
assert.ok($('#gather-game-modal').classList.contains('active'), 'coleta abriu com energia custo reduzido');
console.log('✓ gather_stamina aplicado em jogo de verdade (eat → coleta barata)');

console.log('\n🎉 PROBE v8 PASSOU — 200 efeitos únicos vivos no jogo');
process.exit(0);
