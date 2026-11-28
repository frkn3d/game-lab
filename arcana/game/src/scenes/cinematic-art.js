import {BufferGeometry,Float32BufferAttribute,DataTexture,RGBAFormat,UnsignedByteType,SRGBColorSpace,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SphereGeometry,Color} from '../../../vendor/three/three.module.min.js';
import {seeded,clamp} from '../logic/movement.js';

const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const rgb=new Color();
function texture(size,paint){
  const data=new Uint8Array(size*size*4);
  paint(data,size);
  const t=new DataTexture(data,size,size,RGBAFormat,UnsignedByteType);
  t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;
  t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}
function noiseGrid(size,seed){
  const r=seeded(seed),a=new Float32Array(size*size);for(let i=0;i<a.length;i++)a[i]=r();
  return (x,y)=>{
    const xx=x*size,yy=y*size,ix=Math.floor(xx),iy=Math.floor(yy),fx=smooth(xx-ix),fy=smooth(yy-iy);
    const get=(u,v)=>a[((v%size+size)%size)*size+((u%size+size)%size)];
    return mix(mix(get(ix,iy),get(ix+1,iy),fx),mix(get(ix,iy+1),get(ix+1,iy+1),fx),fy);
  };
}
// Stamp elliptical forms with a highlight and soft edge into a seamless texture.
function stamp(data,n,cx,cy,rx,ry,angle,shade,alpha){
  const sn=Math.sin(angle),cs=Math.cos(angle),reach=Math.ceil(Math.max(rx,ry));
  for(let y=-reach;y<=reach;y++)for(let x=-reach;x<=reach;x++){
    const u=(x*cs+y*sn)/rx,v=(-x*sn+y*cs)/ry,d=u*u+v*v;
    if(d>1)continue;
    const k=((((cy+y)%n+n)%n)*n+((cx+x)%n+n)%n)*4;
    const a=alpha*(1-smooth(clamp((d-.48)/.52,0,1)));
    const tone=shade+(v<-.2?9:0)-Math.max(0,v)*17;
    data[k]=mix(data[k],tone,a);data[k+1]=mix(data[k+1],tone,a);data[k+2]=mix(data[k+2],tone,a);
  }
}
export function createDetailedSoil(){
  const r=seeded(8401),broad=noiseGrid(8,343),detail=noiseGrid(48,734),fine=noiseGrid(128,997);
  const t=texture(512,(data,n)=>{
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/n,v=y/n,k=(y*n+x)*4;
      const g=clamp(170+46*broad(u,v)+27*detail(u,v)+21*fine(u,v)+(r()-.5)*16,105,252);
      data[k]=g;data[k+1]=g;data[k+2]=g;data[k+3]=255;
    }
    // Soil grains, tiny flat pebbles and dry straw marks are baked, not geometry.
    for(let i=0;i<1450;i++){
      const x=Math.floor(r()*n),y=Math.floor(r()*n),rad=.7+r()*3.3;
      stamp(data,n,x,y,rad+1,rad*.60+.6,r()*6.28,95+r()*78,.35);
      stamp(data,n,x,y-1,rad,rad*.46+.5,r()*6.28,174+r()*74,.55);
    }
    for(let i=0;i<430;i++)stamp(data,n,Math.floor(r()*n),Math.floor(r()*n),2+r()*8,.6+r()*.9,r()*6.28,142+r()*78,.55);
  });
  t.repeat.set(36,36);return t;
}
export function createBarkTexture(){
  const r=seeded(643),wide=noiseGrid(16,71),small=noiseGrid(64,975);
  return texture(256,(data,n)=>{
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/n,v=y/n,warp=(wide(u,v)*.035+small(u*.8,v*.5)*.012);
      const ridge=Math.pow(.5+.5*Math.cos((u+warp)*Math.PI*2*32),.48);
      const crack=Math.pow(.5+.5*Math.sin((u+warp)*Math.PI*2*57),14);
      const g=clamp(108+87*ridge-36*crack+40*small(u,v)+(r()-.5)*13,45,245),k=(y*n+x)*4;
      data[k]=g;data[k+1]=g*.97;data[k+2]=g*.91;data[k+3]=255;
    }
  });
}
export function createCrownTexture(){
  const r=seeded(801),big=noiseGrid(8,933),little=noiseGrid(32,719);
  return texture(256,(data,n)=>{
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const k=(y*n+x)*4,u=x/n,v=y/n,g=clamp(115+72*big(u,v)+31*little(u,v)+r()*17,85,244);
      data[k]=g;data[k+1]=g;data[k+2]=g;data[k+3]=255;
    }
    for(let i=0;i<1000;i++){
      const x=Math.floor(r()*n),y=Math.floor(r()*n),length=2+r()*5,width=length*(.32+r()*.24),a=r()*Math.PI;
      stamp(data,n,x,y,length+1,width+1,a,72+r()*70,.52);
      stamp(data,n,x,y-1,length,width,a,162+r()*89,.74);
    }
  });
}
export function organicCrownGeometry(){
  // Indexed sphere normals stay smooth; roughness comes from surface color, not facets.
  const g=new SphereGeometry(1,12,7),p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const a=Math.sin(x*7.1+z*4.4+y*2)*Math.cos(z*6.1-y*3.2);
    const b=Math.sin(x*3.2-z*5.4+y*4.3);
    const k=1+.13*a+.12*b;
    p.setXYZ(i,x*k,y*k,z*k);
    const shade=.63+.34*Math.pow(clamp(y*.5+.5,0,1),.65)+.055*a;
    colors.push(shade,shade,shade);
  }
  g.setAttribute('color',new Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
export function silverField(x,z){
  // Wide, coherent drifts; the first scene opens onto a silver-grass hillside.
  return clamp(.55+.30*Math.sin(x*.22-z*.13+.7)+.23*Math.cos(z*.29+x*.10),0,1);
}
export function bladeTuft(seed=920,silver=false){
  const r=seeded(seed),positions=[],colors=[],flex=[],indices=[];
  const base=new Color(silver?'#3f5838':'#354e30'),middle=new Color(silver?'#8c9e5e':'#6e9050'),tip=new Color(silver?'#d5d4a0':'#b7c97f');
  const plumeDark=new Color('#b6ae83'),plumeLight=new Color('#f6edca');
  for(let b=0;b<5;b++){
    const a=b*2.399+(r()-.5)*.5,dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx;
    const rootX=dx*(.025+r()*.11),rootZ=dz*(.025+r()*.11);
    const plume=silver&&b>=3,h=plume?.99+r()*.21:.49+r()*.42,curve=plume?.16+r()*.15:.20+r()*.23;
    const width=plume?.016+r()*.014:.025+r()*.025,start=positions.length/3;
    for(let j=0;j<=3;j++){
      const f=j/3,w=plume?(j===2?.047:j===3?.001:width*.35):width*Math.pow(1-f,.65)+.0007;
      const cx=rootX+dx*curve*f*f,cz=rootZ+dz*curve*f*f;
      rgb.copy(base).lerp(middle,Math.min(1,f*1.8)).lerp(tip,Math.max(0,(f-.5)*2));
      if(plume&&j>=2)rgb.copy(plumeDark).lerp(plumeLight,j===3?1:.6);
      for(let s=-1;s<=1;s+=2){
        positions.push(cx+sx*w*s,h*f,cz+sz*w*s);
        const k=s<0?.91:1;colors.push(rgb.r*k,rgb.g*k,rgb.b*k);flex.push(f);
      }
      if(j<3){const i=start+j*2;indices.push(i,i+2,i+1,i+1,i+2,i+3)}
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setAttribute('bladeFlex',new Float32BufferAttribute(flex,1));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
