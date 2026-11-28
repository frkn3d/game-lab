export {};
declare global { interface Window { __test: {
  stats(): { fps:number; drawCalls:number; triangles:number; geometries:number; textures:number; grass:number; quality:number; position:{x:number;z:number}; yaw:number; blend:number };
  pause():void; resume():void; reset():void;
} } }
