import {
  DataTexture, RGBAFormat, UnsignedByteType, SRGBColorSpace, LinearFilter,
  LinearMipmapLinearFilter, RepeatWrapping, BufferGeometry, Float32BufferAttribute
} from '../../../vendor/three/three.module.min.js';
import {seeded,clamp} from '../logic/movement.js';

// One small, original painted atlas. No network fetches or third-party artwork.
const TILE=192, STRIDE=256, W=1024,H=512,PAD=(STRIDE-TILE)/2;
const lerp=(a,b,t)=>a+(b-a)*t;
function blend(a,b,t){return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]}
function raster(data,tile){
  const ox=(tile%4)*STRIDE+PAD,oy=Math.floor(tile/4)*STRIDE+PAD;
  function tri(a,b,c,ca,cb,cc){
    const ax=a[0]*TILE,ay=a[1]*TILE,bx=b[0]*TILE,by=b[1]*TILE,cx=c[0]*TILE,cy=c[1]*TILE;
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(det)<1e-8)return;
    const left=Math.max(0,Math.floor(Math.min(ax,bx,cx))),right=Math.min(TILE-1,Math.ceil(Math.max(ax,bx,cx)));
    const bottom=Math.max(0,Math.floor(Math.min(ay,by,cy))),top=Math.min(TILE-1,Math.ceil(Math.max(ay,by,cy)));
    for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++){
      const px=x+.5,py=y+.5;
      const u=((by-cy)*(px-cx)+(cx-bx)*(py-cy))/det;
      const v=((cy-ay)*(px-cx)+(ax-cx)*(py-cy))/det,w=1-u-v;
      if(u<-.00001||v<-.00001||w<-.00001)continue;
      const k=((oy+y)*W+ox+x)*4;
      data[k]=clamp(Math.round(ca[0]*u+cb[0]*v+cc[0]*w),0,255);
      data[k+1]=clamp(Math.round(ca[1]*u+cb[1]*v+cc[1]*w),0,255);
      data[k+2]=clamp(Math.round(ca[2]*u+cb[2]*v+cc[2]*w),0,255);data[k+3]=255;
    }
  }
  function stroke(b,c,t,width,palette,roundness=.68){
    const segments=16;
    let oldL=null,oldM=null,oldR=null,oldC=null,oldD=null,oldE=null;
    for(let i=0;i<=segments;i++){
      const f=i/segments,g=1-f;
      const x=g*g*b[0]+2*g*f*c[0]+f*f*t[0],y=g*g*b[1]+2*g*f*c[1]+f*f*t[1];
      const dx=2*g*(c[0]-b[0])+2*f*(t[0]-c[0]),dy=2*g*(c[1]-b[1])+2*f*(t[1]-c[1]),len=Math.max(.0001,Math.hypot(dx,dy));
      const w=width*Math.pow(Math.max(0,Math.sin(Math.PI*f)),roundness)+.0005;
      const l=[x-dy/len*w,y+dx/len*w],m=[x,y],r=[x+dy/len*w,y-dx/len*w];
      const center=f<.50?blend(palette[0],palette[1],f*2):blend(palette[1],palette[2],(f-.5)*2);
      const lit=blend(center,[222,229,161],.13),shade=blend(center,[24,49,37],.19);
      if(oldL){tri(oldL,l,oldM,oldD,shade,oldC);tri(oldM,l,m,oldC,shade,center);tri(oldM,m,oldR,oldC,center,oldE);tri(oldR,m,r,oldE,center,lit)}
      oldL=l;oldM=m;oldR=r;oldC=center;oldD=shade;oldE=lit;
    }
  }
  function oval(x,y,rx,ry,angle,center,edge){
    const k=14,cc=[x,y],cs=Math.cos(angle),sn=Math.sin(angle);
    let last=null,first=null;
    for(let i=0;i<=k;i++){
      const a=i/k*Math.PI*2,dx=Math.cos(a)*rx,dy=Math.sin(a)*ry,p=[x+dx*cs-dy*sn,y+dx*sn+dy*cs];
      if(last)tri(cc,last,p,center,edge,edge);
      last=p;if(i===0)first=p;
    }
  }
  return {stroke,oval};
}
function grasses(p,seed,variant){
  const r=seeded(seed),pal=[
    [[34,69,43],[78,127,60],[161,186,102]],
    [[39,77,49],[97,144,73],[189,203,121]],
    [[42,79,45],[103,148,66],[191,205,124]],
    [[35,73,55],[70,128,77],[143,181,112]],
    [[56,83,43],[128,160,75],[212,211,139]]
  ];
  const blades=[];
  for(let i=0;i<27;i++){
    const a=r()*2-1,b=.5+a*.18,h=.32+r()*.62,w=.014+r()*.019;
    const tip=clamp(b+a*(.18+r()*.22)+(r()-.5)*.15,.04,.96);
    blades.push({b,h,w,tip,a,pal:pal[Math.floor(r()*pal.length)]});
  }
  blades.sort((a,b)=>b.h-a.h);
  for(const v of blades){
    const start=[v.b,.012+r()*.034],end=[v.tip,v.h],mid=[v.b+(v.tip-v.b)*.09,v.h*.62];
    p.stroke(start,mid,end,v.w*(variant===1?1.12:1),v.pal,.68);
  }
}
function seedGrass(p,seed){
  grasses(p,seed,1);
  const r=seeded(seed+441),stem=[[42,78,44],[111,149,65],[192,202,118]];
  for(let i=0;i<7;i++){
    const b=.38+r()*.24,h=.68+r()*.27,tx=clamp(b+(r()-.5)*.34,.10,.90);
    p.stroke([b,.03],[b+(tx-b)*.22,h*.70],[tx,h],.0055,stem,.45);
    const a=Math.atan2(1,tx-b);
    for(let k=0;k<7;k++){
      const f=k/7,y=h-.095*f,x=tx-(tx-b)*.12*f,w=.013*(1-f*.36);
      p.oval(x-w*.8,y,w,.023,a-.45,[224,217,150],[147,153,81]);
      p.oval(x+w*.8,y-.009,w,.023,a+.45,[210,207,128],[133,139,72]);
    }
  }
}
function fern(p,seed){
  const r=seeded(seed),stem=[[48,82,45],[110,147,61],[173,190,96]];
  for(let i=0;i<7;i++){
    const a=-1.25+i/6*2.5,h=.58+r()*.26,dx=Math.sin(a)*h*.49,dy=Math.cos(a)*h;
    const b=[.5,.045],end=[.5+dx,.08+dy],ctrl=[.5+dx*.34,.08+dy*.74];
    p.stroke(b,ctrl,end,.009,stem,.55);
    for(let j=1;j<=8;j++){
      const f=j/9,g=1-f,x=g*g*b[0]+2*g*f*ctrl[0]+f*f*end[0],y=g*g*b[1]+2*g*f*ctrl[1]+f*f*end[1];
      const leaf=.075*Math.sin(Math.PI*f)*(.85+r()*.3);
      for(const sign of [-1,1]){
        const tx=x+Math.cos(a)*leaf*sign+Math.sin(a)*leaf*.5,ty=y-Math.sin(a)*leaf*sign+Math.cos(a)*leaf*.6;
        p.stroke([x,y],[(x+tx)*.5,(y+ty)*.5+.017],[tx,ty],leaf*.28,[[43,85,46],[80,135,62],[154,182,100]],.64);
      }
    }
  }
}
function foliage(p,seed,autumn=false){
  const r=seeded(seed);
  const colors=autumn?[
    [[58,84,38],[112,143,61],[193,191,105]],[[68,96,45],[140,160,69],[210,202,122]]
  ]:[
    [[30,66,46],[68,115,64],[142,172,92]],[[42,84,51],[86,135,72],[169,190,112]],[[34,75,55],[73,127,79],[137,177,116]]
  ];
  const leaves=[];
  for(let i=0;i<64;i++){
    const a=r()*Math.PI*2,dist=Math.sqrt(r()),x=.5+Math.cos(a)*dist*.34,y=.5+Math.sin(a)*dist*.31;
    const theta=a+(r()-.5)*2.3,length=.10+r()*.09,dx=Math.cos(theta)*length,dy=Math.sin(theta)*length;
    leaves.push({x,y,dx,dy,w:.023+r()*.017,pal:colors[Math.floor(r()*colors.length)]});
  }
  leaves.sort((a,b)=>a.y-b.y);
  for(const l of leaves)p.stroke([l.x-l.dx*.38,l.y-l.dy*.38],[l.x+l.dx*.25-l.dy*.10,l.y+l.dy*.25+l.dx*.10],[l.x+l.dx*.65,l.y+l.dy*.65],l.w,l.pal,.62);
}
function flowers(p,seed,lavender){
  const r=seeded(seed),stem=[[36,70,41],[82,125,58],[137,160,86]];
  for(let i=0;i<6;i++){
    const x=.32+r()*.36,h=.36+r()*.51,tx=clamp(x+(r()-.5)*.23,.08,.92);
    p.stroke([.48+(r()-.5)*.12,.03],[x,h*.53],[tx,h],.008,stem,.50);
    p.stroke([x,h*.34],[x-.08,h*.36],[x-.12,h*.49],.018,stem,.66);
    p.stroke([x,h*.49],[x+.06,h*.53],[x+.10,h*.61],.018,stem,.66);
    if(lavender){
      for(let j=0;j<5;j++){const y=h-j*.041,w=.035*(1+j*.10);p.oval(tx-.018,y,w*.65,.024,-.8,[198,177,215],[102,79,139]);p.oval(tx+.019,y,w*.65,.024,.8,[211,187,224],[132,98,157])}
    }else{
      const c=i%2===0?[247,229,162]:[238,231,204];
      for(let j=0;j<7;j++){const a=j/7*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a);p.oval(tx+dx*.031,h+dy*.031,.032,.016,a,c,[172,151,101])}
      p.oval(tx,h,.020,.020,0,[232,189,84],[155,115,50]);
    }
  }
}
export function createArtAtlas(){
  const data=new Uint8Array(W*H*4);
  // Keep transparent texels green to avoid dark fringes at lower mip levels.
  for(let i=0;i<data.length;i+=4){data[i]=79;data[i+1]=123;data[i+2]=64}
  grasses(raster(data,0),437,0);grasses(raster(data,1),1703,1);
  fern(raster(data,2),804);foliage(raster(data,3),1832,false);
  flowers(raster(data,4),919,true);flowers(raster(data,5),116,false);
  foliage(raster(data,6),2115,true);seedGrass(raster(data,7),8172);
  const t=new DataTexture(data,W,H,RGBAFormat,UnsignedByteType);
  t.colorSpace=SRGBColorSpace;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function createSoilTexture(){
  const n=256,data=new Uint8Array(n*n*4),r=seeded(5061);
  const grid=Array.from({length:32*32},()=>r());
  function sample(x,y,scale){
    const xx=x/n*scale,yy=y/n*scale,ix=Math.floor(xx),iy=Math.floor(yy),fx=xx-ix,fy=yy-iy;
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),get=(a,b)=>grid[(b%scale)*32+(a%scale)];
    return lerp(lerp(get(ix,iy),get(ix+1,iy),sx),lerp(get(ix,iy+1),get(ix+1,iy+1),sx),sy);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(y*n+x)*4,grain=r(),broad=sample(x,y,8),detail=sample(x,y,32);
    const v=Math.round(clamp(211+broad*27+detail*15+(grain-.5)*12-(grain<.022?15:0),175,255));
    data[k]=v;data[k+1]=Math.min(255,v+2);data[k+2]=Math.max(0,v-4);data[k+3]=255;
  }
  const t=new DataTexture(data,n,n,RGBAFormat,UnsignedByteType);
  t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(28,28);
  t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function atlasUV(tile,u,v){
  const ox=(tile%4)*STRIDE+PAD,oy=Math.floor(tile/4)*STRIDE+PAD;
  return [(ox+u*TILE)/W,(oy+v*TILE)/H];
}
// Two staggered cards, three height segments each: 12 triangles per tuft.
// Atlas contains the much richer blade silhouette, not a transparent full quad.
export function cardGeometry(tiles,width=.7,height=.72,angles=[-.5,.5],segments=3){
  const p=[],uv=[],flex=[],indices=[];
  for(let card=0;card<angles.length;card++){
    const angle=angles[card],cs=Math.cos(angle),sn=Math.sin(angle),start=p.length/3,tile=tiles[card%tiles.length];
    for(let i=0;i<=segments;i++){
      const f=i/segments,bend=.14*f*f;
      for(let side=-1;side<=1;side+=2){
        const x=side*width*.5,z=bend;
        p.push(x*cs+z*sn,height*f,-x*sn+z*cs);
        const a=atlasUV(tile,(side+1)*.5,f);uv.push(a[0],a[1]);flex.push(f);
      }
      if(i<segments){const k=start+i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3)}
    }
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setAttribute('bladeFlex',new Float32BufferAttribute(flex,1));g.setIndex(indices);g.computeVertexNormals();return g;
}
// A horizontally oriented, tightly masked leaf spray for the tree canopy.
export function canopyGeometry(tile){
  const g=cardGeometry([tile],2.0,2.0,[0],1);
  g.translate(0,-1,0);g.rotateX(-Math.PI*.5);return g;
}
