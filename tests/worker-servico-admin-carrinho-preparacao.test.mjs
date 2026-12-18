import {test} from 'node:test';
import assert from 'node:assert/strict';
import {criarServicoAdminCarrinhoPreparacao} from '../worker-pagamentos/servico-admin-carrinho-preparacao.mjs';
const id='93d092db-33bd-4cd9-92f8-9da1b9b10f7d',now=1700000000;
const pedido=()=>({orderId:id,uid:'comprador-ficticio',status:'reservado',catalogo:'preparacao-1',moeda:'BRL',valorCentavos:410,itens:[{produto:'gold',quantidade:100},{produto:'tema_trilha',signos:['aries']}]});
function setup({record=pedido(),identity={uid:'operador-ficticio',authTime:now},result='aplicado'}={}){
 const calls=[];const service=criarServicoAdminCarrinhoPreparacao({uidAutorizado:'operador-ficticio',now:()=>now,verificarSessao:async token=>{calls.push(['verificar',token]);return identity;},store:{getOrder:async orderId=>{calls.push(['buscar',orderId]);return record;},confirmarAtomico:async data=>{calls.push(['confirmar',data]);return result;}}});return {service,calls};
}
test('operador autorizado consulta e libera somente o pedido salvo',async()=>{
 const {service,calls}=setup(),p=await service.consultar({token:'sessao-ficticia',orderId:id});assert.equal(p.uid,'comprador-ficticio');assert.equal(p.valorCentavos,410);assert.ok(Object.isFrozen(p.itens));
 assert.equal(await service.liberar({token:'sessao-ficticia',orderId:id,referencia:'pix-ficticio-123',uid:'outra',gold:99999}),'aplicado');
 const applied=calls.find(c=>c[0]==='confirmar')[1];assert.deepEqual(applied,{orderId:id,operador:'operador-ficticio',referencia:'pix-ficticio-123'});assert.ok(!JSON.stringify(applied).includes('sessao-ficticia'));
});
test('claim na interface não autoriza UID errado nem autenticação antiga',async()=>{
 for(const identity of [{uid:'outro',authTime:now,gv_store_operator:true},{uid:'operador-ficticio',authTime:now-301},{uid:'operador-ficticio',authTime:now+61},null]){
  const {service,calls}=setup({identity});await assert.rejects(service.consultar({token:'token',orderId:id}));await assert.rejects(service.liberar({token:'token',orderId:id,referencia:'pix-ficticio-123'}));assert.equal(calls.filter(c=>c[0]==='buscar').length,0);
 }
});
test('pedido adulterado, material sem catálogo e revisão não são liberados',async()=>{
 for(const patch of [{valorCentavos:1},{uid:'../conta'},{itens:[{produto:'material',materialId:'madeira_pinho',quantidade:1}]},{catalogo:'outro'},{status:'revisao'}]){
  const {service,calls}=setup({record:{...pedido(),...patch}});await assert.rejects(service.liberar({token:'token',orderId:id,referencia:'pix-ficticio-123'}));assert.equal(calls.some(c=>c[0]==='confirmar'),false);
 }
});
test('resposta incerta não vira sucesso, repetição depende do armazenamento',async()=>{
 for(const [result,valid] of [['ja_aplicado',true],['aplicado',true],['erro',false]]){
  const {service}=setup({result,record:{...pedido(),status:'confirmado'}});const action=service.liberar({token:'token',orderId:id,referencia:'pix-ficticio-123'});
  if(valid)assert.equal(await action,result);else await assert.rejects(action);
 }
});
test('falha da verificação ou da gravação não autoriza nem inventa sucesso',async()=>{
 let touched=false;
 const invalid=criarServicoAdminCarrinhoPreparacao({uidAutorizado:'operador-ficticio',now:()=>now,verificarSessao:async()=>{throw Error('sessão revogada');},store:{getOrder:async()=>{touched=true;return pedido();},confirmarAtomico:async()=>{touched=true;return 'aplicado';}}});
 await assert.rejects(invalid.liberar({token:'token',orderId:id,referencia:'pix-ficticio-123'}));assert.equal(touched,false);
 const unavailable=criarServicoAdminCarrinhoPreparacao({uidAutorizado:'operador-ficticio',now:()=>now,verificarSessao:async()=>({uid:'operador-ficticio',authTime:now}),store:{getOrder:async()=>pedido(),confirmarAtomico:async()=>{throw Error('resposta perdida');}}});
 await assert.rejects(unavailable.liberar({token:'token',orderId:id,referencia:'pix-ficticio-123'}));
});
