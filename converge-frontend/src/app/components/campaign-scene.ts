import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { AppTheme } from '../services/theme.service';

export interface CampaignScene {
  resize(): void;
  setTheme(theme: AppTheme): void;
  setPlaying(playing: boolean): void;
  dispose(): void;
}

/** Small, self-contained illustration. All geometry and textures are created locally. */
export function createCampaignScene(canvas: HTMLCanvasElement, initialTheme: AppTheme): CampaignScene {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.6, 3.6, 2.45, -2.45, 0.1, 40);
  camera.position.set(0, 0, 12);
  const rig = new THREE.Group();
  rig.rotation.set(0.055, -0.12, 0.015);
  scene.add(rig);
  scene.add(new THREE.AmbientLight(0xffffff, 2.1));
  const light = new THREE.DirectionalLight(0xffffff, 2.2);
  light.position.set(-4, 7, 8); scene.add(light);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const faces: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; kind: number }[] = [];
  const edges: THREE.MeshStandardMaterial[] = [];
  const ownGeometry = <T extends THREE.BufferGeometry>(g: T): T => { geometries.push(g); return g; };
  const ownMaterial = <T extends THREE.Material>(m: T): T => { materials.push(m); return m; };
  const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 128;
  const shadowCtx = shadowCanvas.getContext('2d')!;
  const gradient = shadowCtx.createRadialGradient(64, 64, 8, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(15,22,32,.28)'); gradient.addColorStop(.55, 'rgba(15,22,32,.10)'); gradient.addColorStop(1, 'rgba(15,22,32,0)');
  shadowCtx.fillStyle = gradient; shadowCtx.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas); textures.push(shadowTexture);
  const shadowMaterial = ownMaterial(new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
  function card(x: number, y: number, z: number, w: number, h: number, kind: number): void {
    const group = new THREE.Group(); group.position.set(x, y, z); rig.add(group);
    const shadow = new THREE.Mesh(ownGeometry(new THREE.PlaneGeometry(w * 1.55, h * 1.65)), shadowMaterial);
    shadow.position.set(.06, -.13, -.14); group.add(shadow);
    const edge = ownMaterial(new THREE.MeshStandardMaterial({ color: 0xadb5bf, roughness: .64, metalness: .08 })); edges.push(edge);
    const body = new THREE.Mesh(ownGeometry(new RoundedBoxGeometry(w, h, .16, 4, .10)), edge); group.add(body);
    const face = new THREE.Mesh(ownGeometry(new THREE.PlaneGeometry(w, h)), ownMaterial(new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .01 })));
    face.position.z = .081; group.add(face); faces.push({ mesh: face, kind });
  }
  card(-2.08, 1.00, -.28, 2.05, 1.05, 0);
  card(-2.08, -.82, -.28, 2.05, .97, 1);
  card(1.28, .20, .18, 3.30, 2.22, 2);

  const wireMaterial = ownMaterial(new THREE.MeshStandardMaterial({ color: 0x9da7b3, roughness: .8 }));
  const orbitMaterial = ownMaterial(new THREE.LineBasicMaterial({ color: 0x929ca8, transparent: true, opacity: .38 }));
  for (const radius of [1, .82]) {
    const points = Array.from({ length: 161 }, (_, i) => {
      const a = i / 160 * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 3.15 * radius, Math.sin(a) * 1.85 * radius, -.65);
    });
    rig.add(new THREE.Line(ownGeometry(new THREE.BufferGeometry().setFromPoints(points)), orbitMaterial));
  }
  const curves = [
    new THREE.CubicBezierCurve3(new THREE.Vector3(-1.07, 1, -.27), new THREE.Vector3(-.74, 1, -.2), new THREE.Vector3(-.80, .55, .1), new THREE.Vector3(-.35, .55, .18)),
    new THREE.CubicBezierCurve3(new THREE.Vector3(-1.07, -.82, -.27), new THREE.Vector3(-.74, -.82, -.2), new THREE.Vector3(-.76, -.38, .1), new THREE.Vector3(-.35, -.38, .18))
  ];
  for (const curve of curves) rig.add(new THREE.Mesh(ownGeometry(new THREE.TubeGeometry(curve, 32, .013, 8, false)), wireMaterial));
  const accent = ownMaterial(new THREE.MeshStandardMaterial({ color: 0xe44d2e, roughness: .36, metalness: .05 }));
  const beads = curves.map(curve => {
    const bead = new THREE.Mesh(ownGeometry(new THREE.SphereGeometry(.065, 16, 12)), accent);
    bead.position.copy(curve.getPoint(.45)); rig.add(bead); return bead;
  });

  let theme: AppTheme = initialTheme;
  let playing = false, frame = 0, disposed = false, start = 0, lastTime = 0;
  function draw(): void { if (!disposed) renderer.render(scene, camera); }
  function setTheme(next: AppTheme): void {
    theme = next;
    for (const { mesh, kind } of faces) {
      mesh.material.map?.dispose();
      mesh.material.map = makeFace(kind, theme);
      mesh.material.needsUpdate = true;
    }
    for (const edge of edges) edge.color.set(theme === 'dark' ? 0x414b57 : 0xb6bfc9);
    wireMaterial.color.set(theme === 'dark' ? 0x677484 : 0x9da7b3);
    orbitMaterial.color.set(theme === 'dark' ? 0x677484 : 0x929ca8);
    draw();
  }
  function resize(): void {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height || disposed) return;
    renderer.setSize(width, height, false);
    const aspect = width / height, baseHeight = Math.max(4.9, 7.2 / aspect);
    camera.left = -baseHeight * aspect / 2; camera.right = baseHeight * aspect / 2;
    camera.top = baseHeight / 2; camera.bottom = -baseHeight / 2; camera.updateProjectionMatrix(); draw();
  }
  function tick(now: number): void {
    if (!playing || disposed) return;
    if (!start) start = now - lastTime;
    lastTime = now - start;
    beads.forEach((bead, index) => bead.position.copy(curves[index].getPoint((lastTime / 4200 + index * .42) % 1)));
    draw(); frame = requestAnimationFrame(tick);
  }
  function setPlaying(next: boolean): void {
    if (playing === next || disposed) return;
    playing = next; cancelAnimationFrame(frame); start = 0;
    if (playing) frame = requestAnimationFrame(tick); else draw();
  }
  setTheme(initialTheme); resize();
  return {
    resize, setTheme, setPlaying,
    dispose() {
      disposed = true; cancelAnimationFrame(frame);
      for (const { mesh } of faces) mesh.material.map?.dispose();
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose()); renderer.dispose();
    }
  };
}

function makeFace(kind: number, theme: AppTheme): THREE.CanvasTexture {
  const dark = theme === 'dark';
  const w = kind === 2 ? 660 : 410, h = kind === 2 ? 444 : 200;
  const canvas = document.createElement('canvas'); canvas.width = w * 2; canvas.height = h * 2;
  const ctx = canvas.getContext('2d')!; ctx.scale(2, 2);
  const ink = dark ? '#f0f2f4' : '#1b1d1f', muted = dark ? '#a7b0ba' : '#5e666e';
  const border = dark ? '#3c4652' : '#dce0e4', surface = dark ? '#222831' : '#ffffff';
  const accent = '#e44d2e';
  const round = (x: number, y: number, width: number, height: number, radius: number, color: string | CanvasGradient) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fill();
  };
  const label = (s: string, x: number, y: number, size: number, color: string, weight = 500) => {
    ctx.font = `${weight} ${size}px "DM Sans", system-ui, sans-serif`; ctx.fillStyle = color; ctx.fillText(s, x, y);
  };
  const line = (x: number, y: number, x2: number, y2: number, color: string) => {
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
  };
  round(0, 0, w, h, 20, border); round(2, 2, w - 4, h - 4, 18, surface);
  if (kind !== 2) {
    const grad = ctx.createLinearGradient(20, 25, 130, 175);
    grad.addColorStop(0, kind === 0 ? '#f8b59d' : '#d5dce4'); grad.addColorStop(1, kind === 0 ? '#e44d2e' : '#8492a2');
    round(18, 18, 104, h - 36, 12, grad);
    ctx.save(); ctx.beginPath(); ctx.roundRect(18, 18, 104, h - 36, 12); ctx.clip();
    ctx.fillStyle = kind === 0 ? '#f7c6b4' : '#bfc9d3'; ctx.beginPath(); ctx.moveTo(18, 155); ctx.lineTo(55, 82); ctx.lineTo(79, 112); ctx.lineTo(122, 57); ctx.lineTo(122, h); ctx.lineTo(18, h); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(70, h / 2, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kind === 0 ? accent : '#586777'; ctx.beginPath(); ctx.moveTo(66, h / 2 - 9); ctx.lineTo(80, h / 2); ctx.lineTo(66, h / 2 + 9); ctx.fill();
    label(kind === 0 ? 'INSTAGRAM' : 'YOUTUBE', 140, 49, 16, muted, 700);
    label(kind === 0 ? 'Launch reel' : 'First look', 140, 90, 27, ink, 700);
    label(kind === 0 ? 'Public post' : 'Public video', 140, 125, 20, muted);
  } else {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(28, 30, 7, 0, Math.PI * 2); ctx.fill();
    label('CAMPAIGN OVERVIEW', 46, 36, 17, muted, 700); line(22, 54, 638, 54, border);
    label('Summer launch', 24, 105, 39, ink, 700);
    label('Total views', 24, 143, 20, muted); label('1.24M', 24, 196, 45, ink, 700);
    const pts = [[255, 260], [290, 242], [320, 246], [355, 213], [388, 220], [421, 185], [454, 194], [493, 158], [530, 164], [566, 134], [625, 114]];
    for (const y of [155, 205, 255]) line(253, y, 626, y, border);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(625, 270); ctx.lineTo(255, 270); ctx.closePath(); ctx.fillStyle = 'rgba(228,77,46,.10)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => ctx.lineTo(p[0], p[1]));
    ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    line(22, 300, 638, 300, border);
    label('8 deliverables', 24, 340, 20, muted); label('4 creators', 202, 340, 20, muted);
    ctx.fillStyle = '#168252'; ctx.beginPath(); ctx.arc(483, 333, 6, 0, Math.PI * 2); ctx.fill(); label('Updated', 496, 340, 19, muted);
    label('Sample campaign', 24, 405, 17, muted);
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2; return texture;
}
