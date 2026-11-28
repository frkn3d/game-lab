// Two spatial scales produce coherent moving gusts. The same field is used
// by vegetation and airborne particles; all hot-path state is bounded.
export function windField(x,z,t){
  const s=Math.sin(x*.29+z*.14-t*1.05),f=Math.max(0,Math.min(1,(s+.75)/1.65));
  return .24+.55*f*f*(3-2*f)+.21*Math.sin(x*-.17+z*.76-t*2.15);
}
export function recovery(age){return Math.exp(-age*2.15)*Math.cos(age*6.2)}
export const WIND_GLSL=`
float arcanaWind(vec2 p,float t){
  float coarse=smoothstep(-.75,.90,sin(dot(p,vec2(.29,.14))-t*1.05));
  float fine=sin(dot(p,vec2(-.17,.76))-t*2.15);
  return .24+.55*coarse+.21*fine;
}
`;
