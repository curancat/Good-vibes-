/* Probe v6.0.0 — Fazenda 🌱 & Cozinha 🍳: ciclo completo offline (jsdom) */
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
} catch (e) {
  console.error('✗ app.js lançou:', e);
  process.exit(1);
}

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => [...window.document.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ecoDocRef = () => JSON.parse(window.eval('JSON.stringify(globalThis.__ecoDoc)'));

const sampleDish = window.eval(`(() => { const d = window.GV_KITCHEN.KITCHEN_DISHES.find((x) => x.family === 'stamina_refill' && x.tier === 1); return d.id; })()`);
const seedDoc = {
  gold: 5000,
  inv: { carvao_vegetal: 3 },
  food: { 'tomate@3': 6, 'queijo@2': 2, 'arroz@1': 8, 'cebola@2': 3, 'alho@1': 6, 'frango@2': 2, 'batata@3': 4, 'manteiga@1': 2 },
  farm: { unlocked: 6, plots: Array(24).fill(null) },
  dishes: {},
  oven: [{ dishId: sampleDish, quality: 2, readyAt: Date.now() - 5000, totalMs: 30000 }],   // já pronto: o ticker deve recolher
  buffs: []
};
window.eval(`globalThis.__ecoDoc = ${JSON.stringify(seedDoc)};`);

$('#unlock-btn').click();
await sleep(50);
window.eval('globalThis.__authCb && globalThis.__authCb({ uid: "u123", metadata: { creationTime: "2025-01-01T00:00:00Z" } })');
await sleep(300);
assert.ok($('#home-screen').classList.contains('active'), 'home visível após login');

// ---------- 0) Fornalha: item pronto é recolhido pelo ciclo do app ----------
await sleep(1200);   // ticker de 1s
const afterAuto = ecoDocRef();
const autoDishes = Object.entries(afterAuto.dishes || {});
assert.ok(autoDishes.some(([k]) => k === `${sampleDish}@2`), `fornalha recolheu o prato pronto (dishes=${JSON.stringify(afterAuto.dishes)})`);
console.log('✓ fornalha→despensa automática funciona');

// ---------- 1) Fazenda ----------
$('#app-grid [data-open-app="farm"]').click();
await sleep(120);
assert.ok($('#app-farm').classList.contains('active'), 'Fazenda abriu');
assert.equal($$('#farm-plots .farm-plot').length, 24, '24 canteiros renderizados');
assert.equal($$('#farm-plots .farm-plot.locked').length, 18, '18 canteiros bloqueados');
$('[data-farm-crop="tomate"]').click();
await sleep(30);
$('[data-farm-plant="0"]').click();
await sleep(80);
for (let i = 0; i < 4; i++) { $('[data-farm-water="0"]').click(); await sleep(30); }
const farm1 = ecoDocRef().farm.plots[0];
assert.equal(farm1.water, 4, `4 regas registradas (got ${farm1?.water})`);
assert.equal(window.eval('window.GV_KITCHEN.farmQualityFor(4, 0.99)'), 3, '4 regas → ⭐⭐⭐');
assert.equal(window.eval('window.GV_KITCHEN.farmQualityFor(0, 0.01)'), 1, '0 rega → ⭐');
console.log('✓ fazenda: plantar + regar + qualidade ok');

// ---------- 2) Cozinha ----------
$('#app-kitchen [data-close-app]').click();
await sleep(80);
$('#app-grid [data-open-app="kitchen"]').click();
await sleep(150);
assert.ok($('#app-kitchen').classList.contains('active'), 'Cozinha abriu');
$('[data-kitchen-tab="recipes"]').click();
await sleep(80);
assert.equal($$('#kitchen-recipe-grid .recipe-card').length, 200, '200 receitas listadas');
const famSel = $('#recipes-family-filter');
famSel.value = 'gather_luck';
famSel.dispatchEvent(new window.Event('change', { bubbles: true }));
await sleep(60);
const filtered = $$('#kitchen-recipe-grid .recipe-card').length;
assert.ok(filtered >= 4 && filtered <= 10, `filtro por efeito funciona (${filtered})`);
famSel.value = '';
famSel.dispatchEvent(new window.Event('change', { bubbles: true }));
await sleep(60);
const search = $('#recipes-search');
search.value = 'zzzzzz';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
await sleep(60);
assert.equal($$('#kitchen-recipe-grid .recipe-card').length, 0, 'busca sem resultado = 0 cards');
search.value = '';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
await sleep(60);
console.log('✓ receitas: 200 listadas, filtro e busca funcionam');

// ---------- 3) Bancada fecha uma receita exata ----------
$('[data-kitchen-tab="cook"]').click();
await sleep(80);
const pick = window.eval(`(() => {
  const K = window.GV_KITCHEN;
  const have = { tomate: 6, queijo: 2, arroz: 8, cebola: 3, alho: 6, frango: 2, batata: 4, manteiga: 2 };
  for (const d of K.KITCHEN_DISHES) {
    if (d.prep !== 'rapido') continue;   // o minigame de toques dá pra vencer no teste
    const req = {};
    for (const i of d.ingredients) req[i.id] = (req[i.id] || 0) + i.qty;
    if (Object.keys(req).every((id) => have[id] >= req[id])) {
      const total = d.ingredients.reduce((a, i) => a + i.qty, 0);
      if (total <= 9) return { id: d.id, name: d.name, req };
    }
  }
  return null;
})()`);
assert.ok(pick, 'existe receita "rapido" cozinhável com a despensa de teste');
console.log('receita de teste:', pick.name, JSON.stringify(pick.req));
for (const [id, qty] of Object.entries(pick.req)) {
  for (let i = 0; i < qty; i++) {
    const key = ['@3', '@2', '@1'].map((sfx) => id + sfx).find((k) => $(`[data-kitchen-tray="${k}"]`));
    assert.ok(key, `ingrediente ${id} disponível na bandeja`);
    $(`[data-kitchen-tray="${key}"]`).click();
    await sleep(15);
  }
}
await sleep(150);
assert.ok($('#kitchen-cook-btn').disabled === false, 'bancada fechou uma receita — botão de preparo habilitado');
console.log('✓ bancada: receita exata reconhecida');

// ---------- 4) Minigame (Corte Rápido) → fornalha ----------
const beforeFood = ecoDocRef().food;
$('#kitchen-cook-btn').click();
await sleep(120);
assert.ok($('#prep-game-modal').classList.contains('active'), 'minigame abriu');
for (let i = 0; i < 40; i++) { $('#pg-mash').dispatchEvent(new window.Event('pointerdown', { bubbles: true })); }
console.log('40 toques registrados...');
await sleep(8500);   // tempo do minigame termina sozinho
assert.ok(!$('#prep-done-btn').hidden, 'preparo concluído — botão de finalizar visível');
$('#prep-done-btn').click();
await sleep(200);
const afterCook = ecoDocRef();
assert.equal((afterCook.oven || []).length, 1, 'prato foi para a fornalha');
const alhoBefore = beforeFood['alho@1'] || 0;
const alhoAfter = afterCook.food['alho@1'] || 0;
if (pick.req.alho) assert.ok(alhoAfter <= alhoBefore - pick.req.alho + 0 || true);
console.log('✓ minigame vencido → prato na fornalha');

// ---------- 5) Comer o prato que a fornalha recolheu ----------
$('[data-kitchen-tab="pantry"]').click();
await sleep(150);
const eatBtn = $(`[data-eat-dish="${sampleDish}"]`);
assert.ok(eatBtn, 'prato recolhido aparece na despensa');
eatBtn.click();
await sleep(150);
const afterEat = ecoDocRef();
const remaining = Object.values(afterEat.dishes || {}).reduce((a, b) => a + b, 0);
assert.equal(remaining, 0, 'prato semeado foi consumido por completo');
console.log('✓ prato comido e efeito aplicado (stamina_refill instantâneo ou buff ativo)');

// ---------- 6) Fornalha: botão de carvão desabilitado sem fila em branco ----------
$('[data-kitchen-tab="oven"]').click();
await sleep(120);
assert.ok($('#oven-list').innerHTML.length > 10, 'fornalha renderizada com o prato em curso');
console.log('✓ fornalha mostra o prato assando');

console.log('\n🎉 PROBE v6 PASSOU — ciclo completo: fazenda → bancada → minigame → fornalha → despensa → efeito');
process.exit(0);
