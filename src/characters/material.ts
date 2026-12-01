import * as THREE from "three";
export function createGhostMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      bodyColor: { value: new THREE.Color("#3869ad") },
      rimColor: { value: new THREE.Color("#c0ddff") },
    },
    vertexShader: `varying vec3 vNormal; varying vec3 vView; varying vec3 vWorld;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vView=-mv.xyz;vWorld=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 bodyColor;uniform vec3 rimColor;varying vec3 vNormal;varying vec3 vView;varying vec3 vWorld;
      void main(){vec3 n=normalize(vNormal);float facing=max(dot(n,normalize(vView)),0.0);float rim=pow(1.0-facing,2.2);
      float light=max(dot(n,normalize(vec3(-0.4,0.8,0.7))),0.0);float edge=pow(1.0-facing,7.0);
      vec3 col=bodyColor*(0.48+light*0.65)+rimColor*(rim*0.7+edge*0.30);
      gl_FragColor=vec4(col,0.48+rim*0.44);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}
