// All ranges and defaults live here. A scene is just an object using these keys.
export const families = ['archimedean','logarithmic','fermat','lissajous','helix','hyperbolic','rose','epitrochoid','hypotrochoid','torus','superellipse','phyllotaxis'];
export const materials = ['line','ribbon','dots','rings','filament','beads','hatch','dust','braid','tube','lace','scales','petals','facets','waveform'];
export const materialNames = ['Thread','Ribbon','Seeds','Halos','Filaments','Beads','Crosshatch','Dust','Braid','Tube','Lace','Scales','Petals','Facets','Waveform'];
export const groups = {
  FORM: ['family','target','morph','turns','growth','aspect','rotation','inner','harmonic','symmetry','mirror'],
  MATTER: ['mode','weight','density','echoes','spread','fade','fragment','length','scatter','taper','twist','weave'],
  SPACE: ['size','depth','spacing','tilt','perspective','lens','swirl','ripple','orbit'],
  WEATHER: ['spin','counterspin','flow','wobble','teeth','noise','drift','pulse','tempo','gravity','evolve','morphSpeed'],
  LIGHT: ['transparent','ink','field','hue','prism','saturation','colorSpeed','trail','feedbackZoom','feedbackSpin','glow','opacity','blend'],
};
const range = (label, min, max, step, value) => ({label,min,max,step,value,type:'range'});
export const controls = {
 family:{label:'Family',type:'select',options:families,value:'archimedean'},
 target:{label:'Morph to',type:'select',options:families,value:'rose'},
 mode:{label:'Mode',type:'select',options:materials,names:materialNames,value:'line'},
 blend:{label:'Blend',type:'select',options:['source-over','screen','lighter','multiply'],names:['Normal','Screen','Add','Multiply'],value:'source-over'},
 mirror:{label:'Mirror',type:'checkbox',value:false},
 transparent:{label:'Transparent',type:'checkbox',value:false},
 evolve:{label:'Auto morph',type:'checkbox',value:false},
 ink:{label:'Ink',type:'color',value:'#e6dfc7'},field:{label:'Field',type:'color',value:'#101313'},
 turns:range('Turns',.25,40,.05,9),growth:range('Growth',.2,7,.02,1.4),aspect:range('Aspect',.1,3,.01,1),rotation:range('Rotation',-180,180,1,0),
 symmetry:range('Symmetry',1,12,1,1),weight:range('Weight',.25,18,.25,1.25),density:range('Density',100,8000,10,2200),echoes:range('Echoes',1,20,1,3),spread:range('Echo spread',0,1.2,.01,.12),fade:range('Fade',0,1,.01,.45),
 fragment:range('Fragments',0,1,.01,0),wobble:range('Wobble',0,2.5,.01,.18),teeth:range('Wobble teeth',1,31,1,5),noise:range('Noise',0,2,.01,0),drift:range('Drift',0,2,.01,.3),pulse:range('Pulse',0,2,.01,.15),tempo:range('Tempo',0,3,.01,1),gravity:range('Gravity',0,2,.01,0),hue:range('Shift',0,360,1,0),prism:range('Prism',0,1,.01,.25),trail:range('Trail',0,1,.01,.3),glow:range('Glow',0,1,.01,.2),
 morph:range('Morph',0,1,.001,0),inner:range('Inner radius',0,.85,.01,.05),harmonic:range('Harmonic',.5,16,.01,3),
 length:range('Mark length',.1,6,.05,1),scatter:range('Scatter',0,3,.01,.12),taper:range('Taper',-1,1,.01,.3),twist:range('Twist',0,24,.05,6),weave:range('Weave',0,2,.01,.55),
 size:range('Scale',.15,3,.01,1),depth:range('Depth layers',1,8,1,1),spacing:range('Depth spacing',.05,.65,.01,.25),tilt:range('Tilt',-80,80,1,0),perspective:range('Perspective',0,1,.01,.2),lens:range('Lens',-1,1,.01,0),swirl:range('Swirl',-3,3,.01,0),ripple:range('Ripple',0,1,.01,0),orbit:range('Orbit',0,1,.01,0),
 spin:range('Spin',-1,1,.001,.045),counterspin:range('Counterspin',-1,1,.001,.012),flow:range('Travel',-1,1,.01,0),morphSpeed:range('Morph period',10,180,1,60),saturation:range('Saturation',0,1,.01,.45),colorSpeed:range('Color drift',-1,1,.005,.025),opacity:range('Opacity',.03,1,.01,.8),
 feedbackZoom:range('Feedback zoom',-.5,.5,.005,0),feedbackSpin:range('Feedback spin',-.5,.5,.005,0),
};
export const defaults = Object.fromEntries(Object.entries(controls).map(([key,c])=>[key,c.value]));
export function sanitize(data) {
 const out={...defaults};
 for(const [key,c] of Object.entries(controls)) {
  if(!(key in data))continue;
  if(c.type==='range' && Number.isFinite(Number(data[key]))) {
   const clamped=Math.max(c.min,Math.min(c.max,Number(data[key])));
   out[key]=Number((c.min+Math.round((clamped-c.min)/c.step)*c.step).toFixed(6));
  }
  if(c.type==='checkbox')out[key]=data[key]===true;
  if(c.type==='select' && c.options.includes(data[key]))out[key]=data[key];
  if(c.type==='color' && /^#[0-9a-f]{6}$/i.test(data[key]))out[key]=data[key];
 }
 for(const key of ['symmetry','echoes','depth','density','teeth'])out[key]=Math.round(out[key]);
 return out;
}
