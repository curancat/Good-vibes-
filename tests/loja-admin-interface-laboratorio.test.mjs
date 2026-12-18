import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
class Element {
 constructor(id=''){this.id=id;this.listeners={};this.children=[];this.checked=false;this.disabled=false;this.hidden=false;this.value='';this.textContent='';this.attributes={};}
 addEventListener(name,fn){this.listeners[name]=fn;}
 setAttribute(name,value){this.attributes[name]=value;}
 replaceChildren(...children){this.children=children;}
 append(...children){this.children.push(...children);}
 focus(){globalThis.document.activeElement=this;}
 fire(name,event={}){return this.listeners[name]?.(event);}
}
test('interface fictícia exige duas confirmações e registra histórico somente na sessão',async()=>{
 const ids=['admin-tab-pedido','admin-tab-conferencia','admin-tab-historico','admin-panel-pedido','admin-panel-conferencia','admin-panel-historico','admin-status','admin-uid','admin-order-id','admin-order-state','admin-total','admin-items','admin-confirm','admin-check-account','admin-check-pix','admin-history','admin-go-conference','admin-reference','admin-reset'];
 const elements=Object.fromEntries(ids.map(id=>[id,new Element(id)]));elements['admin-reference'].value='pix-ficticio-123';
 const oldDoc=globalThis.document,oldFetch=globalThis.fetch;
 globalThis.document={getElementById:id=>elements[id],createElement:()=>new Element(),activeElement:null};globalThis.fetch=()=>{throw Error('Nenhuma rede é permitida na demonstração');};
 try{
  await import('../js/admin-loja-laboratorio.mjs');
  assert.equal(elements['admin-items'].children.length,3);assert.equal(elements['admin-panel-pedido'].hidden,false);assert.equal(elements['admin-panel-conferencia'].hidden,true);
  assert.equal(elements['admin-confirm'].disabled,true);
  elements['admin-check-account'].checked=true;elements['admin-check-account'].fire('change');assert.equal(elements['admin-confirm'].disabled,true);
  elements['admin-check-pix'].checked=true;elements['admin-check-pix'].fire('change');assert.equal(elements['admin-confirm'].disabled,false);
  await elements['admin-confirm'].fire('click');assert.equal(elements['admin-confirm'].disabled,true);assert.match(elements['admin-status'].textContent,/Nenhum item real/);assert.match(elements['admin-history'].children[0].textContent,/Entrega fictícia/);
  await elements['admin-reset'].fire('click');assert.equal(elements['admin-check-pix'].checked,false);assert.equal(elements['admin-panel-pedido'].hidden,false);assert.match(elements['admin-history'].children[0].textContent,/Nenhuma entrega/);
  let prevented=false;elements['admin-tab-pedido'].fire('keydown',{key:'End',preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(globalThis.document.activeElement,elements['admin-tab-historico']);assert.equal(elements['admin-panel-historico'].hidden,false);
  const html=readFileSync('tools/admin-loja-laboratorio.html','utf8');assert.match(html,/não faz login, não consulta pagamentos nem acessa contas reais/i);
 }finally{globalThis.document=oldDoc;globalThis.fetch=oldFetch;}
});
