import { BackSide, BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, PCFShadowMap, PMREMGenerator, Scene, SRGBColorSpace, NeutralToneMapping, type WebGLRenderer } from "three";

/** Фото студия: тепада ва ёнларда катта ёруғ панеллар. Ялтироқ юзаларда шулар акс этади. */
export function studioEnvironment(renderer: WebGLRenderer) {
  const s = new Scene();
  const room = new Mesh(new BoxGeometry(20, 12, 20), new MeshBasicMaterial({ color: new Color(0.4, 0.43, 0.4), side: BackSide }));
  s.add(room);
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number, i: number, tint: [number, number, number] = [1, 1, 1]) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(i * tint[0], i * tint[1], i * tint[2]) }));
    m.position.set(x, y, z);
    s.add(m);
  };
  panel(9, 0.1, 6, 0, 5.8, 1, 4.2);
  panel(0.1, 6, 5, -9.5, 1.5, 2, 4, [1, 0.97, 0.9]);
  panel(0.1, 5, 4, 9.5, 1, -1, 2.4, [0.9, 0.97, 1]);
  panel(3, 5, 0.1, 5, 1.5, 9.6, 1.6);
  panel(20, 0.1, 20, 0, -5.9, 0, 0.35, [0.7, 1, 0.7]);
  const pm = new PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  s.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshBasicMaterial).dispose();
    }
  });
  return env;
}

export function setupRenderer(renderer: WebGLRenderer) {
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
}

export function addLights(scene: Scene, shadowSize: number, span = 3.4) {
  const sun = new DirectionalLight("#fff3df", 2.3);
  sun.position.set(-3.2, 7, 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -span;
  sun.shadow.camera.right = sun.shadow.camera.top = span;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 18;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 6;
  scene.add(sun, sun.target);
  return sun;
}
