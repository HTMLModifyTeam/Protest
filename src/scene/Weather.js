import * as THREE from 'three';
import { pick, rand } from '/egotrip/js/utils/Random.js';

// fog distance, how much daylight gets through, how grey the sky turns, rain strength
const TYPES = {
  맑음: { near: 35, far: 70, light: 1, grey: 0, rain: 0, icon: '☀️' },
  흐림: { near: 30, far: 65, light: .65, grey: .65, rain: 0, icon: '☁️' },
  비: { near: 22, far: 55, light: .5, grey: .8, rain: 1, icon: '🌧️' },
  눈: { near: 20, far: 52, light: .75, grey: .6, rain: 0, icon: '❄️' },
  안개: { near: 6, far: 34, light: .7, grey: .75, rain: 0, icon: '🌫️' },
};
const CHOICES = {
  봄: ['맑음', '맑음', '흐림', '비', '안개'], 여름: ['맑음', '맑음', '흐림', '비', '비'],
  가을: ['맑음', '맑음', '흐림', '비', '안개'], 겨울: ['맑음', '흐림', '눈', '눈', '안개'],
};
const DROPS = 900, GREY = new THREE.Color('#8b939c'), WHITE = new THREE.Color('#ffffff'), DARK = new THREE.Color('#7d848e');

export default class Weather {
  constructor(scene, scenery) {
    this.scene = scene;
    this.scenery = scenery;
    this.override = null; // set to '맑음', '흐림', '비', '눈' or '안개' to force one
    this.name = '맑음';
    this.timer = rand(15, 30);
    this.now = { ...TYPES.맑음 }; // eased toward the current type, so changes are gradual
    this.drops = new Float32Array(DROPS * 6);
    for (let i = 0; i < DROPS; i++) this.place(i, rand(0, 16));
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(this.drops, 3));
    this.rain = new THREE.LineSegments(shape, new THREE.LineBasicMaterial({ color: '#b9d4ee', transparent: true, opacity: .6 }));
    this.rain.frustumCulled = false;
    scene.add(this.rain);
  }

  place(i, y) {
    const x = rand(-28, 28), z = rand(-20, 28);
    this.drops.set([x, y, z, x + .04, y + .55, z], i * 6);
  }

  get icon() {
    return TYPES[this.name].icon;
  }

  /** Call after the day cycle has set this frame's sky and lights. */
  update(dt, sun, hemi) {
    const season = this.scenery.season;
    this.timer -= dt;
    if (this.timer <= 0 || !CHOICES[season].includes(this.name)) {
      this.name = pick(CHOICES[season]);
      this.timer = rand(30, 70);
    }
    if (this.override) this.name = this.override;
    const goal = TYPES[this.name], now = this.now, k = Math.min(1, dt * .6);
    for (const key of ['near', 'far', 'light', 'grey', 'rain']) now[key] += (goal[key] - now[key]) * k;

    const sky = this.scene.background;
    const brightness = Math.min(1, (sky.r + sky.g + sky.b) * 1.6); // keep the night dark
    sky.lerp(GREY.clone().multiplyScalar(brightness), now.grey);
    this.scene.fog.color.copy(sky);
    this.scene.fog.near = now.near;
    this.scene.fog.far = now.far;
    sun.intensity *= now.light;
    hemi.intensity *= .5 + .5 * now.light;
    this.scenery.cloudMat.color.copy(WHITE).lerp(DARK, now.grey);

    // snow only while it snows; petals and leaves keep falling in spring and autumn
    this.scenery.particles.visible = this.name === '눈' || (season !== '겨울' && !!this.scenery.style.fall);
    if (this.name === '눈') this.scenery.particles.material.color.set('#ffffff');
    else if (this.scenery.style.fall) this.scenery.particles.material.color.set(this.scenery.style.fall);

    this.rain.visible = now.rain > .05;
    if (!this.rain.visible) return;
    this.rain.material.opacity = .6 * now.rain;
    for (let i = 0; i < DROPS; i++) {
      const y = this.drops[i * 6 + 1] - 18 * dt;
      if (y < 0) this.place(i, y + 16);
      else { this.drops[i * 6 + 1] = y; this.drops[i * 6 + 4] = y + .55; }
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
  }
}