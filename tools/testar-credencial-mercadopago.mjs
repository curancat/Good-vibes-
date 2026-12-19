/** Diagnóstico manual de leitura: não cria Orders nem processa pagamentos.
 * A resposta não é exibida nem armazenada. A aceitação do token não prova
 * que ele é de teste: o responsável deve verificar o ambiente no painel.
 */
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {pathToFileURL} from 'node:url';

const endpoint='https://api.mercadolibre.com/users/me';
export async function consultarCredencial(token,fetcher=fetch) {
 if(typeof token!=='string' || token.length<1 || token.length>1024 || !/^[A-Za-z0-9_-]+$/.test(token)) return 'credencial_invalida';
 try {
  const response=await fetcher(endpoint,{method:'GET',redirect:'error',headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},signal:AbortSignal.timeout(20000)});
  // O corpo pode conter dados pessoais; nunca ler, mostrar ou salvar.
  await response.body?.cancel();
  if(response.ok) return 'consulta_permitida';
  if(response.status===401 || response.status===403) return 'consulta_recusada';
  return 'consulta_indisponivel';
 } catch {return 'consulta_indisponivel';}
}
async function main() {
 if(!process.stdin.isTTY || !process.stdout.isTTY) {console.log('Use um terminal interativo.');return;}
 let muted=false,shown=0;
 const output=new Writable({write(chunk,encoding,callback){if(!muted)process.stdout.write(chunk,encoding);callback();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});
 function indicate(char,key={}) {
  if(key.name==='backspace' && shown>0) {process.stdout.write('\b \b');shown--;return;}
  if(typeof char==='string' && char && !key.ctrl && !key.meta && !['return','enter','escape','tab'].includes(key.name)) {process.stdout.write('*');shown++;}
 }
 try {
  console.log('Diagnóstico somente de leitura. Não cria Order nem realiza cobrança.');
  console.log('Confirme no painel Mercado Pago que a credencial foi copiada da seção Teste.');
  const confirm=(await rl.question('Digite TESTE para confirmar, ou pressione Enter para cancelar: ')).trim();
  if(confirm!=='TESTE') {console.log('Teste cancelado.');return;}
  process.stdout.write('Access Token de TESTE (aparecem asteriscos): ');
  process.stdin.on('keypress',indicate);muted=true;
  let token;
  try {token=await rl.question('');} finally {process.stdin.off('keypress',indicate);muted=false;process.stdout.write('\n');}
  const result=await consultarCredencial(token.trim());
  console.log('Resultado: '+result);
  console.log('A consulta não confirma por si só se a credencial é de teste. Não envie o token.');
 } catch {console.log('\nTeste interrompido.');} finally {rl.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main();
