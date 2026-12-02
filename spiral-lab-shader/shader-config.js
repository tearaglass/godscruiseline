import {controls as baseControls, defaults as baseDefaults, groups as baseGroups, sanitize as sanitizeBase} from './config.js';

const range=(label,min,max,value)=>({label,min,max,step:.01,value,type:'range'});
export const surfaceControls={
 relief:range('Relief',0,3,1.2),
 roughness:range('Roughness',0,1,.7),
 surfaceGrowth:range('Growth',0,1,.6),
 dissolve:range('Dissolve',0,1,.18),
};
export const controls={...baseControls,...surfaceControls};
export const defaults={...baseDefaults,...Object.fromEntries(Object.entries(surfaceControls).map(([key,c])=>[key,c.value]))};
export const groups={...baseGroups,MATTER:[...Object.keys(surfaceControls),...baseGroups.MATTER]};

export function sanitize(data){
 const out=sanitizeBase(data);
 // Older prototype saves retain the sheen and erosion they already had.
 const previous={roughness:1-out.glow,dissolve:1-out.trail};
 for(const [key,c] of Object.entries(surfaceControls)){
  const value=key in data?Number(data[key]):previous[key]??c.value;
  out[key]=Number((Math.max(c.min,Math.min(c.max,Number.isFinite(value)?value:c.value))).toFixed(2));
 }
 return out;
}
