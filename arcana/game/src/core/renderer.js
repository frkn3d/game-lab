import {
  WebGLRenderer, Scene, OrthographicCamera, DirectionalLight, HemisphereLight, Fog,
  Color, SRGBColorSpace, ACESFilmicToneMapping, PCFSoftShadowMap
} from '../../../vendor/three/three.module.min.js';
import {settings,damp} from '../logic/movement.js';

export function createRenderer(canvas){
  const renderer=new WebGLRenderer({canvas,alpha:false,antialias:!matchMedia('(pointer:coarse)').matches,powerPreference:'high-performance'});
  renderer.outputColorSpace=SRGBColorSpace;
  renderer.toneMapping=ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const scene=new Scene();
  scene.background=new Color('#a9b9a2');scene.fog=new Fog('#a9b9a2',26,64);
  const camera=new OrthographicCamera(-10,10,6.3,-6.3,.1,100);
  const hemi=new HemisphereLight('#e7edfa','#827653',2.25);scene.add(hemi);
  const sun=new DirectionalLight('#fff0cb',2.65);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.5,far:48});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.045;sun.shadow.bias=-.00025;sun.shadow.intensity=.83;
  scene.add(sun,sun.target);
  let quality=matchMedia('(pointer:coarse)').matches?1:2,ratio=1,frame=0;
  let x=0,y=0,z=0,first=true;
  function resize(){
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    ratio=Math.min(window.devicePixelRatio||1,[1,1.25,1.65][quality]);
    renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);
    const half=height>width?6.85:6.15,aspect=width/height;
    camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  function setQuality(value){
    quality=value;const size=[512,1024,1536][value];
    if(sun.shadow.mapSize.x!==size){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size)}
    resize();
  }
  function follow(px,py,pz,dt){
    if(first){x=px;y=py;z=pz;first=false}
    else{x=damp(x,px,5.8,dt);y=damp(y,py,5,dt);z=damp(z,pz,5.8,dt)}
    camera.position.set(x+settings.camX*19,y+16.5,z+settings.camZ*19);
    camera.lookAt(x,y+.4,z);
    camera.updateMatrixWorld();
    if(frame%([3,2,1][quality])===0){
      const sx=Math.round(px*2)/2,sz=Math.round(pz*2)/2;
      sun.position.set(sx-11,py+18,sz+8);sun.target.position.set(sx,py,sz);
      sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;
    }
    frame++;
  }
  function dispose(){
    observer.disconnect();
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(o=>{
      if(o.geometry)geometries.add(o.geometry);
      if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}
      if(o.isInstancedMesh)o.dispose();
    });
    for(const m of materials)for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
    for(const g of geometries)g.dispose();for(const t of textures)t.dispose();for(const m of materials)m.dispose();
    sun.shadow.dispose();renderer.dispose();
  }
  setQuality(quality);
  return {renderer,scene,camera,resize,setQuality,follow,dispose,get ratio(){return ratio},get quality(){return quality}};
}
