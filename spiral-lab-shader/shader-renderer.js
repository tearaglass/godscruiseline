import {Renderer as CanvasRenderer} from './renderer.js';

// Canvas supplies the existing geometry. GPU buffers hold its evolving relief,
// never the lit image: old growth can be relit as the pointer moves.
import {vertex,feedback,surface} from './shader-sources.js';

export class Renderer {
 constructor(canvas){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');
  this.mask=document.createElement('canvas');this.geometry=new CanvasRenderer(this.mask);
  this.gpu=document.createElement('canvas');this.gl=this.gpu.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false});
  this.reset=true;this.cost=0;this.tick=0;this.targets=[];this.lost=false;
  this.gpu.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;canvas.dataset.shader='context-lost';});
  this.gpu.addEventListener('webglcontextrestored',()=>{this.lost=false;this.targets=[];this.initialize();this.resize(this.cssWidth,this.cssHeight);});
  if(this.gl){try{this.initialize();}catch(error){console.error(error);this.gl=null;}}
  canvas.dataset.shader=this.gl?'ready':'canvas-fallback';
 }
 initialize(){
  const gl=this.gl;
  this.feedbackProgram=this.program(feedback);this.surfaceProgram=this.program(surface);
  this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  this.source=this.texture();
 }
 program(fragment){
  const gl=this.gl,p=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(p,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return {handle:p,locations:new Map()};
 }
 texture(){
  const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;
 }
 resize(width,height){
  // A hidden window or unsized OBS source can report 0×0; a 0-pixel framebuffer
  // is incomplete and would stop startup. The next resize event sets the real size.
  width=Math.max(1,width);height=Math.max(1,height);
  this.cssWidth=width;this.cssHeight=height;
  this.geometry.resize(width,height);this.width=this.geometry.width;this.height=this.geometry.height;this.ratio=this.geometry.ratio;
  this.canvas.width=this.gpu.width=this.width;this.canvas.height=this.gpu.height=this.height;
  this.reset=true;
  if(!this.gl||this.lost)return;
  const gl=this.gl;gl.viewport(0,0,this.width,this.height);
  for(const target of this.targets){gl.deleteTexture(target.texture);gl.deleteFramebuffer(target.framebuffer);}
  this.targets=Array.from({length:2},()=>{
   const texture=this.texture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,this.width,this.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   const framebuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete shader framebuffer');
   return {texture,framebuffer};
  });
 }
 use(program,uniforms,textures){
  const gl=this.gl;gl.useProgram(program.handle);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
  const position=gl.getAttribLocation(program.handle,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  const location=key=>{if(!program.locations.has(key))program.locations.set(key,gl.getUniformLocation(program.handle,key));return program.locations.get(key);};
  Object.entries(uniforms).forEach(([key,value])=>{
   const loc=location(key);if(Array.isArray(value))gl[`uniform${value.length}fv`](loc,value);else gl.uniform1f(loc,value);
  });
  Object.entries(textures).forEach(([key,texture],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(location(key),i);});
  gl.drawArrays(gl.TRIANGLES,0,6);
 }
 render(s,time,seed,view,dt=1/60,still=false){
  const started=performance.now();
  const shapeState=JSON.stringify([s,seed,view.zoom,view.pan]);
  if(still&&this.lastShapeState!==shapeState)this.reset=true;
  this.lastShapeState=shapeState;
  if(!this.gl||this.lost){
   this.geometry.reset=this.reset;this.geometry.render(s,time,seed,view,dt,still);
   this.ctx.clearRect(0,0,this.width,this.height);this.ctx.drawImage(this.mask,0,0);this.reset=false;return;
  }
  const gl=this.gl;
  this.geometry.render({...s,transparent:true,trail:0,feedbackZoom:0,feedbackSpin:0,glow:0,opacity:1},time,seed,view,dt,true);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.source);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.mask);
  const wasReset=this.reset;
  if(wasReset){for(const t of this.targets){gl.bindFramebuffer(gl.FRAMEBUFFER,t.framebuffer);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);}this.reset=false;}
  const area=view.area??{x:0,y:0,width:this.cssWidth,height:this.cssHeight};
  const center=[(area.x+area.width/2+view.pan.x)/this.cssWidth,1-(area.y+area.height/2+view.pan.y)/this.cssHeight];
  const pixel=[1/this.width,1/this.height];
  // Pausing freezes deposited height, while pointer motion can still relight it.
  if(!still||wasReset){
   const step=wasReset?1:Math.min(.05,dt)*s.tempo;this.tick+=step;
   gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[1].framebuffer);
   this.use(this.feedbackProgram,{pixel,center,dt:step,time:this.tick,zoom:s.feedbackZoom,spin:s.feedbackSpin,trail:s.trail,dissolve:s.dissolve??(1-s.trail),growth:s.surfaceGrowth??.6,radius:Math.max(1,s.weight*.28)}, {source:this.source,history:this.targets[0].texture});
   this.targets.reverse();
  }
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  this.use(this.surfaceProgram,{pixel,light:[-.65+view.pointer.x/this.cssWidth*2,.9-view.pointer.y/this.cssHeight*2],ink:rgb(s.ink),field:rgb(s.field),relief:s.relief??1.2,roughness:s.roughness??(1-s.glow),glow:s.glow,transparent:s.transparent?1:0,hue:(s.hue+time*s.colorSpeed*12)*Math.PI/180,prism:s.prism,saturation:s.saturation*2,opacity:s.opacity},{heightMap:this.targets[0].texture});
  this.ctx.clearRect(0,0,this.width,this.height);this.ctx.drawImage(this.gpu,0,0);
  this.cost=this.cost*.9+(performance.now()-started)*.1;this.timings=this.geometry.timings;
  this.canvas.dataset.shader='ready';
 }
}
