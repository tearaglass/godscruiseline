// Update existing WebM duration metadata without re-encoding or moving blocks.
// Element IDs and time units: https://www.matroska.org/technical/elements.html
export async function setVideoDuration(blob, milliseconds) {
 if(!blob.type.includes('webm'))return blob;
 const buffer=await blob.arrayBuffer(),bytes=new Uint8Array(buffer),view=new DataView(buffer);
 function vint(offset,id=false){
  let length=1,mask=128;
  while(length<=8&&!(bytes[offset]&mask)){length++;mask>>=1;}
  if(length>8||offset+length>bytes.length)throw Error('Invalid element');
  let value=id?bytes[offset]:bytes[offset]&(mask-1);
  let unknown=!id&&value===mask-1;
  for(let i=1;i<length;i++){value=value*256+bytes[offset+i];unknown=unknown&&bytes[offset+i]===255;}
  return {value,length,unknown};
 }
 function children(start,end){
  const result=[];
  for(let offset=start;offset<end;){
   const id=vint(offset,true),size=vint(offset+id.length);
   const data=offset+id.length+size.length,next=size.unknown?end:data+size.value;
   if(next>end||next<=offset)throw Error('Invalid element size');
   result.push({id:id.value,data,end:next});offset=next;
  }
  return result;
 }
 try{
  const segment=children(0,bytes.length).find(e=>e.id===0x18538067);
  if(!segment)return blob;
  const info=children(segment.data,segment.end).find(e=>e.id===0x1549a966);
  if(!info)return blob;
  const entries=children(info.data,info.end),scale=entries.find(e=>e.id===0x2ad7b1);
  let tick=1000000;
  if(scale){tick=0;for(let i=scale.data;i<scale.end;i++)tick=tick*256+bytes[i];}
  const duration=entries.find(e=>e.id===0x4489);
  if(!duration||!tick)return blob;
  const value=milliseconds*1000000/tick,length=duration.end-duration.data;
  if(length===4)view.setFloat32(duration.data,value);
  else if(length===8)view.setFloat64(duration.data,value);
  else return blob;
  return new Blob([buffer],{type:blob.type});
 }catch{return blob;}
}
