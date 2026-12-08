import * as THREE from "three";
export function createGhostMaterial(firstPerson = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      bodyColor: { value: new THREE.Color("#6095c9") },
      rimColor: { value: new THREE.Color("#c0ddff") },
      bodyOpacity: { value: firstPerson ? 0.9 : 0.97 },
    },
    vertexShader: `varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vView=-mv.xyz;vWorld=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 bodyColor;uniform vec3 rimColor;uniform float bodyOpacity;varying vec3 vNormal;varying vec3 vView;varying vec3 vWorld;
      void main(){vec3 n=normalize(vNormal);float facing=max(dot(n,normalize(vView)),0.0);float rim=pow(1.0-facing,2.2);
      float light=max(dot(n,normalize(vec3(-0.4,0.8,0.7))),0.0);float edge=pow(1.0-facing,7.0);
      vec3 col=bodyColor*(0.48+light*0.65)+rimColor*(rim*0.17+edge*0.08);
      gl_FragColor=vec4(col,bodyOpacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}
