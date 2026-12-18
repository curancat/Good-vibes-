import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const html = readFileSync('index.html', 'utf8');
const source = readFileSync('js/zodiac.js', 'utf8');
const app = readFileSync('js/app.js', 'utf8');
const sw = readFileSync('sw.js', 'utf8');
const css = readFileSync('css/style.css', 'utf8');
const dom = new JSDOM(html, { url: 'https://good-vibes.example/', runScripts: 'outside-only' });
const { window } = dom;
let player;
window.Audio = class {
    constructor() { player = this; this.listeners = {}; this.paused = true; }
    addEventListener(name, fn) { this.listeners[name] = fn; }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute() { this.src = ''; }
    load() {}
};
window.eval(source);
const $ = selector => window.document.querySelector(selector);
let signs = [...window.document.querySelectorAll('[data-zodiac-id]')];
const animations = new Set();
assert.equal(signs.length, 12);
assert.ok(app.includes("id: 'zodiac'"));
assert.ok(sw.includes("'./js/zodiac.js'"));
assert.ok(html.includes('Nenhum pagamento é cobrado'));
assert.ok(html.includes('zodiac-profile-banner'));
assert.ok(css.includes('html[data-zodiac] .chat-bubble'));
assert.ok(css.includes('var(--z-button)'));
assert.ok(css.includes('#app-grid .app-icon:nth-child(3n + 2)'));
assert.ok(css.includes('.profile-avatar:not(.cos-framed)'));
assert.ok(html.includes('R$ 3') && html.includes('R$ 4') && html.includes('R$ 10'));
for (const sign of signs) {
    assert.ok(existsSync(`assets/zodiaco/${sign.dataset.zodiacId}.mp3`));
    assert.ok(existsSync(`assets/zodiaco/detalhes/${sign.dataset.zodiacId}.svg`));
    const signRule = css.match(new RegExp(`\\[data-zodiac="${sign.dataset.zodiacId}"\\] \\{ --zodiac-motion: ([\\w-]+)`));
    assert.ok(signRule, `animação para ${sign.dataset.zodiacId}`);
    assert.ok(css.includes(`[data-zodiac="${sign.dataset.zodiacId}"] { --z-shape:`));
    animations.add(signRule[1]);
    const ext = 'jpg';
    assert.ok(existsSync(`assets/zodiaco/${sign.dataset.zodiacId}.${ext}`));
    window.document.querySelector(`[data-zodiac-id="${sign.dataset.zodiacId}"]`).click();
    assert.equal(window.document.documentElement.dataset.zodiac, sign.dataset.zodiacId);
    assert.ok(window.document.documentElement.style.getPropertyValue('--zodiac-wallpaper').includes(`/assets/zodiaco/${sign.dataset.zodiacId}.${ext}`));
    assert.ok(window.document.documentElement.style.getPropertyValue('--zodiac-detail').includes(`/assets/zodiaco/detalhes/${sign.dataset.zodiacId}.svg`));
}
assert.equal(animations.size, 12);
const product = $('#zodiac-product');
let checks = [...window.document.querySelectorAll('#zodiac-grid input')];
assert.equal(checks.length, 12);
assert.ok(checks.every(box => box.type === 'radio'));
checks[0].click(); checks[1].click();
assert.equal(window.document.querySelectorAll('#zodiac-grid input:checked').length, 1);
assert.equal(checks[1].checked, true);
assert.ok($('#zodiac-shop-summary').textContent.includes('R$ 3'));
product.value = 'pacote'; product.dispatchEvent(new window.Event('change'));
checks = [...window.document.querySelectorAll('#zodiac-grid input')];
assert.ok(checks.every(box => box.type === 'checkbox'));
checks[0].click(); checks[2].click();
assert.ok($('#zodiac-shop-summary').textContent.includes('R$ 10'));
assert.ok($('#zodiac-shop-credits').textContent.includes('HoliznaCC0'));
for (const box of checks.slice(3,7)) box.click();
assert.equal(window.document.querySelectorAll('#zodiac-grid input:checked').length, 7);
assert.equal(checks[7].disabled, true);
checks[0].click();
assert.equal(checks[7].disabled, false);
product.value = 'tema_trilha'; product.dispatchEvent(new window.Event('change'));
assert.equal(window.document.querySelectorAll('#zodiac-grid input:checked').length, 1);
assert.ok($('#zodiac-shop-summary').textContent.includes('R$ 4'));
assert.equal($('#zodiac-buy-disabled').disabled, true);
$('#zodiac-cart-add').click();
assert.equal($('#zodiac-cart-items').children.length, 1);
assert.equal($('#zodiac-cart-total').textContent, 'Total simulado: R$ 4,00');
$('#zodiac-cart-add').click();
assert.equal($('#zodiac-cart-items').children.length, 1);
assert.match($('#zodiac-cart-status').textContent, /já está/);
$('#zodiac-cart-items button').click();
assert.equal($('#zodiac-cart-items').children.length, 0);
assert.equal($('#zodiac-cart-total').textContent, 'Total simulado: R$ 0,00');
$('#zodiac-gold-quantity').value = '1000';
$('#zodiac-cart-gold').click();
assert.equal($('#zodiac-cart-total').textContent, 'Total simulado: R$ 1,00');
$('#zodiac-cart-clear').click();
assert.equal($('#zodiac-cart-items').children.length, 0);
assert.ok($('#zodiac-track-credit').textContent.includes('Cave 4 — HoliznaCC0'));
assert.ok(html.includes('https://creativecommons.org/publicdomain/zero/1.0/'));
assert.equal($('[data-zodiac-id="peixes"]').getAttribute('aria-pressed'), 'true');
$('#zodiac-music').click();
await new Promise(resolve => setImmediate(resolve));
assert.equal(player.paused, false);
assert.equal(player.src, 'assets/zodiaco/peixes.mp3?v=12.3.2');
assert.ok($('#zodiac-music').textContent.includes('Parar'));
$('#zodiac-reset').click();
assert.equal(player.paused, true);
assert.equal(window.document.documentElement.hasAttribute('data-zodiac'), false);
assert.equal(window.document.documentElement.style.getPropertyValue('--zodiac-wallpaper'), '');
assert.equal(window.document.documentElement.style.getPropertyValue('--zodiac-detail'), '');
assert.ok(css.includes('prefers-reduced-motion: reduce'));
assert.ok(css.includes('animation: none !important'));
assert.equal($('#zodiac-music').disabled, true);
assert.ok($('#zodiac-track-credit').textContent.includes('selecione um signo'));
console.log('✓ Zodíaco: 12 prévias, trilhas, preços informativos e encerramento sem compra');
dom.window.close();
