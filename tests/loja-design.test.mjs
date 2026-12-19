import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const html=readFileSync('index.html','utf8'),css=readFileSync('css/style.css','utf8'),adminCss=readFileSync('css/admin-loja-laboratorio.css','utf8'),sw=readFileSync('sw.js','utf8'),version=JSON.parse(readFileSync('version.json','utf8')),app=readFileSync('js/app.js','utf8');
test('vitrine mantém preços planejados, avisos e imagem disponível offline',()=>{
 assert.ok(existsSync('assets/zodiaco/constelacao-loja.jpg'));assert.ok(sw.includes("'./assets/zodiaco/constelacao-loja.jpg'"));
 assert.match(css,/constelacao-loja\.jpg/);assert.match(html,/Nenhum pagamento é cobrado e nenhuma compra é realizada/);
 for(const preco of ['R$ 3','R$ 4','R$ 10'])assert.ok(html.includes(preco));
 for(const [faixa,preco] of [['Até 20 gold','0,05'],['21 a 75 gold','0,10'],['76 a 200 gold','0,15'],['Acima de 200 gold','0,20']]) assert.ok(html.includes(`<td>${faixa}</td><td>R$ ${preco}</td>`));
 assert.match(html,/Os valores e produtos ainda não estão disponíveis para compra/);assert.match(html,/HoliznaCC0/);
 for(const id of ['zodiac-tab-signos','zodiac-tab-gold','zodiac-tab-materiais','zodiac-tab-cart','zodiac-music','zodiac-buy-disabled'])assert.match(html,new RegExp(`id="${id}"`));
});
test('painel mantém acesso visual restrito, aviso e seções de demonstração',()=>{
 assert.match(app,/appId === 'admin-preview' && \(!adminPreviewPermitido/);assert.match(html,/Somente demonstração/);
 for(const id of ['admin-tab-pedido','admin-tab-conferencia','admin-tab-historico','admin-check-account','admin-check-pix'])assert.match(html,new RegExp(`id="${id}"`));
 assert.match(adminCss,/admin-in-app \.admin-tabs button\[aria-selected=true\]/);assert.match(adminCss,/@media \(max-width:360px\)/);
 assert.equal(version.version,'12.5.5');assert.ok(sw.includes('good-vibes-v12.5.5'));assert.ok(app.includes("const APP_VERSION = '12.5.5'"));
});
