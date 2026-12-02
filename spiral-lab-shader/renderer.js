import {makePoints,TAU} from './geometry.js';
import {paintMaterial} from './materials.js';

export class Renderer {
 constructor(canvas) {
  this.canvas=canvas;this.ctx=canvas.getContext('2d');
  this.source=document.createElement('canvas');this.buffer=this.source.getContext('2d');
  this.frame=document.createElement('canvas');this.frameCtx=this.frame.getContext('2d');
  this.glow=document.createElement('canvas');this.glowCtx=this.glow.getContext('2d');
  this.history=document.createElement('canvas');this.historyCtx=this.history.getContext('2d');
  this.quality=1;this.cost=0;this.reset=true;
 }
 resize(width,height) {
  // Bound the pixel cost on Retina displays. Exports can render at their own size.
  const ratio=Math.min(1,devicePixelRatio||1,1600/Math.max(width,height));
  this.width=Math.round(width*ratio);this.height=Math.round(height*ratio);this.ratio=ratio;
  for(const c of [this.canvas,this.source,this.frame,this.history]){c.width=this.width;c.height=this.height;}
  this.glow.width=Math.ceil(this.width/3);this.glow.height=Math.ceil(this.height/3);this.reset=true;
 }
 render(s,time,seed,view,dt=1/60,still=false) {
  const started=performance.now(),w=this.width,h=this.height;
  if(this.transparent!==s.transparent){this.reset=true;this.transparent=s.transparent;}
  const area=view.area??{x:0,y:0,width:w/this.ratio,height:h/this.ratio};
  const scale=Math.min(area.width,area.height)*this.ratio*.44*s.size*view.zoom;
  const c=this.ctx;
  const continuous=['line','ribbon','tube','braid','lace','waveform'].includes(s.mode);
  const copies=s.echoes*s.symmetry*s.depth;
  const budget=(s.mode==='ribbon'?3500:continuous?18000:4500)*this.quality;
  const count=Math.max(32,Math.min(s.density,Math.floor(budget/copies)));
  const color=(echo)=>{
   const hex=s.ink.slice(1),r=parseInt(hex.slice(0,2),16)/255,g=parseInt(hex.slice(2,4),16)/255,bl=parseInt(hex.slice(4,6),16)/255;
   const max=Math.max(r,g,bl),min=Math.min(r,g,bl),d=max-min;
   const base=d===0?0:60*(max===r?(g-bl)/d:max===g?(bl-r)/d+2:(r-g)/d+4);
   const hue=base+s.hue+echo*s.prism*90+time*s.colorSpeed*12;
   return `hsla(${hue},${s.saturation*85}%,${(max+min)*43}%,${s.opacity*(1-s.fade*echo/s.echoes)})`;
  };
  // Reuse geometry; draw bounded batches directly to avoid forced GPU readbacks.
  const geometry=Array.from({length:s.echoes},(_,echo)=>makePoints(s,time,seed,count,echo));
  const built=performance.now();
  const centerX=(area.x+area.width/2+view.pan.x)*this.ratio,centerY=(area.y+area.height/2+view.pan.y)*this.ratio;
  c.globalCompositeOperation='source-over';
  if(!this.reset&&!still&&(s.feedbackZoom||s.feedbackSpin)){
   this.historyCtx.clearRect(0,0,w,h);this.historyCtx.drawImage(this.canvas,0,0);
   if(s.transparent)c.clearRect(0,0,w,h);
   else{c.fillStyle=s.field;c.fillRect(0,0,w,h);}
   c.save();c.translate(centerX,centerY);
   const growth=Math.exp(s.feedbackZoom*dt*.4);c.scale(growth,growth);c.rotate(s.feedbackSpin*dt*.3);
   c.drawImage(this.history,-centerX,-centerY);c.restore();
  }
  const fade=still||this.reset?1:1-Math.pow(s.trail*.96,Math.max(dt,.001)*60);
  if(s.transparent){
   // Fade alpha itself: painting the field color here would bake it into exports.
   if(still||this.reset)c.clearRect(0,0,w,h);
   else{c.globalCompositeOperation='destination-out';c.globalAlpha=fade;c.fillStyle='#000';c.fillRect(0,0,w,h);}
   c.globalCompositeOperation='source-over';
  }else{c.globalAlpha=fade;c.fillStyle=s.field;c.fillRect(0,0,w,h);}
  c.globalAlpha=1;
  c.save();c.translate(centerX,centerY);
  c.translate(view.pointer.x*this.ratio*s.gravity*.08,view.pointer.y*this.ratio*s.gravity*.08);
  c.globalCompositeOperation=s.blend;
  for(let layer=s.depth-1;layer>=0;layer--) {
   let z=layer;
   if(s.depth>1&&s.flow!==0)z=((layer+time*s.flow*.35)%s.depth+s.depth)%s.depth;
   const k=Math.exp(-z*s.spacing);
   const edge=s.depth>1&&s.flow!==0?Math.min(1,z*2,(s.depth-z)*2):1;
   const alpha=edge*Math.pow(.79,layer)/Math.sqrt(s.symmetry);
   for(let copy=0;copy<s.symmetry;copy++) {
    c.save();c.rotate(copy*TAU/s.symmetry+layer*s.spread*.5);
    c.scale(k*(s.mirror&&copy%2?-1:1),k);
    c.translate(Math.cos(time*.12+layer)*s.orbit*scale,Math.sin(time*.16+layer)*s.orbit*scale);
    for(let echo=s.echoes-1;echo>=0;echo--){
     c.save();c.rotate(s.rotation*Math.PI/180+echo*s.spread+time*s.counterspin*echo);
     c.scale(1-echo*.012,1-echo*.012);
     const ink=color(echo);c.globalAlpha=alpha;
     if(s.glow>.01){
      c.globalAlpha=alpha*s.glow*.12;
      paintMaterial(c,geometry[echo],{...s,weight:s.weight*(1+s.glow*2)},scale,time,ink);
      c.globalAlpha=alpha;
     }
     paintMaterial(c,geometry[echo],s,scale,time,ink);c.restore();
    }
    c.restore();
   }
  }
  c.restore();
  this.reset=false;
  this.cost=this.cost*.9+(performance.now()-started)*.1;
  this.timings=`Geometry ${Math.round(built-started)} ms · Drawing ${Math.round(performance.now()-built)} ms · ${count} points`;
  if(this.cost>27)this.quality=Math.max(.3,this.quality*.985);
  else if(this.cost<15)this.quality=Math.min(1,this.quality+.002);
 }
}
