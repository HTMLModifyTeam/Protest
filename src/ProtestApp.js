import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import SoundFX from './audio/SoundFX.js';
import AngryPerson from './scene/AngryPerson.js';
import BooBubbles from './scene/BooBubbles.js';
import CameraRig from './scene/CameraRig.js';
import Crowd from './scene/Crowd.js';
import Intro from './scene/Intro.js';
import Official from './scene/Official.js';
import Player from './scene/Player.js';
import TrashSystem from './scene/TrashSystem.js';
import World from './scene/World.js';
import { initStyle } from '/egotrip/js/core/toonStyle.js';
import { NOW, PEOPLE, STYLE } from '/egotrip/js/data/data.js';
import { clamp } from '/egotrip/js/utils/Math.js';
import { initPeopleMaterials } from '/egotrip/js/core/Materials.js';
import { fitNearPlane } from '/libs/fitNearPlane.js';

export default class ProtestApp {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer();
    fitNearPlane(r);
    r.shadowMap.enabled = true;
    r.autoClear = false;
    initStyle(r);

    this.effect = new OutlineEffect(r, {
      defaultThickness: 0.006,
      defaultColor: STYLE.outlineColor,
      defaultKeepAlive: true
    });

    document.body.prepend(r.domElement);
    initPeopleMaterials();
    this.sound = new SoundFX();
    this.world = new World();
    this.crowd = new Crowd(this.world.scene);
    this.trash = new TrashSystem(this.world.scene, this.sound);
    this.official = new Official(this.world.scene, this.sound);
    this.neighbor = new AngryPerson(this.world.scene, this.world.neighborWindows, this.sound);
    this.noise = 0;
    this.boos = new BooBubbles(this.world.scene, this.crowd, this.sound);
    this.view = new CameraRig(r.domElement);
    this.resize = () => {
      const { clientWidth: width, clientHeight: height } = r.domElement;
      if (!width || !height) return;
      r.setPixelRatio(Math.min(devicePixelRatio, 2));
      r.setSize(width, height, false);
      this.view.resize(width, height);
    };
    new ResizeObserver(this.resize).observe(r.domElement);
    this.resize();
    this.player = new Player(this.world.scene, this.view.camera, r.domElement);
    const toggleView = () => this.setFirstPerson(!this.player.active);
    this.viewButton = document.getElementById('view');
    if (this.viewButton) this.viewButton.onclick = toggleView;
    addEventListener('keydown', e => {
      if (e.code === 'KeyV' && !this.intro.active) toggleView();
    });
    this.neighborCamera = new THREE.PerspectiveCamera(42, 4 / 3, .1, 300);
    this.neighborFrame = document.getElementById('neighbor-cam');
    this.intro = new Intro(this.sound, () => this.setFirstPerson(true));
  }

  setFirstPerson(on) {
    this.player.setActive(on);
    this.world.firstPerson = on;
  }

  loop() {
    requestAnimationFrame(this.loop.bind(this));
    this.tick(true);
  }

  tick(draw) {
    const n = performance.now();
    let dt = (n - (NOW.last || n)) / 1000;
    NOW.last = n;
    dt = clamp(dt, 0, 0.1);
    NOW.dt = dt;
    NOW.t += dt;

    try {
      this.frame(dt);
    } catch (err) {
      this.errors = (this.errors || 0) + 1;
      if (this.errors <= 5) console.error(err);
    }
    if (draw) this.render();
  }

  frame(dt) {
    if (this.intro.active) return; // the story waits until the prologue is over
    const t = NOW.t;
    if (this.player.active) this.player.update(dt, this.crowd.members);
    else this.view.update();
    this.world.update(dt, this.view.camera);
    this.official.dayTime = this.world.dayTime;
    this.official.update(dt, t, this.view.camera, this.crowd.members);
    const target = this.official.active ? this.official.root.position : null;
    this.crowd.update(dt, t, p => {
      this.trash.throwFrom(p, target, this.official.active);
      this.noise = Math.min(5, this.noise + .18);
    }, target);
    this.trash.update(dt);
    this.noise = Math.max(0, this.noise - dt * .45);
    this.neighbor.update(dt, this.noise, this.world.dayTime);
    this.world.building.visible = this.view.camera.position.z > -6;
    this.boos.update(dt, this.view.camera, () => {
      this.noise = Math.min(5, this.noise + .24);
    });
  }

  render() {
    const R = this.renderer;
    R.clear();
    NOW.frame++;
    PEOPLE.drawing = true;
    try {
      this.effect.render(this.world.scene, this.view.camera);
      R.clearDepth();
      this.renderNeighbor();
    } finally {
      PEOPLE.drawing = false;
    }
  }

  /** Picture-in-picture of the noisy neighbor, drawn inside the #neighbor-cam frame. */
  renderNeighbor() {
    const frame = this.neighborFrame, entry = this.neighbor.current;
    if (!frame) return;
    frame.hidden = !entry;
    if (!entry) return;
    const R = this.renderer, building = entry.building, camera = this.neighborCamera;
    const wasVisible = building.visible;
    building.visible = true; // the orbit view may be hiding this block
    building.updateMatrixWorld(true);
    const at = building.localToWorld(new THREE.Vector3(entry.x, entry.y + .25, entry.z));
    camera.position.copy(building.localToWorld(new THREE.Vector3(entry.x, entry.y + .35, entry.z + 4.2)));
    camera.lookAt(at);
    const box = frame.getBoundingClientRect(), y = innerHeight - box.bottom;
    camera.aspect = box.width / box.height;
    camera.updateProjectionMatrix();
    R.setViewport(box.left, y, box.width, box.height);
    R.setScissor(box.left, y, box.width, box.height);
    R.setScissorTest(true);
    R.clear();
    this.effect.render(this.world.scene, camera);
    R.setScissorTest(false);
    R.setViewport(0, 0, innerWidth, innerHeight);
    building.visible = wasVisible;
  }

  throwAll() {
    const target = this.official.active ? this.official.root.position : null;
    for (const p of this.crowd.throwers) this.trash.throwFrom(p, target, this.official.active);
    this.noise = Math.min(5, this.noise + this.crowd.throwers.length * .18);
  }
}