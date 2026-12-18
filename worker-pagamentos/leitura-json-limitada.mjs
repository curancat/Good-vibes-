/** Leitura limitada em bytes e tempo. Não garante controle de taxa nem autenticação. */
const MAX_BODY=4096;
export async function lerJsonLimitado(request,timeoutMs=5000){
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000)throw Error('body_config');
 if(!/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get('content-type')||''))throw Error('content_type');
 const length=request.headers.get('content-length');
 if(length&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))throw Error('body_size');
 if(!request.body)throw Error('body');
 const reader=request.body.getReader();let bytes=0,timer,completed=false;const chunks=[];
 const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),timeoutMs);});
 try{
  while(true){
   const part=await Promise.race([reader.read(),timeout]);
   if(part.timeout)throw Error('body_timeout');
   if(part.done){completed=true;break;}
   if(!(part.value instanceof Uint8Array))throw Error('body');
   bytes+=part.value.byteLength;if(bytes>MAX_BODY||chunks.length>=MAX_BODY)throw Error('body_size');
   chunks.push(part.value);
  }
 }finally{
  clearTimeout(timer);
  if(!completed)reader.cancel().catch(()=>{});
  try{reader.releaseLock();}catch{}
 }
 const data=new Uint8Array(bytes);let pos=0;
 for(const chunk of chunks){data.set(chunk,pos);pos+=chunk.byteLength;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
}
