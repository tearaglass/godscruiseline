import {TAU} from './geometry.js';

// Each material builds a few combined paths. Glow is applied once by the renderer.
export function paintMaterial(ctx,points,s,scale,time,color) {
 const w=s.weight, mode=s.mode,opacity=ctx.globalAlpha;
 ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.setLineDash(s.fragment>0?[Math.max(1,15*(1-s.fragment)),2+s.fragment*28]:[]);
 ctx.lineDashOffset=-time*s.flow*35;
 const xy=q=>[q.x*scale,q.y*scale];
 const width=q=>w*Math.max(.12,1+s.taper*(q.p*2-1));
 const strokeOffset=(offset,phase=0)=>{
  ctx.beginPath();points.forEach((q,i)=>{
   const d=typeof offset==='function'?offset(q):offset;
   const x=q.x*scale+q.nx*d,y=q.y*scale+q.ny*d;
   i?ctx.lineTo(x,y):ctx.moveTo(x,y);
  });ctx.stroke();
 };
 if(mode==='line'){strokeOffset(0);return;}
 if(mode==='tube') {
  ctx.lineWidth=w*5;strokeOffset(0);
  ctx.strokeStyle='rgba(0,0,0,.33)';ctx.lineWidth=w*2;strokeOffset(w);
  ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=Math.max(.4,w*.5);strokeOffset(-w*.85);return;
 }
 if(mode==='braid') {
  ctx.lineWidth=Math.max(.5,w*.7);
  for(let strand=0;strand<3;strand++) {
   ctx.globalAlpha=opacity*(.45+strand*.22);
   strokeOffset(q=>Math.sin(q.p*TAU*s.twist+time*s.flow+strand*TAU/3)*w*3*s.weave);
  }ctx.globalAlpha=opacity;return;
 }
 if(mode==='ribbon') {
  ctx.setLineDash([]);ctx.beginPath();
  const edge=(q,sign)=>{const d=width(q)*(1+Math.sin(q.p*TAU*s.twist+time*s.flow)*.75)*s.length*2;return [q.x*scale+q.nx*d*sign,q.y*scale+q.ny*d*sign];};
  points.forEach((q,i)=>{const [x,y]=edge(q,1);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
  [...points].reverse().forEach(q=>ctx.lineTo(...edge(q,-1)));ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=.6;strokeOffset(0);return;
 }
 if(mode==='lace') {
  ctx.lineWidth=Math.max(.3,w*.35);strokeOffset(0);ctx.beginPath();
  const skip=Math.max(3,Math.floor(points.length/(s.turns+1)*s.weave));
  for(let i=0;i<points.length-skip;i+=2){ctx.moveTo(...xy(points[i]));ctx.lineTo(...xy(points[i+skip]));}ctx.stroke();return;
 }
 if(mode==='waveform') {
  ctx.lineWidth=Math.max(.4,w*.45);strokeOffset(q=>Math.sin(q.p*TAU*(10+s.twist*5)-time*s.flow*2)*width(q)*s.length*8);return;
 }
 ctx.setLineDash([]);
 const filled=['dots','beads','dust','petals','scales','facets'].includes(mode);
 // Three batches create variation in translucency without per-particle draw calls.
 for(let batch=0;batch<3;batch++) {
  ctx.globalAlpha=opacity*(.35+batch*.325);ctx.beginPath();
  for(let i=batch;i<points.length;i+=3) {
   const q=points[i];
   if(q.grain<s.fragment*.7)continue;
   let [x,y]=xy(q),r=width(q),a=q.a+Math.sin(q.p*s.twist*TAU+time*s.flow)*s.weave;
   const jitter=s.scatter*w*(mode==='dust'?20:3);
   x+=(q.grain-.5)*jitter;y+=(Math.sin(i*57.3+1)-.5)*jitter;
   if(mode==='filament'||mode==='hatch') {
    const length=r*s.length*(3+q.grain*12);
    const ca=Math.cos(a+Math.PI/2),sa=Math.sin(a+Math.PI/2);
    ctx.moveTo(x-ca*length*.3,y-sa*length*.3);ctx.lineTo(x+ca*length,y+sa*length);
    if(mode==='hatch'){ctx.moveTo(x-sa*length,y+ca*length);ctx.lineTo(x+sa*length,y-ca*length);}
   } else if(mode==='petals'||mode==='scales') {
    const rx=Math.max(.1,r*s.length*(2+q.grain*3));
    ctx.moveTo(x+Math.cos(a)*rx,y+Math.sin(a)*rx);ctx.ellipse(x,y,rx,Math.max(.1,r*.7),a,0,mode==='scales'?Math.PI:TAU);ctx.closePath();
   } else if(mode==='facets') {
    const length=r*s.length*4;
    ctx.moveTo(x+Math.cos(a)*length,y+Math.sin(a)*length);
    ctx.lineTo(x+q.nx*r*2,y+q.ny*r*2);ctx.lineTo(x-q.nx*r*2,y-q.ny*r*2);ctx.closePath();
   } else {
    r=mode==='dust'?.3+q.grain*r*.7:mode==='beads'?r*(.5+q.grain):r;
    ctx.moveTo(x+r,y);ctx.arc(x,y,Math.max(.1,r),0,TAU);
   }
  }
  filled?ctx.fill():ctx.stroke();
 }
 ctx.globalAlpha=opacity;
 if(mode==='beads') {
  ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();
  points.forEach(q=>{const r=width(q)*(.5+q.grain),x=q.x*scale-r*.3,y=q.y*scale-r*.3;ctx.moveTo(x+r*.2,y);ctx.arc(x,y,Math.max(.1,r*.2),0,TAU)});ctx.fill();
 }
}
