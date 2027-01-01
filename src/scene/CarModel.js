import * as THREE from 'three';
import { pick } from '/egotrip/js/utils/Random.js';
import { lambert } from './helpers.js';
const PAINT = ['#e64e3d', '#e9ecef', '#2f5bd8', '#36434d', '#43a982', '#9aa4ad', '#7b3fb0'];

// side profiles as [x, y]; the front is +x
const LOWER = [
  [-1.45, .38],
  [1.42, .38],
  [1.47, .62],
  [1.36, .86],
  [.75, .98],
  [-1.3, 1.0],
  [-1.47, .8]
];

const CABINS = {
  sedan: [
    [-.95, .96],
    [.78, .96],
    [.35, 1.52],
    [-.55, 1.52]
  ],
  hatch: [
    [-1.35, .96],
    [.78, .96],
    [.35, 1.55],
    [-1.15, 1.55]
  ],
  van: [
    [-1.4, .96],
    [1.05, .96],
    [.75, 1.85],
    [-1.38, 1.85]
  ],
};

const cache = new Map();
const once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
const paint = color => once(color, () => lambert(color));
const slab = (key, points, depth) => once(key, () => {
  const shape = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false
  });
  return geo.translate(0, 0, -depth / 2);
});

/** Body, cabin, wheels and trim of one random car: sedan, hatchback, van or taxi. */
export default function carModel() {
  const car = new THREE.Group();
  const taxi = Math.random() < .18,
    type = taxi ? 'sedan' : pick(Object.keys(CABINS)),
    color = taxi ? '#f2b81e' : pick(PAINT);
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    car.add(m);
    return m;
  };
  const box = (w, h, d, c, x, y, z) => add(once(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), paint(c), x, y, z);
  add(slab('lower', LOWER, 1.36), paint(color));
  const cabin = CABINS[type];
  add(slab(type, cabin, 1.18), paint('#8fb6c8'));
  const [, , front, back] = cabin, roof = front[1];
  box(front[0] - back[0] + .08, .08, 1.24, color, (front[0] + back[0]) / 2, roof + .02, 0); // roof
  for (const z of [-.6, .6]) {
    box(.08, roof - .96, .02, color, -.1, (roof + .96) / 2, z); // door pillar
    box(.16, .11, .2, color, .8, 1.05, z * 1.27); // mirror
    box(.18, .04, .02, '#22252a', -.4, .82, z * 1.15); // handle
  }
  for (const x of [-1.47, 1.45]) box(.1, .16, 1.4, '#2b2e33', x, .45, 0); // bumpers
  box(.04, .14, .5, '#2b2e33', 1.47, .66, 0); // grille
  box(.03, .12, .36, '#f4f4f0', -1.5, .46, 0); // plate
  const tyre = once('tyre', () => new THREE.CylinderGeometry(.33, .33, .2, 18).rotateX(Math.PI / 2));
  const hub = once('hub', () => new THREE.CylinderGeometry(.16, .16, .22, 10).rotateX(Math.PI / 2));
  const arch = once('arch', () => new THREE.CylinderGeometry(.4, .4, 1.38, 18, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2));
  for (const x of [-.95, .95]) {
    add(arch, paint('#1d1f23'), x, .36, 0);
    for (const z of [-.66, .66]) {
      add(tyre, paint('#1d1f23'), x, .33, z);
      add(hub, paint('#c9ced4'), x, .33, z);
    }
  }
  if (taxi) box(.5, .18, .3, '#fff8dc', -.1, roof + .15, 0);
  return car;
}