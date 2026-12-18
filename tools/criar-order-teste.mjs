/** Ferramenta manual de laboratório: cria UMA Order de Checkout Pro.
 * Não confirma pagamentos, não libera itens e não faz parte do Worker publicado.
 * Não é possível distinguir teste de produção pelo token; a pessoa responsável
 * DEVE conferir no painel que copiou a credencial da seção de TESTE.
 */
import {open} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {pathToFileURL} from 'node:url';
import {createCheckoutOrder} from '../worker-pagamentos/mercadopago-orders.mjs';

const endpoint='https://api.mercadopago.com/v1/orders';
const selection=Object.freeze({produto:'tema',signos:Object.freeze(['aries'])});

/** Cria no máximo uma tentativa por arquivo de estado, que deve ficar privado.
 * Após qualquer erro é obrigatório investigar no painel antes de nova tentativa.
 */
export async function criarUmaOrder({token,statePath,fetcher=fetch}) {
 if(typeof token!=='string'||!/^[-A-Za-z0-9_]{1,1024}$/.test(token)||typeof statePath!=='string'||!statePath) return 'dados_invalidos';
 let file;
 try {file=await open(statePath,'wx',0o600);}
 catch(error) {return error?.code==='EEXIST'?'tentativa_ja_registrada':'registro_indisponivel';}
 const orderId=randomUUID();
 try {
  // Persistir ANTES da rede: se houver pane ou resposta perdida, não repetir.
  await file.writeFile(JSON.stringify({fase:'iniciada',orderId,produto:'tema',valorCentavos:300})+'\n');
  await file.sync();
 } catch {await file.close();return 'registro_indisponivel';}
 try {
  const restricted=async(url,options)=>{
   if(url!==endpoint || options.method!=='POST') throw Error('Destino não autorizado');
   return fetcher(endpoint,{...options,redirect:'error',signal:AbortSignal.timeout(20000)});
  };
  const order=await createCheckoutOrder({selection,orderId,accessToken:token},restricted);
  // URL e IDs podem ser sensíveis. Guardar apenas localmente com permissão 600.
  await file.writeFile(JSON.stringify({fase:'criada',providerOrderId:order.orderId,checkoutUrl:order.checkoutUrl})+'\n');
  await file.sync();
  return 'order_criada';
 } catch {return 'resultado_indeterminado';}
 finally {await file.close();}
}

async function main() {
 if(!process.stdin.isTTY || !process.stdout.isTTY) {console.log('Use um terminal interativo.');return;}
 let muted=false,shown=0;
 const output=new Writable({write(chunk,encoding,callback){if(!muted)process.stdout.write(chunk,encoding);callback();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});
 function indicate(char,key={}) {
  if(key.name==='backspace'&&shown>0){process.stdout.write('\b \b');shown--;return;}
  if(typeof char==='string'&&char&&!key.ctrl&&!key.meta&&!['return','enter','escape','tab'].includes(key.name)){process.stdout.write('*');shown++;}
 }
 try {
  console.log('Criação manual de UMA Order de Checkout Pro para teste, tema Áries, R$ 3,00.');
  console.log('ATENÇÃO: um token de produção pode criar uma Order real. O programa não identifica o ambiente.');
  console.log('Confirme no painel que o token é da seção Credenciais de TESTE. Não pague com dinheiro real.');
  const confirmation=(await rl.question('Digite CRIAR TESTE para confirmar, ou Enter para cancelar: ')).trim();
  if(confirmation!=='CRIAR TESTE'){console.log('Cancelado. Nenhuma Order foi criada.');return;}
  process.stdout.write('Access Token de TESTE (aparecem asteriscos): ');
  process.stdin.on('keypress',indicate);muted=true;
  let token;
  try {token=await rl.question('');} finally {process.stdin.off('keypress',indicate);muted=false;process.stdout.write('\n');}
  const result=await criarUmaOrder({token:token.trim(),statePath:resolve('order-teste-local.jsonl')});
  console.log('Resultado: '+result);
  console.log('Não envie token, IDs, conteúdo do arquivo local ou link de checkout.');
  if(result==='resultado_indeterminado'||result==='tentativa_ja_registrada') console.log('Não tente criar novamente. Verifique a tentativa no painel de teste antes de qualquer nova ação.');
 } catch {console.log('\nTeste interrompido. Não repita sem verificar no painel se uma Order foi criada.');}
 finally {rl.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main();
