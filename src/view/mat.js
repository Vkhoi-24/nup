// Vật liệu dùng chung: đọc loại chất liệu từ kênh alpha của màu đỉnh, thêm vân gỗ, sợi vải, ánh kim, phát sáng, lá đung đưa.
import * as THREE from 'three'
import './grade.js'
export const U = { uT: { value: 0 }, uGlow: { value: 1 }, uH: { value: 3.2 }, uY: { value: 99 }, uH2: { value: 3.2 } } // uY: cao độ sàn lầu, uH2: chiều cao phòng trên lầu
// vân bề mặt đọc từ một ảnh nhiễu nhỏ lặp lại: một lần tra ảnh thay cho hàng chục phép tính mỗi điểm ảnh, ở xa cũng đỡ lấp lánh
const noise = (() => { const n = 128, a = new Uint8Array(n * n); let s = 7; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s & 255 } const t = new THREE.DataTexture(a, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t })()
U.uN = { value: noise }
const NOISE = 'uniform sampler2D uN;float vn(vec3 p){return texture2D(uN,(p.xy+p.z*vec2(.73,.41))*.0078125).r;}'
export function vcMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0 })
  m.defines = { ...m.defines, FINE: 1 }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP,vTn;uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vLP=position;
      // sắc độ như cọ vẽ: mặt trên ấm và sáng, mặt dưới và chân vật ngả xanh, lá cây chuyển tông mạnh hơn. Tính ở đỉnh nên không tốn điểm ảnh
      {float ny=normal.y*.5+.5,gy=smoothstep(-.1,1.5,position.y),wv=sin(position.x*3.1+position.y*2.3)*sin(position.z*2.7+position.y*1.7);
      #ifdef WALL
      vTn=vec3(1.)+vec3(.02,.01,-.01)*wv;
      #else
      if(color.a>.75&&color.a<.875)vTn=mix(vec3(.52,.74,.78),vec3(1.16,1.1,.84),clamp(ny*.85+wv*.22+.05,0.,1.));
      else vTn=mix(vec3(.8,.87,.89),vec3(1.06,1.035,.985),clamp(gy*.55+ny*.45+wv*.12,0.,1.));
      #endif
      }
      #if defined(USE_BATCHING)
      float bx=batchingMatrix[3].x;
      #else
      float bx=modelMatrix[3].x;
      #endif
      #ifndef WALL
      if(color.a>.75&&color.a<.875&&position.y>.1){float w=sin(uT*1.5+position.y*2.2+position.x*1.3+bx*2.)*.016*min(position.y,3.4);transformed.x+=w;transformed.z+=w*.6;}
      #endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP,vTn;uniform float uGlow,uH,uY,uH2;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int mc=int(vColor.a*8.);if(mc!=5)diffuseColor.rgb*=vTn;
      #ifdef WALL
      float ub=step(uY-.02,vLP.y),yy=vLP.y-ub*uY;diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,.9,yy))*mix(.7,1.,smoothstep(0.,1.3,mix(uH,uH2,ub)-yy));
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
      if(mc==2)outgoingLight+=diffuseColor.rgb*nv*nv*nv*.3;else if(mc<2||mc==7)outgoingLight+=diffuseColor.rgb*nv*nv*nv*.12;else if(mc==6)outgoingLight+=diffuseColor.rgb*.1;
      #include <opaque_fragment>`)
  }
  if (o.wall) m.defines.WALL = 1
  m.customProgramCacheKey = () => 'vc' + (o.wall ? 'w' : '')
  return m
}
export const setFine = (m, on) => { if (!!m.defines.FINE === on) return; if (on) m.defines.FINE = 1; else delete m.defines.FINE; m.needsUpdate = true }
