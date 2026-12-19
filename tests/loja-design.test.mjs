import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const html=readFileSync('index.html','utf8'),app=readFileSync('js/app.js','utf8'),sw=readFileSync('sw.js','utf8'),version=JSON.parse(readFileSync('version.json','utf8'));
test('as prévias da loja e administração não estão disponíveis no aplicativo',()=>{
 for(const s of ['app-zodiac','zodiac-profile-banner','app-admin-preview','js/zodiac.js','js/admin-loja-laboratorio.mjs']) assert.ok(!html.includes(s));
 for(const s of ["id: 'zodiac'","id: 'admin-preview'",'adminPreviewVisibility']) assert.ok(!app.includes(s));
 for(const s of ['zodiac.js','assets/zodiaco','admin-loja-laboratorio','loja-admin-visibilidade']) assert.ok(!sw.includes(s));
 assert.equal(existsSync('tools/admin-loja-laboratorio.html'),false);
 assert.equal(version.version,'12.5.7');assert.ok(sw.includes('good-vibes-v12.5.7'));assert.ok(app.includes("const APP_VERSION = '12.5.7'"));
});
test('os aplicativos e a economia normais continuam disponíveis',()=>{
 for(const id of ['shop','inventory','work','farm','kitchen','market','arena','settings']){
  assert.ok(app.includes(`id: '${id}'`));assert.ok(html.includes(`id="app-${id}"`));
 }
});
