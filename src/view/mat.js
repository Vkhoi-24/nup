// Vật liệu dùng chung: đọc loại chất liệu từ kênh alpha của màu đỉnh, thêm vân gỗ, sợi vải, ánh kim, phát sáng, lá đung đưa.
import * as THREE from 'three'
export const U = { uT: { value: 0 }, uGlow: { value: 1 }, uH: { value: 3.2 }, uY: { value: 99 }, uH2: { value: 3.2 } } // uY: cao độ sàn lầu, uH2: chiều cao phòng trên lầu
const NOISE = `
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}`
export function vcMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0 })
  m.defines = { ...m.defines, FINE: 1 }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vLP=position;
      #if defined(USE_BATCHING)
      if(color.a>.75&&color.a<.875&&position.y>.1){float w=sin(uT*1.5+position.y*2.2+position.x*1.3+batchingMatrix[3].x*2.)*.016*min(position.y,3.4);transformed.x+=w;transformed.z+=w*.6;}
      #endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;uniform float uGlow,uH,uY,uH2;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int mc=int(vColor.a*8.);
      #ifdef WALL
      float ub=step(uY-.02,vLP.y),yy=vLP.y-ub*uY;diffuseColor.rgb*=mix(.66,1.,smoothstep(0.,.6,yy))*mix(.76,1.,smoothstep(0.,.7,mix(uH,uH2,ub)-yy));
      #ifdef FINE
      diffuseColor.rgb*=.965+.07*vn(vLP*2.3)*vn(vLP*9.);
      #endif
      #endif
      #ifdef FINE
      float fd=1.-smoothstep(3.,11.,length(vViewPosition));
      if(fd>0.){
      if(mc==1)diffuseColor.rgb*=1.-fd*(.2*vn(vLP*vec3(4.,34.,34.))+.08*vn(vLP*vec3(9.,90.,90.))-.12);
      else if(mc==2)diffuseColor.rgb*=1.-fd*.16*(vn(vLP*95.)-.4);
      else if(mc==7)diffuseColor.rgb*=1.-fd*.1*(vn(vLP*42.)-.4);
      else if(mc==6)diffuseColor.rgb*=1.-fd*.22*(vn(vLP*17.)-.55);}
      #endif`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mc==1?.6:mc==2?.96:mc==3?.34:mc==4?.2:mc==6?.68:mc==7?.92:roughness;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mc==3?.78:0.;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(mc==5)totalEmissiveRadiance+=diffuseColor.rgb*uGlow;')
      .replace('#include <opaque_fragment>', `float nv=1.-saturate(dot(normalize(vViewPosition),normal));
      if(mc==2)outgoingLight+=diffuseColor.rgb*nv*nv*nv*.3;else if(mc==6)outgoingLight+=diffuseColor.rgb*.1;
      #include <opaque_fragment>`)
  }
  if (o.wall) m.defines.WALL = 1
  m.customProgramCacheKey = () => 'vc' + (o.wall ? 'w' : '')
  return m
}
export const setFine = (m, on) => { if (!!m.defines.FINE === on) return; if (on) m.defines.FINE = 1; else delete m.defines.FINE; m.needsUpdate = true }
