export const TAU = Math.PI * 2;
export function hash(n,seed=1) { const v=Math.sin(n*127.1+seed*.031)*43758.5453;return v-Math.floor(v); }
const mix=(a,b,t)=>a+(b-a)*t;

function base(family,p,s) {
 const a=p*s.turns*TAU, g=s.growth, k=s.harmonic;
 let r=p,x,y,z=0;
 switch(family) {
  case 'logarithmic': r=Math.expm1(p*g)/Math.expm1(g);break;
  case 'fermat':r=Math.pow(p,1/(g+1));break;
  case 'hyperbolic':r=p/(g+1-g*p);break;
  case 'lissajous':return {x:Math.sin(a)*(.3+.7*p),y:Math.sin(a*g+Math.PI/2)*(.3+.7*p),z:Math.cos(a*k)*.2};
  case 'helix':return {x:Math.cos(a)*(.2+.6*p),y:(p-.5)*1.8,z:Math.sin(a)*.6};
  case 'rose':r=(.2+.8*p)*(.5+.5*Math.cos(a*k));break;
  case 'epitrochoid':return {x:(Math.cos(a)+.55*Math.cos(a*k))/1.55*p,y:(Math.sin(a)-.55*Math.sin(a*k))/1.55*p,z:.2*Math.sin(a*g)};
  case 'hypotrochoid':return {x:(Math.cos(a)+.65*Math.cos(a*k))/1.65,y:(Math.sin(a)-.65*Math.sin(a*k))/1.65,z:(p-.5)*.4};
  case 'torus':r=(.62+.3*Math.cos(a*k));z=.3*Math.sin(a*k);break;
  case 'superellipse': {
   const exp=2/(g+.4);
   return {x:Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),exp)*p,y:Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),exp)*p,z:0};
  }
  case 'phyllotaxis': {
   const angle=p*650*Math.PI*(3-Math.sqrt(5));return {x:Math.cos(angle)*Math.sqrt(p),y:Math.sin(angle)*Math.sqrt(p),z:0};
  }
  default:r=Math.pow(p,1.4/g);
 }
 r=s.inner+(1-s.inner)*r;x=Math.cos(a)*r;y=Math.sin(a)*r;
 return {x,y,z};
}

export function makePoints(s,time,seed,count,echo=0) {
 const points=[];
 const morph=s.evolve ? .5-.5*Math.cos(time*TAU/s.morphSpeed) : s.morph;
 const tilt=s.tilt*Math.PI/180, ct=Math.cos(tilt),st=Math.sin(tilt);
 for(let i=0;i<count;i++) {
  const p=i/(count-1),a=p*s.turns*TAU;
  const from=base(s.family,p,s),to=base(s.target,p,s);
  let x=mix(from.x,to.x,morph),y=mix(from.y,to.y,morph),z=mix(from.z,to.z,morph);
  const wave=Math.sin(a*s.teeth+time*s.drift+echo*.42)*s.wobble*.065;
  const noise=(hash(i,seed)-.5)*s.noise*.065;
  let r=Math.hypot(x,y)+wave+noise;
  r*=1+Math.sin(time*.45+a*.14)*s.pulse*.065;
  const angle=Math.atan2(y,x)+s.swirl*r*r+time*s.spin+Math.sin(a*s.harmonic-time*s.drift)*s.ripple*.25;
  r=Math.max(-2,Math.min(2,r*(1+s.lens*(1-r)*.8)));
  x=Math.cos(angle)*r;y=Math.sin(angle)*r;
  z+=Math.sin(a*.4+time*.15)*s.perspective*.2;
  const ty=y*ct-z*st,tz=y*st+z*ct;
  const perspective=1/(1+tz*s.perspective*.5);
  points.push({x:x*perspective,y:ty*perspective*s.aspect,p,z:tz,grain:hash(i+echo*103,seed)});
 }
 // Tangents come from the actual distorted curve so every material follows it.
 for(let i=0;i<count;i++) {
  const prev=points[Math.max(0,i-1)],next=points[Math.min(count-1,i+1)];
  const a=Math.atan2(next.y-prev.y,next.x-prev.x);
  points[i].a=a;points[i].nx=-Math.sin(a);points[i].ny=Math.cos(a);
 }
 return points;
}
