import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {quote} from '../worker-pagamentos/worker.mjs';
import {cotarEconomiaPreparacao} from '../worker-pagamentos/catalogo-economia-preparacao.mjs';
const code=readFileSync(new URL('../js/zodiac.js',import.meta.url),'utf8');
function setup({delayed=false}={}) {
 const elements=Object.create(null),timers=new Map();let timerId=0,observer,player,resolvePlay;
 const make=()=>({listeners:{},children:[],textContent:'',dataset:{},value:'tema',disabled:false,style:{setProperty(){},removeProperty(){}},addEventListener(name,fn){this.listeners[name]=fn;},querySelectorAll(){return [];},setAttribute(){},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=[...nodes];},dispatch(name,event={}){return this.listeners[name]?.(event);}});
 for(const id of ['zodiac-track-credit','zodiac-grid','zodiac-status','zodiac-music','zodiac-reset','zodiac-product','zodiac-shop-summary','zodiac-shop-credits','zodiac-cart-add','zodiac-cart-gold','zodiac-gold-quantity','zodiac-cart-clear','zodiac-material','zodiac-material-quantity','zodiac-cart-material','zodiac-cart-items','zodiac-cart-total','zodiac-cart-status','app-zodiac'])elements[id]=make();
 let classes=new Set(['active']);elements['app-zodiac'].classList={contains:c=>classes.has(c)};
 const document={documentElement:make(),baseURI:'https://example.test/',hidden:false,listeners:{},getElementById:id=>elements[id]||null,createElement:()=>make(),addEventListener(name,fn){this.listeners[name]=fn;}};
 const window={GV_ECO:{RAW_MATERIALS:[{id:'madeira_pinho',name:'Madeira de Pinho',emoji:'🪵',price:8},{id:'limite20',name:'Limite 20',price:20},{id:'limite21',name:'Limite 21',price:21},{id:'limite75',name:'Limite 75',price:75},{id:'limite76',name:'Limite 76',price:76},{id:'limite200',name:'Limite 200',price:200},{id:'limite201',name:'Limite 201',price:201},{id:'sem_preco',name:'Sem preço'},{id:'nao_vender',name:'Único',unique:true,price:3}],REFINED_MATERIALS:[{id:'lingote_enfeitiçado',name:'Lingote de Titânio',price:800}]},listeners:{},addEventListener(name,fn){this.listeners[name]=fn;}};
 class Audio {constructor(){player=this;this.listeners={};this.currentTime=0;this.paused=true;} addEventListener(name,fn){this.listeners[name]=fn;} play(){this.paused=false;return delayed?new Promise(r=>{resolvePlay=r;}):Promise.resolve();} pause(){this.paused=true;} removeAttribute(){this.src='';} load(){this.currentTime=0;}}
 class MutationObserver{constructor(cb){observer=cb;}observe(){}}
 vm.runInNewContext(code,{document,window,Audio,MutationObserver,URL,setTimeout:(cb,ms)=>{const id=++timerId;timers.set(id,{cb,ms});return id;},clearTimeout:id=>timers.delete(id)});
 const select=id=>elements['zodiac-grid'].dispatch('click',{target:{closest:()=>({dataset:{zodiacId:id}})}});
 return {elements,document,window,player,timers,select,resolvePlay:()=>resolvePlay(),classes,notify:()=>observer()};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('audição limita 30 segundos, sem loop, e pode ser reiniciada',async()=>{
 const x=setup();x.select('aries');x.elements['zodiac-music'].dispatch('click');await flush();
 assert.equal(x.player.loop,false);assert.equal(x.player.paused,false);assert.equal([...x.timers.values()][0].ms,30000);
 x.player.currentTime=29.9;x.player.listeners.timeupdate();assert.equal(x.player.paused,false);
 x.player.currentTime=30;x.player.listeners.timeupdate();assert.equal(x.player.paused,true);assert.equal(x.timers.size,0);
 assert.match(x.elements['zodiac-status'].textContent,/encerrada/);
 x.elements['zodiac-music'].dispatch('click');await flush();assert.equal(x.player.paused,false);
 [...x.timers.values()][0].cb();assert.equal(x.player.paused,true);
});
test('trocar signo, sair, ocultar ou fechar página interrompe áudio',async()=>{
 const x=setup();x.select('aries');
 for(const stop of [()=>x.select('touro'),()=>{x.classes.add('closing');x.notify();x.classes.delete('closing');},()=>{x.document.hidden=true;x.document.listeners.visibilitychange();x.document.hidden=false;},()=>x.window.listeners.pagehide()]) {
  x.elements['zodiac-music'].dispatch('click');await flush();assert.equal(x.player.paused,false);stop();assert.equal(x.player.paused,true);assert.equal(x.timers.size,0);
 }
});
test('saída durante carregamento cancela e não inicia temporizador após play resolver',async()=>{
 const x=setup({delayed:true});x.select('aries');const promise=x.elements['zodiac-music'].dispatch('click');
 x.document.hidden=true;x.document.listeners.visibilitychange();assert.equal(x.player.paused,true);
 x.resolvePlay();await promise;assert.equal(x.timers.size,0);assert.equal(x.player.paused,true);
});
test('fim natural da faixa e erro encerram corretamente',async()=>{
 const x=setup();x.select('aries');x.elements['zodiac-music'].dispatch('click');await flush();x.player.listeners.ended();assert.equal(x.player.paused,true);assert.equal(x.timers.size,0);
 x.elements['zodiac-music'].dispatch('click');await flush();x.player.listeners.error();assert.equal(x.player.paused,true);assert.match(x.elements['zodiac-status'].textContent,/Não foi possível/);
});


test('carrinho simulado soma preços de servidor, evita repetição e permite remover',()=>{
 const x=setup(),e=x.elements;
 const choose=id=>e['zodiac-grid'].dispatch('change',{target:{value:id,checked:true,matches:()=>true}});
 e['zodiac-cart-add'].dispatch('click');assert.match(e['zodiac-cart-status'].textContent,/Escolha/);
 choose('aries');e['zodiac-cart-add'].dispatch('click');
 assert.equal(e['zodiac-cart-total'].textContent,`Total simulado: R$ ${(quote({produto:'tema',signos:['aries']}).valorCentavos/100).toFixed(2).replace('.',',')}`);
 e['zodiac-cart-add'].dispatch('click');assert.match(e['zodiac-cart-status'].textContent,/já está/);assert.equal(e['zodiac-cart-items'].children.length,1);
 e['zodiac-product'].value='tema_trilha';e['zodiac-product'].dispatch('change');choose('touro');e['zodiac-cart-add'].dispatch('click');
 assert.equal(e['zodiac-cart-items'].children.length,2);assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 7,00');
 e['zodiac-cart-items'].children[0].children[1].dispatch('click');
 assert.equal(e['zodiac-cart-items'].children.length,1);assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 4,00');
 e['zodiac-cart-clear'].dispatch('click');assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 0,00');
});
test('pacote simulado exige de três a sete signos e custa o mesmo que a cotação',()=>{
 const x=setup(),e=x.elements; e['zodiac-product'].value='pacote';e['zodiac-product'].dispatch('change');
 const choose=id=>e['zodiac-grid'].dispatch('change',{target:{value:id,checked:true,matches:()=>true}});
 choose('aries');choose('touro');e['zodiac-cart-add'].dispatch('click');assert.match(e['zodiac-cart-status'].textContent,/Escolha/);
 choose('peixes');e['zodiac-cart-add'].dispatch('click');
 const price=quote({produto:'pacote',signos:['aries','touro','peixes']}).valorCentavos;
 assert.equal(e['zodiac-cart-total'].textContent,`Total simulado: R$ ${(price/100).toFixed(2).replace('.',',')}`);
 assert.equal(e['zodiac-cart-items'].children.length,1);
});


test('simulação de gold e tema soma frações e acompanha cotação de referência',()=>{
 const x=setup(),e=x.elements;
 e['zodiac-gold-quantity'].value='';e['zodiac-cart-gold'].dispatch('click');assert.match(e['zodiac-cart-status'].textContent,/quantidade inteira/);
 for(const invalid of ['0','1.5','1000001','-1']) {e['zodiac-gold-quantity'].value=invalid;e['zodiac-cart-gold'].dispatch('click');assert.equal(e['zodiac-cart-items'].children.length,0);}
 e['zodiac-gold-quantity'].value='101';e['zodiac-cart-gold'].dispatch('click');
 assert.equal(e['zodiac-cart-items'].children.length,1);assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 0,11');
 e['zodiac-grid'].dispatch('change',{target:{value:'aries',checked:true,matches:()=>true}});e['zodiac-cart-add'].dispatch('click');
 const cents=cotarEconomiaPreparacao([{produto:'gold',quantidade:101},{produto:'tema',signos:['aries']}]).valorCentavos;
 assert.equal(e['zodiac-cart-total'].textContent,`Total simulado: R$ ${(cents/100).toFixed(2).replace('.',',')}`);
 e['zodiac-gold-quantity'].value='1000';e['zodiac-cart-gold'].dispatch('click');
 assert.equal(e['zodiac-cart-items'].children.length,2);assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 4,00');
});

test('valores de todos os temas e quantidades de gold coincidem com catálogo de referência',()=>{
 const signs=['aries','touro','gemeos','cancer','leao','virgem','libra','escorpiao','sagitario','capricornio','aquario','peixes'];
 const format=cents=>`Total simulado: R$ ${(cents/100).toFixed(2).replace('.',',')}`;
 for(const produto of ['tema','tema_trilha'])for(const signo of signs){
  const {elements:e}=setup();e['zodiac-product'].value=produto;e['zodiac-product'].dispatch('change');
  e['zodiac-grid'].dispatch('change',{target:{value:signo,checked:true,matches:()=>true}});e['zodiac-cart-add'].dispatch('click');
  assert.equal(e['zodiac-cart-total'].textContent,format(quote({produto,signos:[signo]}).valorCentavos));
 }
 for(const quantidade of [1,9,10,11,100,999,1000,1000000]){
  const {elements:e}=setup();e['zodiac-gold-quantity'].value=String(quantidade);e['zodiac-cart-gold'].dispatch('click');
  assert.equal(e['zodiac-cart-total'].textContent,format(cotarEconomiaPreparacao([{produto:'gold',quantidade}]).valorCentavos));
 }
});

test('materiais têm preços de referência e continuam apenas na simulação',()=>{
 const {elements:e}=setup();
 assert.equal(e['zodiac-material'].disabled,false);
 e['zodiac-material'].value='madeira_pinho';e['zodiac-material-quantity'].value='10';e['zodiac-cart-material'].dispatch('click');
 assert.equal(e['zodiac-cart-items'].children.length,1);
 assert.match(e['zodiac-cart-items'].children[0].children[0].textContent,/10 × Madeira de Pinho — R\$ 0,02\/un. — R\$ 0,20/);
 assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 0,20');
 e['zodiac-material-quantity'].value='12';e['zodiac-cart-material'].dispatch('click');
 assert.equal(e['zodiac-cart-items'].children.length,1);assert.match(e['zodiac-cart-items'].children[0].children[0].textContent,/12 ×/);
 e['zodiac-material'].value='nao_vender';e['zodiac-cart-material'].dispatch('click');assert.equal(e['zodiac-cart-items'].children.length,1);
 e['zodiac-material'].value='lingote_enfeitiçado';e['zodiac-material-quantity'].value='1';e['zodiac-cart-material'].dispatch('click');assert.equal(e['zodiac-cart-items'].children.length,2);
 e['zodiac-material-quantity'].value='1.5';e['zodiac-cart-material'].dispatch('click');assert.equal(e['zodiac-cart-items'].children.length,2);
 e['zodiac-cart-clear'].dispatch('click');assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 0,00');
});
test('gold e materiais somam preços na simulação',()=>{
 const {elements:e}=setup();
 e['zodiac-gold-quantity'].value='1000';e['zodiac-cart-gold'].dispatch('click');
 e['zodiac-material'].value='madeira_pinho';e['zodiac-material-quantity'].value='3';e['zodiac-cart-material'].dispatch('click');
 assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 1,06');
 e['zodiac-cart-items'].children[1].children[1].dispatch('click');
 assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 1,00');
});

test('preços nas fronteiras das faixas e exclusão de itens sem valor',()=>{
 const {elements:e}=setup();
 const options=e['zodiac-material'].children;
 for(const [id,expected] of [['limite20','0,02'],['limite21','0,03'],['limite75','0,03'],['limite76','0,06'],['limite200','0,06'],['limite201','0,12']]) {
  assert.ok(options.find(x=>x.value===id).textContent.includes(expected));
  e['zodiac-material'].value=id;e['zodiac-material-quantity'].value='1';e['zodiac-cart-material'].dispatch('click');
 }
 assert.equal(e['zodiac-cart-total'].textContent,'Total simulado: R$ 0,32');
 assert.equal(options.some(x=>x.value==='sem_preco'||x.value==='nao_vender'),false);
});
