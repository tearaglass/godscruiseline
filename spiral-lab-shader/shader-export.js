import {vertex,feedback,surface} from './shader-sources.js';

const encoder=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;
 return n>>>0;
});
function crc32(bytes){
 let crc=0xffffffff;
 for(const byte of bytes)crc=crcTable[(crc^byte)&255]^(crc>>>8);
 return (crc^0xffffffff)>>>0;
}

// Store-only ZIP: small exports need no compression library or network service.
export function makeZip(files){
 const parts=[],directory=[];let offset=0;
 for(const [path,content] of Object.entries(files)){
  const name=encoder.encode(path),bytes=typeof content==='string'?encoder.encode(content):content;
  const crc=crc32(bytes),local=new Uint8Array(30+name.length),v=new DataView(local.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);
  v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);local.set(name,30);
  const central=new Uint8Array(46+name.length),c=new DataView(central.buffer);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);
  c.setUint32(16,crc,true);c.setUint32(20,bytes.length,true);c.setUint32(24,bytes.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);central.set(name,46);
  parts.push(local,bytes);directory.push(central);offset+=local.length+bytes.length;
 }
 const size=directory.reduce((sum,entry)=>sum+entry.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);
 e.setUint32(0,0x06054b50,true);e.setUint16(8,directory.length,true);e.setUint16(10,directory.length,true);e.setUint32(12,size,true);e.setUint32(16,offset,true);
 return new Blob([...parts,...directory,end],{type:'application/zip'});
}

const runtimeFiles=['index.html','shader-instrument.js','shader-config.js','shader-renderer.js','shader-sources.js','shader-export.js','config.js','scenes.js','renderer.js','geometry.js','materials.js','recording.js','style.css','instrument.css'];

export async function exportShader(snapshot){
 const files={};
 await Promise.all(runtimeFiles.map(async path=>{
  const response=await fetch(new URL(path,import.meta.url));
  if(!response.ok)throw Error(`Could not export ${path}: ${response.status}`);
  files[path]=await response.text();
 }));
 // The exported scene is embedded so it opens without touching the source app's
 // saved library. Escape '<' to prevent a JSON string closing its script tag.
 const json=JSON.stringify(snapshot,null,2);
 files['index.html']=files['index.html'].replace(/<script type="application\/json" id="exportSnapshot">[\s\S]*?<\/script>\s*/g,'').replace('</body>',`<script type="application/json" id="exportSnapshot">${json.replace(/</g,'\\u003c')}</script>\n</body>`);
 files['scene.json']=json;
 files['shaders/fullscreen.vert']=vertex.trim()+'\n';
 files['shaders/feedback.frag']=feedback.trim()+'\n';
 files['shaders/surface.frag']=surface.trim()+'\n';
 files['README.txt']=`Spiral Lab shader export

Run the browser example:
  python3 -m http.server 4020 --bind 127.0.0.1
Then open http://127.0.0.1:4020

The example opens the exported scene settings. Its saved library is separate
from the source app. No browser presets are included or modified.

GLSL ES 1.00 / WebGL 1 files:
  shaders/fullscreen.vert: shared fullscreen vertex shader
  shaders/feedback.frag: evolving surface-height pass
  shaders/surface.frag: lighting and color pass

These are multipass shaders, not a single standalone Shadertoy fragment.
See shader-renderer.js for every uniform value, texture setup and pass order.
1. Draw the current geometry into an RGBA texture (alpha is the shape mask).
2. Run feedback.frag with source and the previous height texture, into a second
   RGBA8 framebuffer. Swap the height buffers each simulation step.
3. Run surface.frag with the latest heightMap to produce the visible image.
Use linear filtering and clamp-to-edge. Upload the source canvas with Y flipped.
The vertex attribute 'position' is a fullscreen triangle pair in clip space.
The renderer supplies normalized center, inverse texture size as pixel,
elapsed seconds as time, and frame seconds as dt. Begin with cleared buffers.

The geometry generator and animation runtime are included because the GLSL
passes consume a shape texture; shader files alone do not generate the coils.
scene.json stores controls, seed, view and time, not accumulated feedback pixels.
Feedback therefore rebuilds after opening. This is fixed-view surface relief,
not a 3D mesh. Exported video and PNG remain available in the browser example.
`;
 return makeZip(files);
}
