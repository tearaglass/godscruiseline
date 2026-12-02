export const vertex = `
attribute vec2 position;
varying vec2 uv;
void main(){ uv=position*.5+.5; gl_Position=vec4(position,0.,1.); }
`;
export const feedback = `
precision highp float;
varying vec2 uv;
uniform sampler2D source, history;
uniform vec2 pixel, center;
uniform float dt, time, zoom, spin, trail, dissolve, growth, radius;
float noise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec2 p=(uv-center)/pixel;
 float a=-spin*dt*.3;
 p=mat2(cos(a),-sin(a),sin(a),cos(a))*p*exp(-zoom*dt*.4);
 vec2 q=center+p*pixel;
 // A slow, spatial flow deforms the deposited surface rather than the lighting.
 q+=vec2(sin(q.y*17.+time*.23),cos(q.x*19.-time*.19))*pixel*dt*growth*8.;
 float old=texture2D(history,q).r;
 float neighbors=(texture2D(history,q+vec2(pixel.x,0.)).r+texture2D(history,q-vec2(pixel.x,0.)).r+texture2D(history,q+vec2(0.,pixel.y)).r+texture2D(history,q-vec2(0.,pixel.y)).r)*.25;
 old=mix(old,neighbors,min(.45,dt*2.));
 old=max(0.,old-dt*dissolve*.475*(1.+.5*sin(q.x*43.+q.y*27.+time*.3)));
 old*=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
 float fresh=0.,total=0.;
 for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){
  float weight=exp(-float(x*x+y*y)*.65);
  fresh+=texture2D(source,uv+vec2(float(x),float(y))*pixel*radius).a*weight;
  total+=weight;
 }
 fresh/=total;
 float deposited=mix(old,max(old,fresh),min(1.,dt*growth*25.));
 float h=mix(fresh,deposited,smoothstep(0.,.25,trail));
 // Stochastic rounding avoids permanently stuck low values in 8-bit buffers.
 h=floor(clamp(h,0.,1.)*255.+noise(gl_FragCoord.xy+fract(time)*937.))/255.;
 gl_FragColor=vec4(h,h,h,1.);
}`;
export const surface = `
precision highp float;
varying vec2 uv;
uniform sampler2D heightMap;
uniform vec2 pixel, light;
uniform vec3 ink, field;
uniform float relief, roughness, transparent, hue, prism, saturation, opacity, glow;
float height(vec2 p){return texture2D(heightMap,p).r;}
void main(){
 float h=height(uv);
 vec2 d=pixel*2.;
 vec2 slope=vec2(height(uv+vec2(d.x,0.))-height(uv-vec2(d.x,0.)),height(uv+vec2(0.,d.y))-height(uv-vec2(0.,d.y)));
 vec3 n=normalize(vec3(-slope*relief*12.,1.));
 vec3 l=normalize(vec3(light,1.2));
 float diffuse=max(0.,dot(n,l));
 float spec=pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),mix(110.,9.,roughness));
 float occlusion=0.;
 for(int i=1;i<=5;i++){
  float dist=float(i)*4.;
  occlusion+=max(0.,height(uv+l.xy*pixel*dist)-h-.025*float(i))*.2;
 }
 vec3 base=ink;
 // Rotate color around the gray axis, preserving the existing Shift control.
 vec3 axis=normalize(vec3(1.));
 float angle=hue+h*prism;
 base=base*cos(angle)+cross(axis,base)*sin(angle)+axis*dot(axis,base)*(1.-cos(angle));
 base=mix(vec3(dot(base,vec3(.2126,.7152,.0722))),base,saturation);
 vec3 color=base*(.24+diffuse*.78)*(1.-occlusion*.85);
 color+=vec3(1.,.96,.86)*spec*(.5-.32*roughness)*(.7+glow);
 float edge=smoothstep(.012,.11,h)*opacity;
 float shadow=height(uv+l.xy*pixel*9.);
 vec3 background=field*(1.-shadow*.35);
 gl_FragColor=transparent>.5?vec4(color,edge):vec4(mix(background,color,edge),1.);
}`;
