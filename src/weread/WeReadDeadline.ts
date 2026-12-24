/** A stalled image transport must not retain the source's download queue forever. */
export async function withWeReadDeadline<T>(request:Promise<T>,milliseconds=8000):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([request,new Promise<never>((_resolve,reject)=>{timer=setTimeout(()=>reject(new Error('微信读书封面请求超时，可稍后重试。')),milliseconds);})]);}
 finally{if(timer)clearTimeout(timer);}
}
