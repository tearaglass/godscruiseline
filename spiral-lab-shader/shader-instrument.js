import {controls,defaults,groups,sanitize} from './shader-config.js';
import {scenes} from './scenes.js';
import {Renderer} from './shader-renderer.js';
import {makePoints,hash,TAU} from './geometry.js';
import {setVideoDuration} from './recording.js';
import {exportShader} from './shader-export.js';

const $=id=>document.getElementById(id);
const renderer=new Renderer($('stage'));
const embedded=document.getElementById('exportSnapshot');
const storagePrefix=embedded?'spiral-lab.shader.export.v1':'spiral-lab.shader';
const storageKey=`${storagePrefix}.instrument.v1`,savedKey=`${storagePrefix}.scenes.v1`;
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
let saved=read(savedKey,[]);if(!Array.isArray(saved))saved=[];
let s=sanitize({...defaults,family:'archimedean',mode:'tube',turns:4.5,weight:5.5,echoes:1,depth:1,tilt:25,perspective:.5,spin:.075,wobble:.3,pulse:.6,trail:.82,feedbackZoom:.13,feedbackSpin:.06,ink:'#c3bca5',field:'#202725',glow:.3}),seed=Math.floor(Math.random()*1e6),time=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let view={zoom:1,pan:{x:0,y:0},pointer:{x:0,y:0}};
let dirty=true,previous=0,lastSave=0,undo=[],redo=[],sceneIndex=0,recording=null;
const locked=new Set(),elements=new Map();
const snapshot=()=>({version:2,settings:{...s},seed,time,paused,view:{zoom:view.zoom,pan:{...view.pan},pointer:{...view.pointer}}});
function validateSnapshot(data) {
 if(!data||data.version!==2||!data.settings||typeof data.settings!=='object')throw Error('Not a saved spiral');
 return {settings:sanitize(data.settings),seed:Number.isFinite(data.seed)?data.seed:1,time:Number.isFinite(data.time)?Math.max(0,data.time):0,paused:typeof data.paused==='boolean'?data.paused:paused,
  view:{zoom:Math.max(.1,Math.min(6,Number(data.view?.zoom)||1)),pan:{x:Math.max(-10000,Math.min(10000,Number(data.view?.pan?.x)||0)),y:Math.max(-10000,Math.min(10000,Number(data.view?.pan?.y)||0))},pointer:{x:Math.max(-10000,Math.min(10000,Number(data.view?.pointer?.x)||0)),y:Math.max(-10000,Math.min(10000,Number(data.view?.pointer?.y)||0))}}};
}
function restore(data){const v=validateSnapshot(data);s=v.settings;seed=v.seed;time=v.time;paused=v.paused;view={...view,...v.view};renderer.reset=true;dirty=true;syncUI();}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(snapshot()));}catch{announce('Browser storage is unavailable. Export a scene to keep it.');}}
// Slider drags and wheel ticks fire constantly; write storage once they settle.
function persistSoon(){clearTimeout(persistSoon.timer);persistSoon.timer=setTimeout(persist,300);}
// Undo tracks what was shaped (settings, seed, view), not playback time.
const undoKey=snap=>JSON.stringify([snap.settings,snap.seed,snap.view.zoom,snap.view.pan]);
function remember(){const now=snapshot();if(undo.length&&undoKey(undo.at(-1))===undoKey(now))return;undo.push(now);if(undo.length>50)undo.shift();redo=[];}
function announce(text){$('notice').textContent=text;clearTimeout(announce.timer);announce.timer=setTimeout(()=>$('notice').textContent='',4500);}
function syncUI(){
 for(const [key,{input,number}] of elements){const c=controls[key];if(c.type==='checkbox')input.checked=s[key];else input.value=s[key];if(number)number.value=Number(s[key].toFixed(3));}
 $('seedReadout').textContent=`#${seed}`;$('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',paused?'Play':'Pause');$('pause').setAttribute('aria-pressed',String(paused));
 document.documentElement.style.setProperty('--field',s.field);
 document.documentElement.classList.toggle('transparent',s.transparent);
 $('autoMorph').setAttribute('aria-pressed',String(s.evolve));
 // Transparent and auto morph carry across scenes, so they don't change which scene is active.
 const matching=scenes.findIndex(p=>Object.keys(p).every(key=>key==='transparent'||key==='evolve'||p[key]===s[key]));
 if(matching>=0)sceneIndex=matching;
 document.querySelectorAll('.scene').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===matching)));
}
function createControl(key){
 const c=controls[key],label=document.createElement('label'),name=document.createElement('span');name.textContent=c.label;label.append(name);
 const input=document.createElement(c.type==='select'?'select':'input');input.id=key;input.setAttribute('aria-label',c.label);
 let number;
 if(c.type==='select')c.options.forEach((value,i)=>input.add(new Option(c.names?.[i]??value[0].toUpperCase()+value.slice(1),value)));
 else input.type=c.type;
 if(c.type==='range'){
  for(const attr of ['min','max','step'])input[attr]=c[attr];
  number=document.createElement('input');number.type='number';number.className='value';number.setAttribute('aria-label',`${c.label} value`);
  for(const attr of ['min','max','step'])number[attr]=c[attr];
 }
 if(c.type==='checkbox')label.classList.add('check-row');
 label.append(input);if(number)label.append(number);
 const update=event=>{
  const raw=c.type==='checkbox'?event.target.checked:c.type==='range'?Number(event.target.value):event.target.value;
  s=sanitize({...s,[key]:raw});dirty=true;
  if(key==='transparent'||key==='field'||key==='mode'||key==='family'||key==='blend')renderer.reset=true;
  syncUI();persistSoon();
 };
 input.addEventListener('pointerdown',remember);input.addEventListener('keydown',e=>{if(!e.repeat)remember();});input.addEventListener('input',update);
 if(number){number.addEventListener('focus',remember);number.addEventListener('change',update);}
 elements.set(key,{input,number});return label;
}
function buildControls(){
 const aside=$('controls');aside.replaceChildren();
 for(const [group,keys] of Object.entries(groups)){
  const section=document.createElement('details');section.className='control-section';section.open=['FORM','MATTER'].includes(group);
  const summary=document.createElement('summary'),heading=document.createElement('span');heading.textContent=group;summary.append(heading);
  const lock=document.createElement('button');lock.type='button';lock.textContent='○';lock.className='lock';lock.setAttribute('aria-label',`Lock ${group.toLowerCase()} during randomization`);lock.setAttribute('aria-pressed','false');
  lock.onclick=e=>{e.preventDefault();locked.has(group)?locked.delete(group):locked.add(group);lock.textContent=locked.has(group)?'●':'○';lock.setAttribute('aria-pressed',String(locked.has(group)));};summary.append(lock);section.append(summary);
  const body=document.createElement('div');body.className='section-body';keys.forEach(key=>body.append(createControl(key)));section.append(body);aside.append(section);
 }
}
function applySettings(next,{resetView=true,nextSeed=seed}={}){
 remember();s=sanitize(next);seed=nextSeed;if(resetView)view={...view,zoom:1,pan:{x:0,y:0}};
 renderer.reset=true;dirty=true;syncUI();persist();
}
function chooseScene(index){sceneIndex=(index+scenes.length)%scenes.length;applySettings({...scenes[sceneIndex],transparent:s.transparent});document.querySelectorAll('.scene').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===sceneIndex)));}
function randomize(){
 const nextSeed=Math.floor(Math.random()*1e6);let cursor=0;const random=()=>hash(cursor++,nextSeed);
 const base={...scenes[Math.floor(random()*scenes.length)],transparent:s.transparent};
 for(const key of ['turns','growth','harmonic','weight','spread','twist','length','swirl','tilt','wobble','prism','spin','counterspin']){
  const c=controls[key];base[key]=Math.max(c.min,Math.min(c.max,base[key]+(random()-.5)*(c.max-c.min)*.2));
 }
 base.hue=random()*360;base.target=scenes[Math.floor(random()*scenes.length)].family;
 for(const group of locked)groups[group].forEach(key=>base[key]=s[key]);
 applySettings(base,{nextSeed});
}
function buildScenes(){
 const rail=$('sceneRail');
 scenes.forEach((preset,i)=>{
  const button=document.createElement('button');button.className='scene';button.title=`Scene ${String(i+1).padStart(2,'0')} · ${preset.family} / ${preset.mode}`;button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(i===0));
  const preview=document.createElement('canvas');preview.width=120;preview.height=90;preview.setAttribute('aria-hidden','true');const c=preview.getContext('2d');
  c.translate(60,45);c.strokeStyle=preset.ink;c.lineWidth=.65;
  const points=makePoints(preset,0,1,550);
  for(let copy=0;copy<Math.min(5,preset.symmetry);copy++){c.save();c.rotate(copy*TAU/preset.symmetry);c.beginPath();points.forEach((q,j)=>j?c.lineTo(q.x*34,q.y*34):c.moveTo(q.x*34,q.y*34));c.stroke();c.restore();}
  const label=document.createElement('span');label.textContent=String(i+1).padStart(2,'0');button.append(preview,label);button.onclick=()=>chooseScene(i);rail.append(button);
 });
}
function saveScene(){
 const data=snapshot();saved.push(data);
 try{localStorage.setItem(savedKey,JSON.stringify(saved));refreshSaved();$('savedScenes').value=String(saved.length-1);announce(`Saved scene ${saved.length} on this device.`);}catch{saved.pop();announce('Could not save locally. Use Export scene.');}
}
function refreshSaved(){const select=$('savedScenes');select.replaceChildren(new Option(`Saved scenes (${saved.length})`,''));saved.forEach((v,i)=>select.add(new Option(`${String(i+1).padStart(2,'0')} · ${v.settings?.family??'spiral'} / ${v.settings?.mode??''}`,i)));}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=$('lastDownload');
 // Release the previous export so repeated recordings don't stay in memory.
 if(a.href.startsWith('blob:'))URL.revokeObjectURL(a.href);
 a.href=url;a.download=name;a.textContent=`Download ${name.split('.').pop().toUpperCase()}`;a.hidden=false;a.dataset.bytes=String(blob.size);
 // Keep a real link available if the browser declines an automatic download.
 a.click();
}
function updateArea(){
 const immersive=document.body.classList.contains('immersed'),mobile=innerWidth<=650;
 const side=immersive||mobile?0:$('controls').offsetWidth+36;
 view.area={x:0,y:immersive?0:60,width:innerWidth-side,height:innerHeight-(immersive?0:mobile?250:205)};
 renderer.reset=true;dirty=true;
}
function toggleImmersion(){const hidden=document.body.classList.toggle('immersed');$('controls').inert=hidden;$('sceneRail').inert=hidden;updateArea();}
function togglePause(){paused=!paused;dirty=true;syncUI();persist();}
function toggleMorph(){remember();s.evolve=!s.evolve;dirty=true;syncUI();persist();}
function undoChange(backward=true){
 const from=backward?undo:redo,to=backward?redo:undo,current=undoKey(snapshot());
 // Skip entries left by clicks that changed nothing.
 while(from.length&&undoKey(from.at(-1))===current)from.pop();
 if(!from.length)return;
 const keep={time,paused};to.push(snapshot());restore(from.pop());
 time=keep.time;paused=keep.paused;syncUI();persist();
}
function startRecording(durationMs=60000){
 if(recording){if(recording.state==='recording')recording.stop();return;}
 if(typeof MediaRecorder==='undefined'||!$('stage').captureStream){announce('Video recording is unavailable in this browser.');return;}
 let stream,timer;
 const resumeForExport=durationMs===6000&&paused;
 const cleanup=()=>{
  clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());recording=null;
  $('record').setAttribute('aria-pressed','false');$('record').textContent='Record video';$('export6').disabled=false;
  if(resumeForExport){paused=true;dirty=true;syncUI();persist();}
 };
 try{
  // Include current edits immediately, even if playback was paused.
  if(dirty){renderer.render(s,time,seed,view,1/60,paused);dirty=false;}
  stream=$('stage').captureStream(30);
  const chunks=[];
  const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
  recording=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:8000000}:undefined);
  const recorder=recording,recordSeed=seed;
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  let failed=false,timedOut=false;
  recorder.onerror=event=>{failed=true;cleanup();announce(`Recording failed: ${event.error?.message??'Unknown error'}`);};
  recorder.onstop=async()=>{
   if(failed)return;
   try{
    let blob=new Blob(chunks,{type:recorder.mimeType});
    if(timedOut&&durationMs===6000)blob=await setVideoDuration(blob,durationMs);
    download(blob,`spiral-${recordSeed}.${recorder.mimeType.includes('mp4')?'mp4':'webm'}`);
    announce('Video ready. Use the download link if it did not save automatically.');
   }catch(error){announce(`Recording failed: ${error.message}`);}finally{cleanup();}
  };
  recorder.start();
  timer=setTimeout(()=>{if(recorder.state==='recording'){timedOut=true;recorder.stop();}},durationMs);
  if(resumeForExport){paused=false;previous=0;dirty=true;syncUI();}
  $('record').setAttribute('aria-pressed','true');$('record').textContent='Stop recording';$('export6').disabled=true;
  announce(durationMs===6000?'Recording canvas only.':'Recording canvas only. Stops automatically at 60 seconds.');
 }catch(error){cleanup();announce(`Recording failed: ${error.message}`);}
}

buildControls();buildScenes();refreshSaved();
const current=read(storageKey,null);if(current){try{restore(current);}catch{}}
if(embedded){try{restore(JSON.parse(embedded.textContent));}catch(error){console.error(error);}}
syncUI();
$('randomize').onclick=randomize;$('deepOrbit').onclick=()=>chooseScene(5);$('pause').onclick=togglePause;
$('autoMorph').onclick=toggleMorph;$('saveScene').onclick=saveScene;$('immerse').onclick=toggleImmersion;$('exitImmersion').onclick=toggleImmersion;
$('fullscreen').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen();}catch{announce('Fullscreen is unavailable in this browser.');}};
$('exportPng').onclick=()=>{if(dirty){renderer.render(s,time,seed,view,1/60,paused);dirty=false;}$('stage').toBlob(blob=>{if(blob)download(blob,`spiral-${seed}.png`);},'image/png');};
$('exportScene').onclick=()=>download(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}),`spiral-${seed}.json`);
$('exportShader').onclick=async()=>{
 const button=$('exportShader');button.disabled=true;
 try{const data=snapshot();download(await exportShader(data),`spiral-shader-${data.seed}-${Date.now()}.zip`);}
 catch(error){announce(error.message);console.error(error);}
 finally{button.disabled=false;}
};
$('importScene').onclick=()=>$('sceneFile').click();
$('sceneFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>1000000)throw Error('Scene file is too large');const data=JSON.parse(await file.text());validateSnapshot(data);remember();restore(data);persist();announce('Scene restored.');}catch(error){announce(error.message);}e.target.value='';};
$('savedScenes').onchange=e=>{if(e.target.value==='')return;try{remember();restore(saved[Number(e.target.value)]);persist();}catch{announce('This saved scene could not be loaded.');}};
$('record').onclick=()=>startRecording();
$('export6').onclick=()=>startRecording(6000);
$('undo').onclick=()=>undoChange();$('redo').onclick=()=>undoChange(false);
$('fit').onclick=()=>{remember();view.zoom=1;view.pan={x:0,y:0};dirty=true;renderer.reset=true;persist();};
$('drawerToggle').onclick=()=>$('controls').classList.toggle('open');

const canvas=$('stage'),pointers=new Map();let drag=null,pinch=0;
canvas.addEventListener('pointerdown',e=>{remember();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY};if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);}});
canvas.addEventListener('pointermove',e=>{
 view.pointer={x:e.clientX-innerWidth/2,y:e.clientY-innerHeight/2};if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){const [a,b]=[...pointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)view.zoom=Math.max(.1,Math.min(6,view.zoom*distance/pinch));pinch=distance;}
 else if(drag&&pointers.has(e.pointerId)){view.pan.x+=e.clientX-drag.x;view.pan.y+=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};}
 dirty=true;
});
function endPointer(e){pointers.delete(e.pointerId);drag=null;pinch=0;persist();}
canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);
canvas.addEventListener('wheel',e=>{e.preventDefault();view.zoom=Math.max(.1,Math.min(6,view.zoom*Math.exp(-e.deltaY*.001)));dirty=true;persistSoon();},{passive:false});
canvas.addEventListener('dblclick',toggleImmersion);
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('immersed')){toggleImmersion();return;}
 if(e.target.closest('input,select,textarea')||e.altKey)return;
 if(e.ctrlKey||e.metaKey){if(e.key.toLowerCase()==='z'){e.preventDefault();undoChange(!e.shiftKey);}return;}
 if(e.repeat)return;
 const key=e.key.toLowerCase();
 if(e.code==='Space'){e.preventDefault();togglePause();}
 if(key==='r')randomize();if(key==='h')chooseScene(5);if(key==='f')toggleImmersion();if(key==='m')toggleMorph();if(key==='s')saveScene();
 if(key==='[')chooseScene(sceneIndex-1);if(key===']')chooseScene(sceneIndex+1);
});
const resize=()=>{renderer.resize(innerWidth,innerHeight);updateArea();};addEventListener('resize',resize);resize();
addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{previous=0;});
function frame(now){
 const dt=previous?Math.min(.05,(now-previous)/1000):1/60;previous=now;
 if(!document.hidden){
  if(!paused){time+=dt*s.tempo;dirty=true;}
  if(dirty){renderer.render(s,time,seed,view,dt,paused);dirty=false;}
  if(now-lastSave>3000){persist();lastSave=now;$('performance').textContent=`${Math.round(renderer.cost)} ms`;$('performance').dataset.cost=String(Math.round(renderer.cost));$('performance').title=renderer.timings;}
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
