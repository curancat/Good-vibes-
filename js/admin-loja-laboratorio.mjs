/** Demonstração totalmente local. Não conecta serviços ou contas reais. */
import {criarAdminCarrinhoLaboratorio} from './loja-admin-carrinho-laboratorio.mjs';
const $=id=>document.getElementById(id);
const ids=['pedido','conferencia','historico'];
const tabs=ids.map(id=>({tab:$(`admin-tab-${id}`),panel:$(`admin-panel-${id}`)}));
let displayed=null, busy=false;
const statusText={vazio:'Demonstração reiniciada.',consultando:'Carregando pedido fictício…',encontrado:'Pedido fictício carregado.',liberando:'Simulando entrega…',liberado:'Entrega simulada. Nenhum item real foi concedido.',erro:'Não foi possível concluir a simulação. Reinicie e tente novamente.'};
function activate(index,focus=false){tabs.forEach((item,i)=>{item.tab.setAttribute('aria-selected',String(i===index));item.tab.tabIndex=i===index?0:-1;item.panel.hidden=i!==index;});if(focus)tabs[index].tab.focus();}
tabs.forEach(({tab},index)=>{
 tab.addEventListener('click',()=>activate(index));
 tab.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();activate(next,true);});
});activate(0);
const initial=()=>({orderId:'93d092db-33bd-4cd9-92f8-9da1b9b10f7d',uid:'conta-ficticia',status:'reservado',moeda:'BRL',valorCentavos:521,itens:[{produto:'gold',quantidade:1000},{produto:'material',materialId:'madeira_ficticia',quantidade:10},{produto:'tema_trilha',signos:['aries']}]});
let sample=initial(),history=[];
const signNames={aries:'Áries'};
function renderItem(item){
 if(item.produto==='gold')return `${item.quantidade.toLocaleString('pt-BR')} gold`;
 if(item.produto==='material')return `${item.quantidade.toLocaleString('pt-BR')} × madeira fictícia`;
 return `Tema + trilha: ${item.signos.map(s=>signNames[s]||s).join(', ')}`;
}
function updateButton(){ $('admin-confirm').disabled=busy||displayed?.status!=='reservado'||!$('admin-check-account').checked||!$('admin-check-pix').checked; }
function render(state){
 displayed=state.pedido;busy=state.status==='consultando'||state.status==='liberando';$('admin-status').textContent=statusText[state.status]||'Demonstração indisponível.';
 $('admin-uid').textContent=displayed?.uid||'—';$('admin-order-id').textContent=displayed?.orderId||'—';
 $('admin-order-state').textContent=displayed?.status==='confirmado'?'ENTREGA SIMULADA':displayed?.status==='reservado'?'AGUARDANDO SIMULAÇÃO':'—';
 $('admin-total').textContent=displayed?`R$ ${(displayed.valorCentavos/100).toFixed(2).replace('.',',')}`:'—';
 $('admin-items').replaceChildren();for(const item of displayed?.itens||[]){const li=document.createElement('li');li.textContent=renderItem(item);$('admin-items').append(li);}
 updateButton();
}
function renderHistory(){
 $('admin-history').replaceChildren();
 if(!history.length){const li=document.createElement('li');li.textContent='Nenhuma entrega simulada ainda.';$('admin-history').append(li);return;}
 for(const entry of history){const li=document.createElement('li');li.textContent=entry;$('admin-history').append(li);}
}
const admin=criarAdminCarrinhoLaboratorio({
 consultar:async id=>{if(id!==sample.orderId)throw Error('Exemplo indisponível');return structuredClone(sample);},
 liberar:async({orderId,referencia})=>{
  if(orderId!==sample.orderId||referencia!=='pix-ficticio-123')throw Error('Exemplo indisponível');
  if(sample.status==='confirmado')return 'ja_aplicado';
  sample.status='confirmado';history.push('Entrega fictícia registrada nesta sessão: gold, material e tema com trilha.');renderHistory();return 'aplicado';
 },onChange:render
});
$('admin-go-conference').addEventListener('click',()=>activate(1,true));
for(const id of ['admin-check-account','admin-check-pix'])$(id).addEventListener('change',updateButton);
$('admin-confirm').addEventListener('click',async()=>{try{await admin.confirmar({referencia:$('admin-reference').value,conferiConta:$('admin-check-account').checked,conferiPix:$('admin-check-pix').checked});}catch{/* O modelo já apresenta falha sem detalhes. */}});
$('admin-reset').addEventListener('click',async()=>{admin.limpar();sample=initial();history=[];$('admin-check-account').checked=false;$('admin-check-pix').checked=false;renderHistory();try{await admin.buscar(sample.orderId);activate(0,true);}catch{/* Estado informado pelo modelo. */}});
try{await admin.buscar(sample.orderId);}catch{/* Estado informado pelo modelo. */}
