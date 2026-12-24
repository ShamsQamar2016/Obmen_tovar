import { BackSide, BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Scene, SphereGeometry, SRGBColorSpace, TubeGeometry, type WebGLRenderer } from "three";
import { wireCurve } from "./wire";

const R = 0.0245;

/** Тунги студия: тепада узун чироқ, уфқда илиқ шуъла, ёнда яшил-кўк акс. Пўлатда фақат шулар кўринади. */
function nightEnvironment(renderer: WebGLRenderer) {
  const s = new Scene();
  const lit = (r: number, g: number, b: number, k = 1) => new MeshBasicMaterial({ color: new Color(r * k, g * k, b * k), side: BackSide });
  s.add(new Mesh(new SphereGeometry(30, 24, 16), lit(0.03, 0.1, 0.115)));
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number, c: [number, number, number], k: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c[0] * k, c[1] * k, c[2] * k) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  // Уфқ чизиғи: ҳамма томонда ингичка илиқ ҳалқа, орқада кучлироқ.
  const band = new Mesh(new CylinderGeometry(18, 18, 1.5, 48, 1, true), lit(1, 0.5, 0.2, 1.5));
  band.position.y = -0.2;
  s.add(band);
  const mist = new Mesh(new CylinderGeometry(19, 19, 7, 48, 1, true), lit(0.03, 0.3, 0.27, 1.1));
  mist.position.y = 2;
  s.add(mist);
  const floor = new Mesh(new CylinderGeometry(17, 17, 0.1, 32), new MeshBasicMaterial({ color: new Color(0.035, 0.075, 0.08) }));
  floor.position.y = -2.4;
  s.add(floor);
  panel(2.2, 12, 0.1, -9, 3, 7, [0.92, 1, 1], 9);
  panel(0.9, 11, 0.1, 10, 3, 5, [1, 0.97, 0.92], 12);
  // Тепадаги узун чироқлар: қия том ва эгилган жойларда ҳам ёруғ чизиқ қолади.
  for (const [x, z, w, k] of [[-6, 6, 1.4, 6], [6, 6, 1.4, 6], [-7, -5, 1.6, 4], [7, -5, 1.6, 4]] as const) panel(w, 9, 0.1, x, 11, z, [0.95, 1, 1], k);
  panel(9, 3, 0.1, 0, 14, 0, [1, 1, 1], 5);
  // Полдан қайтган илиқ ёруғлик.
  for (const x of [-7, 7]) panel(1.2, 7, 0.1, x, -8, 7, [1, 0.55, 0.28], 1.6);
  // Ҳўл полдаги чироқлар акси: пастга қараган юзалар ҳам қоп-қора бўлмайди.
  for (const [x, w, k] of [[-3.4, 0.7, 1.5], [0.6, 2.2, 0.55], [3.8, 0.5, 2.2]] as const) {
    const m = new Mesh(new BoxGeometry(w, 0.02, 16), new MeshBasicMaterial({ color: new Color(0.8 * k, k, k) }));
    m.position.set(x, -2.3, 2);
    s.add(m);
  }
  panel(3, 7, 0.1, 9, 2, -10, [1, 0.62, 0.3], 4);
  panel(4, 8, 0.1, -11, 2, -6, [0.1, 0.8, 0.7], 2.2);
  const pm = new PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.008).texture;
  pm.dispose();
  return env;
}

/** Битта пўлат сим секин айланади: олдидан скрепка, ёнидан уй. Полда акси кўринади. */
export class WireScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(13, 1, 0.1, 60);
  private spin = new Group();
  private time = 0;
  /** Айланиш бурчаги. */
  angle = 0;
  private velocity = 0;

  constructor(private renderer: WebGLRenderer) {
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    const env = nightEnvironment(renderer);
    this.scene.environment = env;

    const geo = new TubeGeometry(wireCurve(), 1100, R, 28);
    const steel = new MeshPhysicalMaterial({ color: "#eef3f4", metalness: 1, roughness: 0.075 });
    const wire = new Mesh(geo, steel);
    // Симнинг икки учи думалоқ.
    const pts = wireCurve();
    const capGeo = new SphereGeometry(R, 24, 16);
    const body = new Group();
    body.add(wire);
    for (const u of [0, 1]) {
      const c = new Mesh(capGeo, steel);
      c.position.copy(pts.getPoint(u));
      body.add(c);
    }

    // Полдаги акс: ўша шаклнинг тескариси, пастга қараб сўнади.
    const ghost = steel.clone();
    ghost.transparent = true;
    ghost.roughness = 0.2;
    ghost.side = BackSide;
    ghost.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvY = position.y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vY;").replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a = 0.42 * exp(-max(vY, 0.0) * 5.2);");
    };
    const mirror = new Mesh(geo, ghost);
    mirror.scale.y = -1;
    mirror.position.y = -2 * R;
    this.spin.add(body, mirror);
    this.scene.add(this.spin);
  }

  /** 0 — скрепка, 1 — уй. */
  get house() {
    return Math.sin(this.angle) ** 2;
  }

  update(dt: number) {
    this.time += dt;
    // Скрепка ва уй кўринишида секинлашади, орада тезроқ айланади: тўлиқ айланиш тахминан 14 сония.
    const pace = 0.66 * (1 - 0.72 * Math.cos(4 * this.angle));
    const ease = Math.min(1, this.time / 1.2);
    this.angle += pace * ease * dt + this.velocity * dt;
    this.velocity *= Math.exp(-dt * 2.6);
    this.spin.rotation.y = this.angle;
  }

  spinBy(dx: number, dt: number) {
    this.angle += dx;
    this.velocity = dt > 0 ? Math.max(-8, Math.min(8, dx / dt)) : 0;
  }

  /** Кадр: пол чизиғи кадрнинг пастидан `floor` улушда туради. */
  fit(w: number, h: number, floor = 0.24, tall = 0.62) {
    // Сим баландлиги кадрнинг `tall` улушини эгаллайди; энсиз экранда уй сиғиши учун кичраяди.
    const byWidth = (0.8 * w) / h / 0.99;
    const view = 1 / Math.min(tall, byWidth);
    const dist = view / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.aspect = w / h;
    this.camera.position.set(0, 0.012, dist);
    this.camera.rotation.set(0, 0, 0);
    this.camera.setViewOffset(w, h, 0, h * (floor - 0.5), w, h);
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.traverse((o) => o instanceof Mesh && o.geometry.dispose());
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
