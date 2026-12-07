import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Палитра из 11-стиль.md. Цвет кабеля — игровая информация, не декор.
export const C = {
  vest: 0xf2c14e,
  van: 0xf5d90a,
  plywood: 0xc4a46a,
  corner: 0x2a2a2a,
  power: 0xff7a1a,
  mic: 0x222222,
  speakon: 0x2f6fed,
  video: 0xf2d23a,
  net: 0x2ec4b6,
  gaffer: 0x1c1c1c,
  bun: 0xe0a060,
  coffee: 0x6b3e2e,
  skin: 0xf1c27d,
  ink: 0x1a1410,
  floorHall: 0xd9b98c,
  floorStreet: 0x8d8f94,
  wallHall: 0xf0e2c8,
  wallOuter: 0xc9a27e,
  stair: 0xb8a48a,
};

let gradient;
function gradientMap() {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([70, 150, 220, 255]), 4, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

export function toon(color, extra = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...extra });
}

const outlineMats = new Map();
function outlineMaterial(thickness) {
  let m = outlineMats.get(thickness);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { thickness: { value: thickness }, color: { value: new THREE.Color(C.ink) } },
      vertexShader: /* glsl */ `
        uniform float thickness;
        #include <clipping_planes_pars_vertex>
        void main() {
          vec3 p = position + normal * thickness;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          #include <clipping_planes_vertex>
          gl_Position = projectionMatrix * mvPosition;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        #include <clipping_planes_pars_fragment>
        void main() {
          #include <clipping_planes_fragment>
          gl_FragColor = vec4(color, 1.0);
        }`,
      clipping: true,
      side: THREE.BackSide,
    });
    outlineMats.set(thickness, m);
  }
  return m;
}

// Сглаженные нормали без швов: вывернутый корпус не рвётся на углах коробок.
const hullCache = new WeakMap();
function hullGeometry(geo) {
  let g = hullCache.get(geo);
  if (!g) {
    const tmp = new THREE.BufferGeometry();
    tmp.setAttribute('position', geo.getAttribute('position').clone());
    if (geo.index) tmp.setIndex(geo.index.clone());
    g = mergeVertices(tmp, 1e-3);
    g.computeVertexNormals();
    hullCache.set(geo, g);
  }
  return g;
}

export function outline(mesh, thickness = 0.025) {
  const o = new THREE.Mesh(hullGeometry(mesh.geometry), outlineMaterial(thickness));
  o.raycast = () => {};
  o.userData.isOutline = true;
  mesh.add(o);
  return mesh;
}

// Деталь мультяшной модели: тун-материал, тени, контур.
export function part(geo, color, { line = 0.025, shadow = true, mat } = {}) {
  const mesh = new THREE.Mesh(geo, mat || toon(color));
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  if (line) outline(mesh, line);
  return mesh;
}

export function setOutlineVisible(obj, v) {
  obj.traverse((o) => { if (o.userData.isOutline) o.visible = v; });
}
