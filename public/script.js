// Положение и размер каждой части (схематичная модель)
const SHAPES = {
  frontal:    { pos: [0.5, 0.25, 0.8],   scale: [0.55, 0.7, 0.8],  mirror: true },
  parietal:   { pos: [0.5, 0.55, -0.3],  scale: [0.55, 0.6, 0.7],  mirror: true },
  occipital:  { pos: [0.45, 0.1, -1.1],  scale: [0.5, 0.5, 0.5],   mirror: true },
  temporal:   { pos: [0.8, -0.3, 0.2],   scale: [0.4, 0.35, 0.8],  mirror: true },
  cerebellum: { pos: [0.35, -0.6, -0.95],scale: [0.5, 0.35, 0.5],  mirror: true },
  limbic:     { pos: [0.3, -0.1, 0.1],   scale: [0.2, 0.2, 0.3],   mirror: true },
  reward:     { pos: [0.2, 0.05, 0.45],  scale: [0.15, 0.15, 0.15],mirror: true },
  brainstem:  { pos: [0, -0.9, -0.3],    scale: [0.2, 0.6, 0.2],   mirror: false }
};

let regions = [], substances = [], selRegion = null, selSub = null;
const meshes = [];

const canvas = document.getElementById('c');
const viewer = document.getElementById('viewer');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(0, 0, 5);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const light = new THREE.DirectionalLight(0xffffff, 0.9);
light.position.set(3, 4, 5);
scene.add(light);
const brain = new THREE.Group();
scene.add(brain);

function resize() {
  renderer.setSize(viewer.clientWidth, viewer.clientHeight, false);
  camera.aspect = viewer.clientWidth / viewer.clientHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function buildBrain() {
  regions.forEach(r => {
    const s = SHAPES[r.id];
    const sides = s.mirror ? [1, -1] : [1];
    sides.forEach(side => {
      const geo = r.id === 'brainstem' ? new THREE.CylinderGeometry(1, 1, 1, 24) : new THREE.SphereGeometry(1, 32, 24);
      const mat = new THREE.MeshStandardMaterial({ color: r.color, transparent: true, roughness: 0.6 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(s.pos[0] * side, s.pos[1], s.pos[2]);
      m.scale.set(...s.scale);
      m.userData.region = r.id;
      m.userData.baseColor = r.color;
      brain.add(m);
      meshes.push(m);
    });
  });
}

function updateView() {
  const affected = selSub ? Object.keys(selSub.effects) : [];
  const focus = selRegion || selSub;
  meshes.forEach(m => {
    const id = m.userData.region;
    const isSel = id === selRegion;
    const isAff = affected.includes(id);
    const hot = isSel || isAff;
    m.material.color.set(isAff && !isSel ? '#ff4d4d' : m.userData.baseColor);
    m.material.emissive.set(hot ? (isAff ? '#661111' : '#333333') : '#000000');
    m.material.opacity = !focus ? 0.95 : hot ? 1 : 0.15;
  });
  document.querySelectorAll('#regions button').forEach(b => b.classList.toggle('active', b.dataset.id === selRegion));
  document.querySelectorAll('#substances button').forEach(b => b.classList.toggle('active', b.dataset.id === (selSub && selSub.id)));
  renderInfo();
}

function renderInfo() {
  const info = document.getElementById('info');
  const r = regions.find(x => x.id === selRegion);
  let html = '';
  if (r) {
    html += `<h3>${r.name}</h3><p>${r.text}</p>`;
    if (selSub && selSub.effects[r.id]) html += `<div class="effect"><b>${selSub.name}:</b> ${selSub.effects[r.id]}</div>`;
    else if (selSub) html += `<p><i>Прямого выраженного влияния «${selSub.name}» на этот отдел не описано.</i></p>`;
  } else if (selSub) {
    html += `<h3>${selSub.name}</h3><p>${selSub.summary}</p>`;
    Object.entries(selSub.effects).forEach(([id, t]) => {
      const reg = regions.find(x => x.id === id);
      html += `<div class="effect"><b>${reg.name}:</b> ${t}</div>`;
    });
  } else html = '<p>Выбери отдел мозга или вещество.</p>';
  info.innerHTML = html;
}

function buildUI() {
  const rb = document.getElementById('regions');
  regions.forEach(r => {
    const b = document.createElement('button');
    b.textContent = r.name; b.dataset.id = r.id;
    b.onclick = () => { selRegion = selRegion === r.id ? null : r.id; updateView(); };
    rb.appendChild(b);
  });
  const sb = document.getElementById('substances');
  substances.forEach(s => {
    const b = document.createElement('button');
    b.textContent = s.name; b.dataset.id = s.id;
    b.onclick = () => { selSub = selSub && selSub.id === s.id ? null : s; updateView(); };
    sb.appendChild(b);
  });
}

// Вращение мышью или пальцем, клик по частям, зум колесом
let down = null;
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  down.moved += Math.abs(dx) + Math.abs(dy);
  brain.rotation.y += dx * 0.01;
  brain.rotation.x = Math.max(-1.5, Math.min(1.5, brain.rotation.x + dy * 0.01));
  down.x = e.clientX; down.y = e.clientY;
});
canvas.addEventListener('pointerup', e => {
  if (down && down.moved < 6) pick(e);
  down = null;
});
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  camera.position.z = Math.max(2.5, Math.min(9, camera.position.z + e.deltaY * 0.005));
}, { passive: false });

function pick(e) {
  const rect = canvas.getBoundingClientRect();
  const mouse = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(meshes)[0];
  selRegion = hit ? hit.object.userData.region : null;
  updateView();
}

function animate() { requestAnimationFrame(animate); renderer.render(scene, camera); }

async function init() {
  [regions, substances] = await Promise.all([
    fetch('/api/regions').then(r => r.json()),
    fetch('/api/substances').then(r => r.json())
  ]);
  buildBrain(); buildUI(); resize(); updateView(); animate();
}
init();