// Materiales de personaje: piel con dispersión aproximada, pelo por hebras, ojos y tela.
import * as T from 'three';
const TROZO = T.ShaderChunk.lights_physical_pars_fragment;
const DIF = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
if (!TROZO.includes(DIF)) console.error('materiales: el trozo de luz de three ha cambiado');

let micro; // relieve fino repetido: solo se nota en primeros planos
function texMicro() {
  if (micro) return micro; const n = 256, p = [], d = new Uint8Array(n * n * 4), h = new Float32Array(n * n); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) p.push([r() * n, r() * n]); const c = 16, G = Array.from({ length: c * c }, () => []); p.forEach((q) => G[Math.floor(q[1] / n * c) * c + Math.floor(q[0] / n * c)].push(q));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 99, b = 99; const gx = Math.floor(x / n * c), gy = Math.floor(y / n * c); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const q of G[((gy + j + c) % c) * c + (gx + i + c) % c]) { let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const e = Math.hypot(dx, dy); if (e < a) { b = a; a = e; } else if (e < b) b = e; } h[y * n + x] = Math.min(1, (b - a) / 3.2) - Math.exp(-a * a / 2) * 0.6; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x], l = Math.hypot(a, b, 1.6); d[i * 4] = (-a / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (-b / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (1.6 / l * 0.5 + 0.5) * 255; d[i * 4 + 3] = (h[i] * 0.4 + 0.5) * 255; }
  micro = new T.DataTexture(d, n, n); micro.wrapS = micro.wrapT = T.RepeatWrapping; micro.magFilter = T.LinearFilter; micro.minFilter = T.LinearMipmapLinearFilter; micro.generateMipmaps = true; micro.anisotropy = 4; micro.needsUpdate = true; return micro;
}

/** Piel: borde de sombra rojizo, luz que atraviesa orejas y nariz, poros, sudor y polvo. */
export function piel(m, { cabeza = false, escala = 1 } = {}) {
  const u = m.userData.u = { uSudor: { value: 0 }, uPolvo: { value: 0 }, uMicro: { value: texMicro() }, uRep: { value: cabeza ? 22 : 60 }, uT: { value: 0 } };
  m.normalScale.setScalar(cabeza ? 0.85 : 0.6); m.envMapIntensity = 1; m.metalness = 0; m.metalnessMap = null;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uMicro; uniform float uSudor, uPolvo, uRep, uT; vec3 gN0; float gSss = 0.6;`)
      .replace('#include <lights_physical_pars_fragment>', TROZO.replace(DIF, `
        vec3 L_ = directLight.direction; float n0 = dot( gN0, L_ ), n1 = dot( geometryNormal, L_ );
        vec3 nd = vec3( mix( n1, n0, 0.75 ), mix( n1, n0, 0.35 ), mix( n1, n0, 0.12 ) );
        vec3 w_ = vec3( 0.42, 0.17, 0.09 ) * gSss; vec3 d_ = clamp( ( nd + w_ ) / ( ( 1.0 + w_ ) * ( 1.0 + w_ ) ), 0.0, 1.0 );
        float tr_ = pow( saturate( dot( geometryViewDir, - normalize( L_ + gN0 * 0.35 ) ) ), 3.0 ) * max( gSss - 0.75, 0.0 ) * 2.2;
        reflectedLight.directDiffuse += directLight.color * ( d_ + tr_ * vec3( 1.0, 0.22, 0.10 ) ) * BRDF_Lambert( material.diffuseColor );`))
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${cabeza ? '#ifdef USE_ROUGHNESSMAP\n gSss = texelRoughness.r;\n#endif' : ''}`)
      .replace('#include <normal_fragment_maps>', `gN0 = normal;
        #include <normal_fragment_maps>
        { vec4 mi = texture2D( uMicro, vNormalMapUv * uRep ); float cerca = smoothstep( ${(2.6 * escala).toFixed(2)}, ${(0.5 * escala).toFixed(2)}, length( vViewPosition ) );
          normal = normalize( normal + tbn * vec3( ( mi.xy * 2.0 - 1.0 ) * 0.42 * cerca, 0.0 ) ); roughnessFactor = clamp( roughnessFactor + ( 0.5 - mi.a ) * 0.22 * cerca, 0.12, 1.0 );
          vec4 g1 = texture2D( uMicro, vNormalMapUv * uRep * 0.31 + vec2( 0.0, 0.0 ) ); float gota = smoothstep( 0.62, 0.70, g1.a ) * uSudor;
          roughnessFactor = mix( roughnessFactor, 0.20, gota * 0.8 + uSudor * 0.32 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.32, 0.235, 0.16 ), uPolvo * smoothstep( 0.35, 0.75, g1.a + normal.y * 0.12 ) * 0.55 ); roughnessFactor = mix( roughnessFactor, 0.9, uPolvo * 0.4 ); }`);
  };
  m.customProgramCacheKey = () => 'piel' + cabeza + escala; return m;
}

/** Pelo: dos reflejos desplazados a lo largo de la hebra (Kajiya-Kay / Scheuermann) y luz a contraluz. */
export function pelo(m, { viento } = {}) {
  const u = m.userData.u = { uViento: viento || { value: new T.Vector2() }, uT: { value: 0 }, uBrillo: { value: 1 }, uCasco: { value: new T.Vector4( 0, 0, 0, 0 ) } };
  m.vertexColors = false; m.envMapIntensity = 0.35; m.alphaToCoverage = true; m.alphaTest = 0.32; m.side = T.DoubleSide; m.roughness = 0.62;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; attribute vec4 tangent; varying vec3 vHeb; varying vec2 vAz; uniform vec2 uViento; uniform float uT; uniform vec4 uCasco;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if ( uCasco.w > 0.0 ) transformed = uCasco.xyz + ( transformed - uCasco.xyz ) * mix( 1.0, 0.80, smoothstep( -0.02, 0.05, position.y - uCasco.y ) );
        vAz = color.xy; { float k = color.y * color.y; float f = sin( uT * 5.3 + color.x * 23.0 ) * 0.5 + sin( uT * 2.1 + color.x * 9.0 ); transformed.xz += uViento * k * ( 0.0045 + 0.0028 * f ); transformed.y += f * k * length( uViento ) * 0.0010; }`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
        vec3 tH = tangent.xyz;\n#ifdef USE_SKINNING\n tH = ( skinMatrix * vec4( tH, 0.0 ) ).xyz;\n#endif\n vHeb = normalMatrix * tH;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHeb; varying vec2 vAz; uniform float uBrillo;')
      .replace('#include <lights_physical_pars_fragment>', TROZO.replace(DIF, `
        vec3 L_ = directLight.direction, H_ = normalize( L_ + geometryViewDir ), T_ = normalize( vHeb ); float n1 = dot( geometryNormal, L_ );
        vec3 T1 = normalize( T_ + geometryNormal * ( 0.10 + ( vAz.x - 0.5 ) * 0.22 ) ), T2 = normalize( T_ + geometryNormal * ( -0.16 + ( vAz.x - 0.5 ) * 0.3 ) );
        float a1 = dot( T1, H_ ), a2 = dot( T2, H_ ), s1 = pow( sqrt( max( 0.0, 1.0 - a1 * a1 ) ), 90.0 ), s2 = pow( sqrt( max( 0.0, 1.0 - a2 * a2 ) ), 22.0 );
        float luz = saturate( n1 * 0.7 + 0.3 ), ret = pow( saturate( dot( geometryViewDir, -L_ ) ), 3.0 ) * 0.55;
        reflectedLight.directDiffuse += directLight.color * ( luz * 0.9 + ret ) * BRDF_Lambert( material.diffuseColor * ( 1.0 + ret * 1.5 ) );
        reflectedLight.directSpecular += directLight.color * saturate( n1 * 0.8 + 0.25 ) * uBrillo * ( vec3( 0.022 ) * s1 + material.diffuseColor * s2 * 0.55 );`).replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', ''))
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal );')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= ( 0.62 + 0.75 * vAz.x ) * mix( 0.42, 1.12, smoothstep( 0.0, 0.55, vAz.y ) );');
  };
  m.customProgramCacheKey = () => 'pelo'; return m;
}

// giro del globo ocular alrededor de su centro (antes del esqueleto)
const GIRO = (s, u) => { Object.assign(s.uniforms, { uMira: u.uMira, uCen: u.uCen }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uMira; uniform vec3 uCen; vec3 gira( vec3 p ){ float a = uMira.x, b = uMira.y; p.yz = mat2( cos(b), sin(b), -sin(b), cos(b) ) * p.yz; p.xz = mat2( cos(a), -sin(a), sin(a), cos(a) ) * p.xz; return p; }').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = gira( objectNormal );').replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec3 cO = uCen * vec3( position.x > 0.0 ? 1.0 : -1.0, 1.0, 1.0 ); transformed = cO + gira( position - cO ); }'); };
export const giroOjos = () => ({ uMira: { value: new T.Vector2() }, uCen: { value: new T.Vector3() } });

/** Ojo: la pupila se dilata según la luz y el iris queda hundido bajo la córnea. */
export function ojo(m, giro = giroOjos()) {
  const u = m.userData.u = { uPupila: { value: 0.4 }, ...giro }; m.roughness = 0.38; m.envMapIntensity = 0.75;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); GIRO(s, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPupila;').replace('#include <map_fragment>', `
      vec2 c0 = vMapUv.x > 0.5 ? vec2( 0.704, 0.297 ) : vec2( 0.290, 0.709 ); vec2 q = vMapUv - c0; float r = length( q ) / 0.118; if ( r < 1.0 ) { float p0 = 0.36, p = uPupila; float k = r < p ? r / p * p0 : p0 + ( r - p ) / ( 1.0 - p ) * ( 1.0 - p0 ); q *= k / max( r, 1e-4 ); }
      vec4 tx = texture2D( map, c0 + q ); float b = smoothstep( 1.0, 2.3, r ); tx.rgb *= mix( vec3( 1.0 ), vec3( 0.72, 0.56, 0.50 ), 0.12 + b * 0.78 ); diffuseColor *= tx;`); };
  m.customProgramCacheKey = () => 'ojo'; return m;
}
export function cornea(m, giro = giroOjos()) { const n = new T.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 1, roughness: 0.03, metalness: 0, ior: 1.38, envMapIntensity: 1.3, blending: T.AdditiveBlending, depthWrite: false }); n.name = m.name; n.onBeforeCompile = (s) => GIRO(s, giro); n.customProgramCacheKey = () => 'cornea'; return n; }

/** Tela, cuero y bronce: detalle repetido con UV en metros, viento, polvo y borde velloso. */
export function tela(m, { viento, vello = 0.25, mueve = 1, polvo = 0.25 } = {}) {
  const u = m.userData.u = { uViento: viento || { value: new T.Vector2() }, uT: { value: 0 }, uVel: { value: new T.Vector3() }, uPolvo: { value: polvo }, uVello: { value: vello } };
  m.vertexColors = false; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; varying vec4 vTel; uniform vec2 uViento; uniform vec3 uVel; uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTel = color; { float k = color.x * ${mueve.toFixed(2)}; float o = sin( uT * 3.1 + position.x * 9.0 + position.y * 5.0 ) * 0.6 + sin( uT * 6.7 + position.z * 13.0 - position.y * 7.0 ) * 0.4; vec3 em = vec3( uViento.x, 0.0, uViento.y ) - uVel * 1.1; transformed += em * k * ( 0.018 + 0.012 * o ) + objectNormal * k * o * 0.006 * ( 1.0 + length( em ) * 0.35 ); }`);
    // donde la articulación estira la tela, el tejido se difumina en vez de verse a cuadros
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, bTel )')).replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'texture2D( normalMap, vNormalMapUv, bTel )'))
      .replace('#include <logdepthbuf_fragment>', `#include <logdepthbuf_fragment>
        float bTel = 0.0;
        #ifdef USE_MAP
          vec2 g1 = dFdx( vMapUv ), g2 = dFdy( vMapUv ); float dTel = sqrt( abs( g1.x * g2.y - g1.y * g2.x ) / max( 1e-12, length( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ) ) ); bTel = clamp( log2( 2.4 / max( dTel, 1e-3 ) ) * 3.0, 0.0, 7.0 );
        #endif`)
      .replace('#include <common>', '#include <common>\nvarying vec4 vTel; uniform float uPolvo, uVello;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vTel.y; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36, 0.27, 0.18 ), uPolvo * vTel.z );')
      .replace('#include <opaque_fragment>', '{ float f = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 ); outgoingLight += f * uVello * diffuseColor.rgb * ( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse ) * 1.5; }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'tela' + mueve; return m;
}
export function vello(m) { m.envMapIntensity = 0.15; m.roughness = 1; m.depthWrite = false; return m; } // cejas y pestañas
export const avanzaMat = (lista, t) => { for (const m of lista) if (m.userData.u?.uT) m.userData.u.uT.value = t; };
