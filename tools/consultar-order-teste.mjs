/** Diagnóstico de leitura da Order local; não processa pagamento nem libera itens. */
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {pathToFileURL} from 'node:url';
import {consultarOrder} from '../worker-pagamentos/confirmacao.mjs';
const ORDER=/^ORD[A-Za-z0-9_-]{1,125}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses=new Set(['created','action_required','processing','processed','canceled','expired','failed','refunded','charged_back']);
const details=new Set(['accredited','waiting_payment','waiting_transfer','partially_paid','refunded','partially_refunded','charged_back','rejected','pending']);
function known(value,allowed){return value===undefined?'ausente':allowed.has(value)?value:'outro';}
function amount(value){return value===undefined?'ausente':typeof value==='string' && /^(?:3|3\.0|3\.00)$/.test(value)?'confere':'nao_confere_ou_formato_diferente';}
function list(value){return value===undefined?'ausente':Array.isArray(value)?value.length===0?'vazia':value.length===1?'um':'mais_de_um':'formato_invalido';}
function fieldType(value) {return value===undefined?'ausente':typeof value==='string'?'texto':typeof value==='number'?'numero':'outro';}

/** Nunca retorna a resposta bruta, token, UID, referência, Order ID ou checkout. */
export async function consultarOrderTeste({token,statePath,fetcher=fetch}) {
 if(typeof token!=='string' || !/^[-A-Za-z0-9_]{1,1024}$/.test(token) || typeof statePath!=='string' || !statePath) return {resultado:'dados_invalidos'};
 let initial,created;
 try {
  const text=await readFile(statePath,'utf8');
  if(text.length>16384) return {resultado:'registro_invalido'};
  const lines=text.trim().split('\n');if(lines.length!==2) return {resultado:'registro_invalido'};
  [initial,created]=lines.map(JSON.parse);
  if(initial.fase!=='iniciada' || !UUID.test(initial.orderId || '') || initial.produto!=='tema' || initial.valorCentavos!==300 || created.fase!=='criada' || !ORDER.test(created.providerOrderId || '')) return {resultado:'registro_invalido'};
 } catch {return {resultado:'registro_indisponivel'};}
 try {
  const expected=`https://api.mercadopago.com/v1/orders/${created.providerOrderId}`;
  const restricted=async(url,options)=>{
   if(url!==expected || (options.method && options.method!=='GET')) throw Error('Destino não autorizado');
   return fetcher(expected,{...options,method:'GET',redirect:'error',signal:AbortSignal.timeout(20000)});
  };
  const order=await consultarOrder({providerId:created.providerOrderId,accessToken:token},restricted);
  const live=order.live_mode===true?'true':order.live_mode===false?'false':order.live_mode===undefined?'ausente':'tipo inesperado';
  const payments=order.transactions?.payments;
  const payment=Array.isArray(payments)&&payments.length===1 ? payments[0] : undefined;
  return {
   resultado:'consulta_concluida',
   status:statuses.has(order.status)?order.status:'outro_ou_ausente',
   detalhe_order:known(order.status_detail,details),
   total_pago:amount(order.total_paid_amount),
   pagamentos:list(payments),
   estado_pagamento:known(payment?.status,statuses),
   detalhe_pagamento:known(payment?.status_detail,details),
   valor_pago:amount(payment?.paid_amount),
   reembolsos:list(order.transactions?.refunds),
   contestacoes:list(order.transactions?.chargebacks),
   live_mode:live,
   application_id:fieldType(order.integration_data?.application_id),
   referencia:order.external_reference===initial.orderId?'confere':'nao_confere_ou_ausente',
   valor:order.total_amount==='3.00'?'confere':'nao_confere_ou_formato_diferente',
   moeda:order.currency==='BRL'?'BRL':order.currency===undefined?'ausente':'outro',
   processamento:order.processing_mode==='manual'?'manual':order.processing_mode===undefined?'ausente':'outro',
  };
 } catch {return {resultado:'consulta_nao_concluida'};}
}
async function main() {
 if(!process.stdin.isTTY || !process.stdout.isTTY){console.log('Use um terminal interativo.');return;}
 let muted=false,shown=0;
 const output=new Writable({write(chunk,encoding,callback){if(!muted)process.stdout.write(chunk,encoding);callback();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});
 function indicate(char,key={}) {
  if(key.name==='backspace'&&shown>0){process.stdout.write('\b \b');shown--;return;}
  if(typeof char==='string'&&char&&!key.ctrl&&!key.meta&&!['return','enter','escape','tab'].includes(key.name)){process.stdout.write('*');shown++;}
 }
 try {
  console.log('Consulta somente de leitura. Não efetua pagamentos, não cria Order nem libera itens.');
  console.log('Use somente o Access Token da seção Credenciais de TESTE. O ambiente não é detectado pelo token.');
  const confirm=(await rl.question('Digite TESTE para confirmar, ou Enter para cancelar: ')).trim();
  if(confirm!=='TESTE'){console.log('Consulta cancelada.');return;}
  process.stdout.write('Access Token de TESTE (aparecem asteriscos): ');
  process.stdin.on('keypress',indicate);muted=true;
  let token;try{token=await rl.question('');}finally{process.stdin.off('keypress',indicate);muted=false;process.stdout.write('\n');}
  const result=await consultarOrderTeste({token:token.trim(),statePath:resolve('order-teste-local.jsonl')});
  for(const [key,value] of Object.entries(result)) console.log(`${key}: ${value}`);
  console.log('Não envie token, IDs, arquivo local ou link de checkout.');
 } catch {console.log('\nConsulta interrompida.');} finally {rl.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main();
