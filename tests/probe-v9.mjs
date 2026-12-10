/* Probe v9 (v7.1.0) — TETOS DOS EFEITOS: dados + jogo de verdade (jsdom) */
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
  window.eval(js + '\n;window.__eco = () => economyState;');
  console.log('✓ app.js executou sem lançar exceção');
} catch (e) { console.error('✗ app.js lançou:', e); process.exit(1); }

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => [...window.document.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const doc = () => JSON.parse(window.eval('JSON.stringify(globalThis.__ecoDoc)'));
const MINUTE = 60 * 1000;
const now = Date.now();

// ---------- 1) DADOS: todo efeito tem teto; nenhum prato passa dele ----------
const data = window.eval(`(() => {
  const K = window.GV_KITCHEN;
  const res = { stats: K.KITCHEN_EFFECT_STAT_IDS.length, caps: Object.keys(K.EFFECT_CAPS).length, uniq: {}, above: [], mono: [], changed: 0, max: {}, farmWater: {} };
  for (const id of K.KITCHEN_EFFECT_STAT_IDS) if (!(K.EFFECT_CAPS[id] && K.EFFECT_CAPS[id].cap > 0)) res.above.push('sem teto: ' + id);
  for (const q of [1, 2, 3]) {
    const s = new Set();
    for (const d of K.KITCHEN_DISHES) {
      const e = K.effectForDish(d, q);
      s.add([e.effectId, e.value, e.durMin].join('|'));
      if (e.cap == null || e.value > e.cap + 1e-9) res.above.push(d.id + '@' + q + '=' + e.value + ' (teto ' + e.cap + ')');
      res.max[e.effectId] = Math.max(res.max[e.effectId] || 0, e.value);
    }
    res.uniq['q' + q] = s.size;
  }
  for (const d of K.KITCHEN_DISHES) {
    const v = [1, 2, 3].map((q) => K.effectForDish(d, q).value);
    if (!(v[0] <= v[1] && v[1] <= v[2])) res.mono.push(d.id + ': ' + v.join('/'));
    if ([1, 2, 3].some((q) => K.effectForDish(d, q).capped)) res.changed++;
  }
  for (const q of [1, 2, 3]) res.farmWater['q' + q] = K.KITCHEN_DISHES.filter((d) => d.family === 'farm_water').map((d) => K.effectForDish(d, q).value).sort((a, b) => a - b);
  // os 6 pratos de Regador Fundo, do mais fraco ao mais forte
  res.farmWater.weak = K.KITCHEN_DISHES.filter((d) => d.family === 'farm_water').sort((a, b) => K.effectForDish(a, 2).value - K.effectForDish(b, 2).value)[0].id;
  res.farmWater.top = K.KITCHEN_DISHES.filter((d) => d.family === 'farm_water').sort((a, b) => K.effectForDish(b, 2).value - K.effectForDish(a, 2).value)[0].id;
  const gs = K.KITCHEN_DISHES.filter((d) => d.family === 'gather_stamina').sort((a, b) => K.effectForDish(b, 3).value - K.effectForDish(a, 3).value);
  res.gatherTop = gs.slice(0, 2).map((d) => d.id);
  res.refill = K.KITCHEN_DISHES.find((d) => d.family === 'stamina_refill').id;
  res.refillValue = K.effectForDish(K.KITCHEN_DISH_BY_ID[res.refill], 1).value;
  res.farmWater.weakValue = K.effectForDish(K.KITCHEN_DISH_BY_ID[res.farmWater.weak], 1).value;
  return res;
})()`);
assert.equal(data.stats, 30, '30 efeitos');
assert.equal(data.caps, 30, 'os 30 efeitos têm teto');
assert.deepEqual(data.above, [], 'nenhum prato passa do teto do seu efeito');
assert.deepEqual([data.uniq.q1, data.uniq.q2, data.uniq.q3], [200, 200, 200], '200 tuplas únicas em cada qualidade (nenhum empate)');
assert.deepEqual(data.mono, [], 'qualidade nunca piora o efeito');
assert.ok(data.changed >= 40, `pratos com valor comprimido (${data.changed})`);
console.log(`✓ tetos nos 30 efeitos · 200 tuplas únicas em ⭐/⭐⭐/⭐⭐⭐ · ${data.changed} pratos comprimidos`);

// ---------- 2) DADOS: os outliers sumiram e nada promete mais do que a mecânica entrega ----------
const CLAMPS = { oven_speed: 0.5, farm_grow: 0.6, shop_discount: 0.5, build_discount: 0.5, farm_cost: 0.5, market_buy: 0.5, work_cd: 0.75, gather_speed: 0.75, bank_interest: 0.06, gather_stamina: 15, farm_water: 8, stamina_regen: 3, construction_income: 0.5, garnish_cut: 0.5, gift_gold: 1.5 };
for (const [id, lim] of Object.entries(CLAMPS)) assert.ok(data.max[id] <= lim + 1e-9, `${id}: topo ${data.max[id]} acima do limite da mecânica (${lim})`);
assert.ok(data.max.bank_interest < 0.06, 'juros nunca zeram com um prato');
assert.deepEqual(data.farmWater.q1, [1, 2, 3, 4, 5, 6], 'Regador Fundo ⭐: 6 casas distintas');
assert.deepEqual(data.farmWater.q2, [2, 3, 4, 5, 6, 7], 'Regador Fundo ⭐⭐: 6 casas distintas');
assert.deepEqual(data.farmWater.q3, [3, 4, 5, 6, 7, 8], 'Regador Fundo ⭐⭐⭐: 6 casas distintas, a lata cheia');
console.log(`✓ outliers domados: forno ${data.max.oven_speed} · regador ${data.max.farm_water}💧 · fôlego ${data.max.stamina_regen} · juros ${data.max.bank_interest} · coleta −${data.max.gather_stamina}⚡ · livro ${data.max.book_luck}`);

// ---------- 3) JOGO: dois pratos do mesmo efeito NÃO somam além do teto ----------
window.eval(`globalThis.__ecoDoc = { gold: 99999, inv: {}, buildings: {}, farm: { unlocked: 6, plots: Array(24).fill(null) }, stamina: 8, staminaAt: ${now} - 40000, food: {}, dishes: { '${data.gatherTop[0]}@3': 1, '${data.gatherTop[1]}@3': 1, '${data.farmWater.weak}@1': 1, '${data.farmWater.top}@3': 1, '${data.refill}@1': 1 }, wateringCan: { water: 0, max: 8 }, buffs: [
  { effectId: 'stamina_regen', name: 'Fôlego da Maré', emoji: '🌬️', desc: 'regenera 290% mais rápido', value: 2.9, quality: 3, expiresAt: ${now} + 30 * 60 * 1000 },
  { effectId: 'work_pay', name: 'Lucro da Ilha', emoji: '💼', desc: 'Trabalhos pagam +100% mais gold', value: 1.0, quality: 3, expiresAt: ${now} + 30 * 60 * 1000 }
] }`);
$('#unlock-btn').click();
await sleep(50);
window.eval('globalThis.__authCb && globalThis.__authCb({ uid: "u123", metadata: { creationTime: "2025-01-01T00:00:00Z" } })');
await sleep(300);
assert.ok($('#home-screen').classList.contains('active'), 'home visível');

const openKitchenPantry = async () => { $('#app-grid [data-open-app="kitchen"]').click(); await sleep(150); $('[data-kitchen-tab="pantry"]').click(); await sleep(150); };
const eat = async (id) => { const b = $(`[data-eat-dish="${id}"]`); assert.ok(b, `botão de comer para ${id}`); b.click(); await sleep(150); };
const gatherCostTxt = async () => { $('#app-grid [data-open-app="work"]').click(); await sleep(150); $('[data-work-tab="gather"]').click(); await sleep(80); return $('.gather-meta').textContent; };
const lastToast = () => { const t = $$('#toast-container .toast-text'); return t.length ? t[t.length - 1].textContent : ''; };

assert.ok((await gatherCostTxt()).includes('⚡ 20 por visita'), 'sem prato, a coleta custa 20');
await openKitchenPantry();
await eat(data.gatherTop[0]);
assert.ok((await gatherCostTxt()).includes('⚡ 8 por visita'), 'um prato ⭐⭐⭐ de Braço de Ferro: 20 → 8');
await openKitchenPantry();
await eat(data.gatherTop[1]);
assert.ok(lastToast().includes('já no teto'), `o 2º prato avisa que só estende o tempo (toast: "${lastToast()}")`);
assert.ok((await gatherCostTxt()).includes('⚡ 8 por visita'), 'dois pratos do mesmo efeito: a soma fica no teto (8, não 5)');
const buffsAfter = doc().buffs.filter((b) => b.effectId === 'gather_stamina');
assert.equal(buffsAfter.length, 2, 'os dois buffs estão ativos');
assert.ok(buffsAfter.every((b) => b.value === 12), 'cada buff guarda o valor do próprio prato (12)');
console.log('✓ soma limitada ao teto: 2× Braço de Ferro ⭐⭐⭐ → coleta custa 8⚡ (antes: 5⚡)');

// ---------- 4) Lista de efeitos: valor EFETIVO + selo "no teto" ----------
$('#app-grid [data-open-app="kitchen"]').click();
await sleep(150);
$('[data-kitchen-tab="buffs"]').click();
await sleep(150);
const buffTxt = $('#buff-list').textContent;
assert.equal($$('#buff-list .buff-cap-tag').length, 4, 'os 4 efeitos ativos estão no teto');
assert.ok(buffTxt.includes('Trabalhos pagam +50% mais gold') && !buffTxt.includes('+100%'), 'buff antigo (gravado com +100%) mostra o valor efetivo (+50%)');
assert.ok(buffTxt.includes('regenera 150% mais rápido') && !buffTxt.includes('290%'), 'buff antigo de fôlego (290%) mostra o valor efetivo (150%)');
console.log('✓ lista de efeitos mostra valor efetivo e o selo "no teto"');

// ---------- 5) Regador Fundo: a lata nunca promete mais do que comporta ----------
await $('[data-kitchen-tab="pantry"]').click();
await sleep(150);
await eat(data.farmWater.weak);
assert.equal(doc().wateringCan.water, data.farmWater.weakValue, `prato mais fraco ⭐ repõe ${data.farmWater.weakValue}💧 (lata 0 → ${data.farmWater.weakValue})`);
await eat(data.farmWater.top);
assert.equal(doc().wateringCan.water, 8, 'prato mais forte ⭐⭐⭐ enche a lata (8/8)');
console.log(`✓ Regador Fundo na lata: +${data.farmWater.weakValue}💧 (fraco ⭐) · 8/8 (forte ⭐⭐⭐)`);

// ---------- 6) Fôlego Dobrado: teto de 1,5 na conta de verdade (20s → 8s) ----------
window.eval('const e = window.__eco(); e.stamina = 8; e.staminaAt = Date.now() - 40000;');   // os 40 s contam a partir daqui: o teste pode demorar mais de 8 s para chegar aqui
await eat(data.refill);
assert.equal(doc().stamina, 8 + 5 + data.refillValue, `energia 8 + 5 (40s ÷ 8s do regen no teto) + ${data.refillValue} do prato = ${8 + 5 + data.refillValue} (got ${doc().stamina})`);
console.log(`✓ Fôlego Dobrado no teto: 40s rendem 5⚡ (antes do teto: 7⚡; sem o buff: 2⚡) · Café Reforçado +${data.refillValue}⚡`);

// ---------- 7) Receitas: o cartão mostra o efeito já com o teto ----------
$('[data-kitchen-tab="recipes"]').click();
await sleep(200);
const titles = $$('#kitchen-recipe-grid .recipe-card-effect').map((el) => el.getAttribute('title') || '');
assert.equal(titles.length, 200, '200 receitas na grade');
assert.ok(titles.every((t) => t.includes('⭐⭐ ') && t.includes('⭐⭐⭐ ')), 'todo cartão traz o efeito em ⭐⭐ e ⭐⭐⭐');
console.log('✓ grade de receitas com o efeito efetivo em ⭐⭐ e ⭐⭐⭐');

console.log('\n🎉 PROBE v9 PASSOU — tetos dos efeitos valendo dos dados ao jogo');
process.exit(0);
