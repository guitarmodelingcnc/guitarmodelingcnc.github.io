// Visor 3D de muestra para las paginas de modelo. Se carga SOLO al tocar "View in 3D".
// Usa three.js (importmap en la pagina) y una malla simplificada de muestra (showcase/*.glb).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let styled = false;
function style() {
  if (styled) return; styled = true;
  const s = document.createElement('style');
  s.textContent = '.v3close{z-index:5}.v3note{position:absolute;left:0;right:0;top:0;z-index:4;background:rgba(20,20,20,.88);color:#f0d98a;font:400 .85rem/1.35 Barlow,system-ui,sans-serif;padding:7px 96px 7px 12px;pointer-events:none}@media(max-width:560px){.v3note{font-size:.72rem;padding:6px 8px;top:44px;text-align:center}}';
  document.head.appendChild(s);
}

export async function open3D(wrap, url, onClose) {
  style();
  const box = document.createElement('div'); box.className = 'v3box';
  const note = document.createElement('div'); note.className = 'v3note';
  note.textContent = 'Simplified sample preview, not the real model. The files you download are fully detailed.';
  const msg = document.createElement('div'); msg.className = 'v3msg'; msg.textContent = 'Loading 3D…';
  const close = document.createElement('button'); close.className = 'v3close'; close.type = 'button'; close.textContent = 'Back to photo';
  box.append(msg, note, close); wrap.appendChild(box);
  let alive = true, raf = 0, r, ro, ctl;
  const stop = () => {
    alive = false; cancelAnimationFrame(raf); try { ro && ro.disconnect(); ctl && ctl.dispose(); r && r.dispose(); } catch (e) {}
    box.remove(); onClose && onClose();
  };
  close.onclick = stop;
  try {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9;
    box.insertBefore(r.domElement, box.firstChild);
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight(0xfff1dc, 1.6); key.position.set(-500, 700, 900); scene.add(key);
    scene.add(new THREE.AmbientLight(0xffffff, 0.2));
    const cam = new THREE.PerspectiveCamera(28, 1, 1, 100000);
    ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.enablePan = false; ctl.rotateSpeed = 0.8;
    const gltf = await new GLTFLoader().loadAsync(url);
    if (!alive) return;
    const model = gltf.scene;
    const aniso = r.capabilities.getMaxAnisotropy();
    model.traverse(o => {
      if (!o.isMesh) return;
      const old = o.material, nm = old.name;
      const glossy = !old.map ? (old.roughness ?? 0.5) < 0.3 && !(old.metalness > 0.5) : (old.roughness ?? 0.5) <= 0.35 || nm === 'top' || nm === 'purple' || nm === 'redflame';
      const opts = { roughness: old.roughness ?? 0.5, metalness: old.metalness ?? 0, clearcoat: glossy ? 1 : 0, clearcoatRoughness: 0.06, envMapIntensity: old.metalness > 0.5 ? 1.2 : 0.8 };
      if (old.map) { old.map.anisotropy = aniso; old.map.wrapS = old.map.wrapT = THREE.RepeatWrapping; opts.map = old.map; opts.color = old.color.clone(); } else opts.color = old.color.clone();
      o.material = new THREE.MeshPhysicalMaterial(opts);
    });
    const bb0 = new THREE.Box3().setFromObject(model); model.position.copy(bb0.getCenter(new THREE.Vector3())).multiplyScalar(-1);
    const holder = new THREE.Group(); holder.add(model); scene.add(holder);
    const fit = () => {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
      r.setSize(w, h, false); cam.aspect = w / h;
      const s = new THREE.Box3().setFromObject(holder).getSize(new THREE.Vector3());
      const vf = THREE.MathUtils.degToRad(cam.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
      const d = Math.max((s.y / 2) / Math.tan(vf / 2), (s.x / 2) / Math.tan(hf / 2)) * 1.18 + s.z / 2;
      cam.position.set(d * 0.15, d * 0.12, d * 0.97); cam.near = d / 50; cam.far = d * 12; cam.updateProjectionMatrix();
      ctl.target.set(0, 0, 0); ctl.minDistance = d * 0.25; ctl.maxDistance = d * 1.8; ctl.update();
    };
    fit(); ro = new ResizeObserver(fit); ro.observe(box);
    msg.remove();
    const loop = () => { if (!alive) return; ctl.update(); r.render(scene, cam); raf = requestAnimationFrame(loop); };
    loop();
  } catch (e) {
    msg.textContent = '3D preview not available on this device';
  }
}
