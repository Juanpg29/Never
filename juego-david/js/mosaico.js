// Convierte la imagen 3D en un mosaico de teselas. grado 0 = escena normal, 1 = mosaico completo;
// en medio, las piedras se colocan (o se caen) una por una.
import * as T from 'three';

export function crearMosaico(render) {
  const blanco = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
  const mat = new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { t: { value: blanco.texture }, res: { value: new T.Vector2() }, lado: { value: 12 }, grado: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 res;uniform float lado,grado;
      vec2 h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.xx+p.yx)*p.xy);}
      void main(){
        vec2 px=u*res; vec2 q=px/lado; q.y+=sin(q.x*.35)*.35; vec2 c=floor(q); float a=9.,b=9.; vec2 mejor=c; vec2 dm=vec2(0.);
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 k=c+vec2(i,j); vec2 d=q-(k+.5+(h2(k)-.5)*.34); float g=(h2(k+7.).x-.5)*.5; d=mat2(cos(g),-sin(g),sin(g),cos(g))*d; float m=max(abs(d.x),abs(d.y)); if(m<a){b=a;a=m;mejor=k;dm=d;}else if(m<b)b=m; }
        vec2 h=h2(mejor); vec2 centro=mejor+.5; centro.y-=sin(centro.x*.35)*.35; vec3 col=texture2D(t,clamp(centro*lado/res,.002,.998)).rgb;
        float junta=smoothstep(.03,.13,b-a); float brillo=1.+(h.x-.5)*.3+(dm.y-dm.x)*.22;
        vec3 mos=mix(vec3(.035,.05,.052),col*brillo+.012*h.y,junta);
        float puesta=step(h.y*.96+.02,grado); gl_FragColor=vec4(mix(texture2D(t,u).rgb,mos,puesta),1.);
        #include <colorspace_fragment>
      }` });
  const plano = new T.Mesh(new T.PlaneGeometry(2, 2), mat); plano.frustumCulled = false; const cam = new T.Camera(); const escena = new T.Scene(); escena.add(plano);
  const m = {
    grado: 1, meta: 1,
    medir(w, h) { const r = render.getPixelRatio(); blanco.setSize(w * r, h * r); mat.uniforms.res.value.set(w * r, h * r); mat.uniforms.lado.value = Math.max(5.5, Math.min(w, h) / 78) * r; },
    paso(dt) { const v = matchMedia('(prefers-reduced-motion: reduce)').matches ? 9 : 1.1; m.grado += Math.max(-dt * v, Math.min(dt * v, m.meta - m.grado)); },
    pintar(e, c) { if (m.grado <= 0.001) { render.setRenderTarget(null); render.render(e, c); return; } mat.uniforms.grado.value = m.grado; render.setRenderTarget(blanco); render.render(e, c); render.setRenderTarget(null); render.render(escena, cam); },
  };
  return m;
}
