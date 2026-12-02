import {defaults,sanitize} from './config.js';
export const scenes = [
 {family:'archimedean',target:'rose',mode:'braid',turns:8.5,echoes:3,spread:.14,weight:1.5,twist:17,weave:1.3,spin:.055,counterspin:-.015,wobble:.12,depth:2,spacing:.3,ink:'#e8cbbc',hue:0,prism:.17,trail:.65,glow:.32},
 {family:'logarithmic',target:'fermat',mode:'line',turns:15,growth:2.5,echoes:5,spread:.15,depth:5,spacing:.28,flow:.16,spin:.07,counterspin:-.018,weight:1,ink:'#bdcfd7',prism:.22,trail:.88,glow:.45,feedbackZoom:.2,feedbackSpin:.06},
 {family:'torus',target:'rose',mode:'ribbon',turns:3.05,harmonic:5,echoes:2,symmetry:3,tilt:42,perspective:.65,length:1.5,weight:2.25,twist:7,weave:.8,spin:.04,wobble:.15,ink:'#debdb5',prism:.27,glow:.16,trail:.3},
 {family:'rose',target:'hypotrochoid',mode:'lace',turns:6,harmonic:4.25,echoes:2,weight:.75,symmetry:3,mirror:true,weave:.28,spin:-.035,ink:'#d7cda1',prism:.11,glow:.2,trail:.15},
 {family:'fermat',target:'superellipse',mode:'scales',turns:13,echoes:2,symmetry:2,weight:2.5,length:1.6,twist:12,weave:.6,spin:.035,counterspin:-.025,ink:'#c5c5a2',prism:.3,trail:.1},
 {family:'lissajous',target:'torus',mode:'filament',turns:5.5,growth:3.2,aspect:.82,symmetry:5,mirror:true,echoes:3,weight:1,spread:.42,fade:.48,fragment:.1,wobble:.42,teeth:9,noise:.04,drift:.34,pulse:.4,tempo:.72,gravity:.4,ink:'#c7d4ca',prism:.6,trail:.55,glow:.35,length:1.6},
 {family:'epitrochoid',target:'rose',mode:'tube',turns:3.7,harmonic:3.1,echoes:2,symmetry:2,weight:2.5,tilt:32,perspective:.8,spin:.045,ink:'#c4cbd6',prism:.45,trail:.12,glow:.15},
 {family:'phyllotaxis',target:'fermat',mode:'beads',echoes:1,weight:2,density:800,spin:.025,depth:2,spacing:.38,ink:'#d7ad8e',prism:.08,trail:.05,glow:.12,scatter:.1},
 {family:'hyperbolic',target:'torus',mode:'dust',turns:21,echoes:5,weight:1.5,density:2000,scatter:1.8,depth:3,spacing:.3,flow:.14,spin:.055,ink:'#d3c5d8',prism:.35,trail:.85,glow:.4},
 {family:'superellipse',target:'rose',mode:'waveform',turns:7,growth:5,echoes:2,symmetry:2,twist:8,length:1.5,weight:.75,spin:.025,counterspin:-.02,ink:'#d6d0b7',trail:.35,glow:.15},
 {family:'hypotrochoid',target:'epitrochoid',mode:'petals',turns:2.5,harmonic:5.3,echoes:2,symmetry:3,weight:1.75,length:1.8,weave:1.1,tilt:24,ink:'#d5adb7',prism:.3,spin:-.03,trail:.2},
 {family:'helix',target:'torus',mode:'facets',turns:12,echoes:4,spread:.65,weight:1.75,length:2,tilt:48,perspective:.85,orbit:.15,ink:'#c3cbbd',prism:.5,spin:.045,trail:.45},
].map(s=>sanitize({...defaults,...s}));
