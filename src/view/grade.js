// Tông màu chung cả game, vá một lần vào mã đổ bóng của three: bớt rực, vùng tối ngả xanh rêu, vùng sáng ngả vàng ấm như tranh vẽ.
// Đèn rọi (đèn pin) chỉ tính khi điểm ảnh nằm trong luồng sáng, bình thường không cúp điện thì gần như miễn phí.
import * as THREE from 'three'
const K = THREE.ShaderChunk
K.tonemapping_fragment = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
	{ vec3 gc = gl_FragColor.rgb; float gl = dot( gc, vec3( .2126, .7152, .0722 ) );
	gc = mix( vec3( gl ), gc, .77 );
	gl_FragColor.rgb = gc * mix( vec3( .9, 1.02, 1.03 ), vec3( 1.015, 1.0, .955 ), smoothstep( .02, .62, gl ) ); }
#endif`
const a = K.lights_fragment_begin, i = a.indexOf('NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )'), j = a.indexOf('RE_Direct( directLight', i)
if (i > 0 && j > 0) K.lights_fragment_begin = a.slice(0, j) + 'if ( directLight.visible ) ' + a.slice(j)
