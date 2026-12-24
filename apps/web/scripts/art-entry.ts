import { Box3, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer, type Object3D } from "three";
import * as goods from "../src/scene/goods";
import * as icons from "../src/scene/icons";
import { CHAIN, emblem, SwapScene } from "../src/scene/stage";
import { addLights, setupRenderer, studioEnvironment } from "../src/scene/studio";

/* scripts/render-art.mjs учун: саҳна ва белгиларни чизиб, нуқталарини қайтаради. */

const pixels = (r: WebGLRenderer, w: number, h: number) => {
  const px = new Uint8Array(w * h * 4);
  const gl = r.getContext();
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
};

const models: Record<string, () => Object3D> = { ...goods, ...icons, emblem: () => emblem("#22b32a") };

export function drawIcons(canvas: HTMLCanvasElement, size: number, list: { name: string; yaw: number }[]) {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  setupRenderer(r);
  r.setSize(size, size, false);
  const env = studioEnvironment(r);
  return list.map(({ name, yaw }) => {
    const s = new Scene();
    s.environment = env;
    s.environmentIntensity = 0.95;
    const sun = addLights(s, 2048, 2);
    sun.position.set(-1.7, 7, 3);
    const g = models[name]();
    g.rotation.y = yaw;
    s.add(g);
    const floor = new Mesh(new PlaneGeometry(20, 20), new ShadowMaterial({ opacity: 0.26, color: "#0b2a10" }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    // Буюм кадрни тўлдириб турсин: чегара нуқталари бўйича масофа топилади.
    const b = new Box3().setFromObject(g);
    const c = b.getCenter(new Vector3());
    const cam = new PerspectiveCamera(24, 1, 0.1, 80);
    const v = new Vector3();
    const pts: Vector3[] = [];
    g.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 7) pts.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    });
    let lo = 1;
    let hi = 40;
    const look = c.clone();
    for (let k = 0; k < 26; k++) {
      const d = (lo + hi) / 2;
      cam.position.set(look.x, look.y + d * 0.3, look.z + d * 0.955);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) {
        v.copy(p).project(cam);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      // Марказни тўғрилаймиз (соя учун ўнг ва паст томонда озгина жой қолади).
      const half = Math.tan((12 * Math.PI) / 180) * d;
      look.x += ((x0 + x1) / 2 + 0.03) * half * 0.8;
      look.y += ((y0 + y1) / 2 - 0.02) * half * 0.8;
      if (Math.max(x1 - x0, y1 - y0) > 1.8) lo = d;
      else hi = d;
    }
    r.render(s, cam);
    return pixels(r, size, size);
  });
}

export function drawStages(canvas: HTMLCanvasElement, w: number, h: number) {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h, false);
  return CHAIN.map((_, step) => {
    const s = new SwapScene(r, step, 2048);
    s.fit(w, h, 0, 0, w, h);
    s.render();
    return pixels(r, w, h);
  });
}
