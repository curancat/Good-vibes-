/** Formatação offline de dados fictícios, sem rede nem pedido ou pagamento.
 * Catálogo e cotador são injetados por configuração confiável. Não usar esta
 * mensagem como prova de pagamento, identidade ou autorização de entrega.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const signs=Object.freeze({aries:'Áries',touro:'Touro',gemeos:'Gêmeos',cancer:'Câncer',leao:'Leão',virgem:'Virgem',libra:'Libra',escorpiao:'Escorpião',sagitario:'Sagitário',capricornio:'Capricórnio',aquario:'Aquário',peixes:'Peixes'});
const products=Object.freeze({tema:'Tema',tema_trilha:'Tema + trilha',pacote:'Pacote de temas + trilhas'});
export function criarMensagemCarrinhoLaboratorio({cotar,nomesMateriais}) {
 if(typeof cotar!=='function'||!nomesMateriais||typeof nomesMateriais!=='object'||Array.isArray(nomesMateriais))throw Error('Configuração inválida');
 const names=new Map();
 for(const [id,name] of Object.entries(nomesMateriais)){
  if(!/^[\p{L}\p{N}_-]{1,64}$/u.test(id)||typeof name!=='string'||!name.trim()||name.length>100||/[\r\n\u0000-\u001f\u007f]/.test(name))throw Error('Configuração inválida');
  names.set(id,name);
 }
 return function mensagem(pedido) {
  if(!pedido||typeof pedido!=='object'||typeof pedido.orderId!=='string'||!UUID.test(pedido.orderId)||typeof pedido.uid!=='string'||!UID.test(pedido.uid)||pedido.status!=='reservado'||pedido.moeda!=='BRL'||!Number.isSafeInteger(pedido.valorCentavos))throw Error('Pedido inválido');
  const quote=cotar(pedido.itens);
  if(quote.valorCentavos!==pedido.valorCentavos||!Array.isArray(quote.itens))throw Error('Pedido inconsistente');
  const lines=quote.itens.map(item=>{
   if(item.produto==='gold')return `- Gold: ${item.quantidade.toLocaleString('pt-BR')}`;
   if(item.produto==='material'){
    const name=names.get(item.materialId);if(!name)throw Error('Material indisponível');
    return `- ${name}: ${item.quantidade.toLocaleString('pt-BR')}`;
   }
   if(!Object.hasOwn(products,item.produto)||!Array.isArray(item.signos)||item.signos.some(id=>!Object.hasOwn(signs,id)))throw Error('Item indisponível');
   return `- ${products[item.produto]}: ${item.signos.map(id=>signs[id]).join(', ')}`;
  });
  return ['SIMULAÇÃO — NÃO É PEDIDO REAL',`Pedido fictício: ${pedido.orderId}`,`Conta fictícia: ${pedido.uid}`,'Itens:',...lines,`Total fictício: R$ ${(quote.valorCentavos/100).toFixed(2).replace('.',',')}`,'Pagamento e entrega dependem de conferência; esta mensagem não comprova nenhum dos dois.'].join('\n');
 };
}
