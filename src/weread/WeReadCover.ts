/** Inspect raster signatures: some official cover downloads use octet-stream. */
export function weReadCoverDataUrl(status:number,contentType:string,body:ArrayBuffer):string|null {
 if(status!==200||!body.byteLength||body.byteLength>2000000)return null;
 const b=new Uint8Array(body);
 const matches=(offset:number,bytes:number[])=>bytes.every((v,i)=>b[offset+i]===v);
 let mime:string|undefined;
 if(matches(0,[255,216,255]))mime='image/jpeg';
 else if(matches(0,[137,80,78,71,13,10,26,10]))mime='image/png';
 else if(matches(0,[71,73,70,56])&&(matches(4,[55,97])||matches(4,[57,97])))mime='image/gif';
 else if(matches(0,[82,73,70,70])&&matches(8,[87,69,66,80]))mime='image/webp';
 if(!mime)return null;
 const declared=contentType.split(';')[0].trim().toLowerCase();
 if(declared&&!['application/octet-stream','binary/octet-stream',mime].includes(declared))return null;
 return `data:${mime};base64,${Buffer.from(body).toString('base64')}`;
}
