import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const GATE_TS = [0.08, 0.24, 0.4, 0.56, 0.72];
export const STATION_TS = [0.0, 0.16, 0.32, 0.48, 0.64, 0.8, 1.0];

const MAX_ROLL_RAD = THREE.MathUtils.degToRad(20);
const MAX_PITCH_RAD = THREE.MathUtils.degToRad(10);

// Dusk sky dome: deep twilight blue zenith fading into sunset orange haze at the horizon
function buildDuskSkyDome(isMobile) {
  const segs = isMobile ? 16 : 32;
  const geo = new THREE.SphereGeometry(540, segs, Math.floor(segs * 0.65));
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenithColor: { value: new THREE.Color('#060b22') },
      upperSkyColor: { value: new THREE.Color('#132452') },
      duskVioletColor: { value: new THREE.Color('#5a3756') },
      horizonColor: { value: new THREE.Color('#c86442') },
      sunDir: { value: new THREE.Vector3(0.28, 0.07, -0.95).normalize() }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 zenithColor;
      uniform vec3 upperSkyColor;
      uniform vec3 duskVioletColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float y = clamp(dir.y, -0.25, 1.0);
        float t1 = smoothstep(-0.04, 0.14, y);
        float t2 = smoothstep(0.12, 0.40, y);
        float t3 = smoothstep(0.38, 0.86, y);

        vec3 col = mix(horizonColor, duskVioletColor, t1);
        col = mix(col, upperSkyColor, t2);
        col = mix(col, zenithColor, t3);

        float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
        col += vec3(0.95, 0.48, 0.2) * pow(sunAmt, 12.0) * 0.4;
        col += vec3(0.98, 0.72, 0.4) * pow(sunAmt, 70.0) * 0.34;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

function createCircleGlowTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Stars distributed higher up in the sky dome
function buildStars(isMobile, glowTex) {
  const count = isMobile ? 220 : 650;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const u = 0.12 + Math.pow(Math.random(), 0.78) * 0.87;
    const rXZ = Math.sqrt(1 - u * u);
    const radius = 470;

    positions[i * 3] = Math.cos(theta) * rXZ * radius;
    positions[i * 3 + 1] = u * radius;
    positions[i * 3 + 2] = Math.sin(theta) * rXZ * radius;

    const brightness = THREE.MathUtils.smoothstep(u, 0.12, 0.28) * (0.72 + Math.random() * 0.28);
    const tint = Math.random() > 0.7 ? [1.0, 0.92, 0.8] : [0.9, 0.95, 1.0];
    colors[i * 3] = tint[0] * brightness;
    colors[i * 3 + 1] = tint[1] * brightness;
    colors[i * 3 + 2] = tint[2] * brightness;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    map: glowTex,
    size: isMobile ? 4.0 : 4.4,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  return new THREE.Points(geo, mat);
}

// Soft radial cloud sprite texture
function createCloudSpriteTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  const puffs = [
    { x: 128, y: 128, r: 96, a: 0.42 },
    { x: 84, y: 136, r: 70, a: 0.32 },
    { x: 172, y: 136, r: 68, a: 0.32 },
    { x: 112, y: 102, r: 64, a: 0.28 },
    { x: 152, y: 108, r: 60, a: 0.26 }
  ];

  puffs.forEach(({ x, y, r, a }) => {
    const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, `rgba(255, 224, 206, ${a})`);
    grad.addColorStop(0.45, `rgba(224, 174, 184, ${a * 0.55})`);
    grad.addColorStop(1, 'rgba(180, 140, 170, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSoftCloudSprites(isMobile) {
  const group = new THREE.Group();
  const tex = createCloudSpriteTexture();
  const specs = [
    { pos: [-28, 14, -10], scale: [38, 15, 1], color: '#f3b699', opacity: 0.52 },
    { pos: [30, 15, -26], scale: [44, 17, 1], color: '#eab09f', opacity: 0.48 },
    { pos: [-34, 13, -52], scale: [46, 18, 1], color: '#d49ab2', opacity: 0.45 },
    { pos: [32, 16, -74], scale: [44, 17, 1], color: '#f0b79e', opacity: 0.48 },
    { pos: [-28, 14, -100], scale: [40, 16, 1], color: '#c894b8', opacity: 0.44 },
    { pos: [28, 13, -124], scale: [46, 18, 1], color: '#f4b590', opacity: 0.46 },
    { pos: [-14, 18, -152], scale: [50, 19, 1], color: '#e99e8a', opacity: 0.44 },
    { pos: [20, 16, -168], scale: [48, 19, 1], color: '#d198b4', opacity: 0.42 },
    { pos: [-42, 16, -30], scale: [40, 16, 1], color: '#c491b6', opacity: 0.38 },
    { pos: [40, 12, -92], scale: [42, 16, 1], color: '#efa98a', opacity: 0.42 }
  ];

  const count = isMobile ? 4 : specs.length;
  for (let i = 0; i < count; i++) {
    const s = specs[i];
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: s.color,
      transparent: true,
      opacity: s.opacity,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(...s.pos);
    sprite.scale.set(...s.scale);
    group.add(sprite);
  }
  return group;
}

// Procedural texture for building facade windows (~30% randomly lit warm/cool dots)
function createCityWindowTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 32;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 1; r < rows - 1; r++) {
    for (let col = 1; col < cols - 1; col++) {
      if (Math.random() < 0.3) {
        const isWarm = Math.random() < 0.68;
        ctx.fillStyle = isWarm ? '#ffbe6b' : '#7ae2ff';
        ctx.fillRect(col * cellW + 4, r * cellH + 2, cellW - 9, cellH - 4);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBuildingGeometry(repeatX, repeatY) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    // Keep rooftops unlit (normal.y > 0.5)
    if (norm.getY(i) > 0.5) {
      uv.setXY(i, 0, 0);
    } else {
      uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY);
    }
  }
  return geo;
}

// Dark ground + subtle glowing grid + runway-style approach lights + varied skyline + blinking tower beacons
function buildLandscapeAndCity(curve, isMobile, glowTex) {
  const group = new THREE.Group();
  const groundY = -11.5;

  // Dark matte ground plane (zero dark shadow streaks)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.MeshStandardMaterial({
      color: '#070b17',
      roughness: 0.94,
      metalness: 0.08
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, groundY, -70);
  if (!isMobile) ground.receiveShadow = true;
  group.add(ground);

  // Subtle glowing horizon grid
  const grid = new THREE.GridHelper(360, 48, '#1b3a66', '#112240');
  grid.position.set(0, groundY + 0.03, -65);
  grid.material.transparent = true;
  grid.material.opacity = 0.28;
  group.add(grid);

  // Runway-style glowing light lines & markers along the ground leading toward the gates
  const runwayPointsL = [];
  const runwayPointsR = [];
  const markerPositions = [];
  const samples = isMobile ? 48 : 84;
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const flatTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatTan, up).normalize();

    const halfWidth = 4.6;
    const pL = new THREE.Vector3(pt.x, groundY + 0.06, pt.z).addScaledVector(right, -halfWidth);
    const pR = new THREE.Vector3(pt.x, groundY + 0.06, pt.z).addScaledVector(right, halfWidth);
    runwayPointsL.push(pL);
    runwayPointsR.push(pR);

    if (i % 3 === 0) {
      markerPositions.push(pL.x, pL.y + 0.05, pL.z, pR.x, pR.y + 0.05, pR.z);
    }
  }

  const railMat = new THREE.LineBasicMaterial({
    color: '#26d6ff',
    transparent: true,
    opacity: 0.42
  });
  group.add(
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(runwayPointsL), railMat),
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(runwayPointsR), railMat)
  );

  const runwayDotGeo = new THREE.BufferGeometry();
  runwayDotGeo.setAttribute('position', new THREE.Float32BufferAttribute(markerPositions, 3));
  const runwayDots = new THREE.Points(
    runwayDotGeo,
    new THREE.PointsMaterial({
      map: glowTex,
      color: '#38bdf8',
      size: isMobile ? 1.8 : 2.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  group.add(runwayDots);

  // City Skyline (3 InstancedMesh tiers with procedural emissive window map)
  const windowTex = createCityWindowTexture();

  const makeTierMat = (baseColor) =>
    new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.85,
      metalness: 0.15,
      emissive: '#ffffff',
      emissiveMap: windowTex,
      emissiveIntensity: 1.15
    });

  const lowCount = isMobile ? 28 : 65;
  const midCount = isMobile ? 22 : 50;
  const tallCount = isMobile ? 8 : 16;

  const lowMesh = new THREE.InstancedMesh(makeBuildingGeometry(1, 1), makeTierMat('#0b1020'), lowCount);
  const midMesh = new THREE.InstancedMesh(makeBuildingGeometry(1.5, 2.2), makeTierMat('#0d1326'), midCount);
  const tallMesh = new THREE.InstancedMesh(makeBuildingGeometry(2, 4), makeTierMat('#0f162c'), tallCount);

  const dummy = new THREE.Object3D();
  const beaconPositions = [];
  const beaconPhases = [];

  function sampleBuildingXY(minDistFromCorridor, maxSpreadZ) {
    const side = Math.random();
    let bx, bz;
    if (side < 0.36) {
      bx = -minDistFromCorridor - Math.random() * 140;
      bz = 25 - Math.random() * maxSpreadZ;
    } else if (side < 0.72) {
      bx = minDistFromCorridor + Math.random() * 140;
      bz = 25 - Math.random() * maxSpreadZ;
    } else {
      bx = (Math.random() - 0.5) * 340;
      bz = -195 - Math.random() * 140;
    }
    return { bx, bz };
  }

  for (let i = 0; i < lowCount; i++) {
    const { bx, bz } = sampleBuildingXY(56, 260);
    const bw = 6 + Math.random() * 12;
    const bd = 6 + Math.random() * 12;
    const bh = 7 + Math.random() * 13;
    dummy.position.set(bx, groundY + bh * 0.5, bz);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    lowMesh.setMatrixAt(i, dummy.matrix);
  }

  for (let i = 0; i < midCount; i++) {
    const { bx, bz } = sampleBuildingXY(68, 280);
    const bw = 5 + Math.random() * 9;
    const bd = 5 + Math.random() * 9;
    const bh = 20 + Math.random() * 18;
    dummy.position.set(bx, groundY + bh * 0.5, bz);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    midMesh.setMatrixAt(i, dummy.matrix);
  }

  for (let i = 0; i < tallCount; i++) {
    const { bx, bz } = sampleBuildingXY(82, 300);
    const bw = 6 + Math.random() * 7;
    const bd = 6 + Math.random() * 7;
    const bh = 44 + Math.random() * 28;
    dummy.position.set(bx, groundY + bh * 0.5, bz);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    tallMesh.setMatrixAt(i, dummy.matrix);

    beaconPositions.push(bx, groundY + bh + 0.6, bz);
    beaconPhases.push(Math.random() * Math.PI * 2);
  }

  lowMesh.instanceMatrix.needsUpdate = true;
  midMesh.instanceMatrix.needsUpdate = true;
  tallMesh.instanceMatrix.needsUpdate = true;
  group.add(lowMesh, midMesh, tallMesh);

  // Red blinking aircraft warning lights on rooftops of tallest towers
  const beaconCount = beaconPhases.length;
  const beaconColors = new Float32Array(beaconCount * 3);
  const beaconGeo = new THREE.BufferGeometry();
  beaconGeo.setAttribute('position', new THREE.Float32BufferAttribute(beaconPositions, 3));
  beaconGeo.setAttribute('color', new THREE.BufferAttribute(beaconColors, 3));

  const beaconPoints = new THREE.Points(
    beaconGeo,
    new THREE.PointsMaterial({
      map: glowTex,
      size: isMobile ? 5.5 : 6.0,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  group.add(beaconPoints);

  function updateBeacons(elapsed) {
    const colAttr = beaconGeo.attributes.color;
    for (let i = 0; i < beaconCount; i++) {
      const wave = Math.sin(elapsed * 3.1 + beaconPhases[i]);
      const intensity = wave > 0.15 ? 2.4 : 0.15;
      colAttr.setXYZ(i, intensity, 0.08 * intensity, 0.1 * intensity);
    }
    colAttr.needsUpdate = true;
  }

  return { group, updateBeacons };
}

// Neon racing gate: clean single glowing ring (no offset black duplicate), thinner posts with base lights
function buildNeonGate(index) {
  const gate = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({
    color: '#131932',
    roughness: 0.45,
    metalness: 0.65
  });

  const baseColor = new THREE.Color(index % 2 === 0 ? '#ff2aa8' : '#26d6ff');
  const ringMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.1,
    toneMapped: false
  });

  // Single clean glowing neon ring
  const neonRing = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.13, 16, 56), ringMat);
  gate.add(neonRing);

  // Thinner sleek posts with small glowing light collars at ground base
  const baseLightMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: 1.6,
    toneMapped: false
  });

  [-4.15, 4.15].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 16.5, 10), postMat);
    post.position.set(x, -8.25, 0);
    gate.add(post);

    const baseLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), baseLightMat);
    baseLamp.position.set(x, -16.2, 0);
    gate.add(baseLamp);
  });

  gate.userData = {
    index,
    neonRing,
    ringMat,
    baseColor,
    pulseStrength: 0
  };
  return gate;
}

function buildLandingPad(pos, receiveShadows) {
  const pad = new THREE.Group();
  pad.position.set(pos.x, pos.y - 0.34, pos.z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 5.5, 0.5, 32),
    new THREE.MeshStandardMaterial({ color: '#141932', roughness: 0.5, metalness: 0.45 })
  );
  base.position.y = -0.25;
  if (receiveShadows) base.receiveShadow = true;
  pad.add(base);

  const outerNeon = new THREE.Mesh(
    new THREE.TorusGeometry(4.0, 0.1, 10, 48),
    new THREE.MeshStandardMaterial({
      color: '#ff2aa8',
      emissive: '#ff2aa8',
      emissiveIntensity: 1.4,
      toneMapped: true
    })
  );
  outerNeon.rotation.x = Math.PI / 2;
  outerNeon.position.y = 0.03;
  pad.add(outerNeon);

  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.75, 32),
    new THREE.MeshStandardMaterial({ color: '#1a2140', roughness: 0.68 })
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.01;
  if (receiveShadows) innerDisc.receiveShadow = true;
  pad.add(innerDisc);

  const hMat = new THREE.MeshStandardMaterial({
    color: '#26d6ff',
    emissive: '#0e6a85',
    emissiveIntensity: 0.65,
    roughness: 0.38
  });
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 2.3), hMat);
  leftBar.position.set(-0.82, 0.03, 0);
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 2.3), hMat);
  rightBar.position.set(0.82, 0.03, 0);
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.04, 0.32), hMat);
  crossBar.position.set(0, 0.03, 0);
  pad.add(leftBar, rightBar, crossBar);

  return pad;
}

// Prepare loaded CC-BY 3.0 GLB drone: scale to ~20-25% screen width, center around (0,0,0), raise roughness & center rotors
function prepareLoadedDrone(gltf, castShadows) {
  const model = gltf.scene;
  const rotors = [];
  const rotorDirs = {
    Rotor_FL: 1,
    Rotor_FR: -1,
    Rotor_BL: -1,
    Rotor_BR: 1
  };

  model.traverse((obj) => {
    if (!obj.isMesh) return;

    if (castShadows) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }

    // Slightly raise roughness and albedo so dark rear surfaces read well under fill/rim lighting
    if (obj.material) {
      obj.material = obj.material.clone();
      obj.material.roughness = Math.max(obj.material.roughness ?? 0.45, 0.58);
      obj.material.metalness = Math.min(obj.material.metalness ?? 0.25, 0.25);
      obj.material.color.multiplyScalar(1.22);
    }

    if (obj.name.startsWith('Rotor_')) {
      obj.geometry.computeBoundingBox();
      const center = new THREE.Vector3();
      obj.geometry.boundingBox.getCenter(center);
      obj.geometry.translate(-center.x, -center.y, -center.z);
      obj.position.add(center);
      obj.userData.spinDir = rotorDirs[obj.name] ?? 1;
      rotors.push(obj);
    }
  });

  // Scale to 2.85 (~1.63m wingspan -> ~20-23% of 1920x1080 width)
  model.scale.setScalar(2.85);
  model.updateMatrixWorld(true);

  const fullBox = new THREE.Box3().setFromObject(model);
  const modelCenter = new THREE.Vector3();
  fullBox.getCenter(modelCenter);
  model.position.sub(modelCenter);

  const container = new THREE.Group();
  container.add(model);
  return { container, rotors };
}

export function createDroneScene(canvas, onModelError) {
  let isMobile = window.matchMedia('(max-width: 768px)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: isMobile ? 'default' : 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !isMobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // Sunset-tinted distance fog matching the lower horizon
  scene.fog = new THREE.FogExp2('#8c493e', isMobile ? 0.0046 : 0.0038);

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 58 : 48,
    window.innerWidth / window.innerHeight,
    0.1,
    850
  );

  // Post-processing with UnrealBloomPass (reduced on mobile)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    isMobile ? 0.28 : 0.65,
    isMobile ? 0.25 : 0.44,
    isMobile ? 0.9 : 0.86
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Dusk sky & ambient lighting
  const hemiLight = new THREE.HemisphereLight('#6b85c9', '#3b202e', 1.05);
  scene.add(hemiLight);

  const sunsetLight = new THREE.DirectionalLight('#ff9a52', 1.65);
  sunsetLight.position.set(22, 16, -65);
  if (!isMobile) {
    sunsetLight.castShadow = true;
    sunsetLight.shadow.mapSize.set(1024, 1024);
    sunsetLight.shadow.camera.near = 5;
    sunsetLight.shadow.camera.far = 260;
    sunsetLight.shadow.camera.left = -45;
    sunsetLight.shadow.camera.right = 45;
    sunsetLight.shadow.camera.top = 45;
    sunsetLight.shadow.camera.bottom = -45;
  }
  scene.add(sunsetLight);

  // 1. Soft warm-white fill light near the camera to keep the drone's back readable
  const cameraFillLight = new THREE.PointLight('#ffebd8', 1.55, 22, 1.4);
  scene.add(cameraFillLight);

  // Drone root
  const droneRoot = new THREE.Group();
  scene.add(droneRoot);

  // 2. Cool cyan rim light from above and behind the drone to outline its silhouette
  const droneRimLight = new THREE.DirectionalLight('#5eead4', 1.75);
  droneRimLight.color.set('#5ee2ff');
  droneRimLight.target = droneRoot;
  scene.add(droneRimLight);

  // Sky, stars, soft translucent cloud sprites
  const glowTex = createCircleGlowTexture();
  const sky = buildDuskSkyDome(isMobile);
  scene.add(sky);

  const stars = buildStars(isMobile, glowTex);
  scene.add(stars);

  const clouds = buildSoftCloudSprites(isMobile);
  scene.add(clouds);

  // Curved flight path through the exact center of 5 gates ending on the landing pad
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 3.2, 22),
      new THREE.Vector3(2.2, 4.1, 8),
      new THREE.Vector3(4.8, 5.0, -5),
      new THREE.Vector3(7.4, 6.2, -19),
      new THREE.Vector3(5.6, 7.0, -32),
      new THREE.Vector3(0.8, 5.8, -47),
      new THREE.Vector3(-4.2, 4.8, -60),
      new THREE.Vector3(-7.4, 6.3, -75),
      new THREE.Vector3(-4.8, 7.2, -88),
      new THREE.Vector3(0.4, 5.3, -103),
      new THREE.Vector3(2.8, 3.6, -116),
      new THREE.Vector3(1.2, 0.8, -129),
      new THREE.Vector3(0, -2.5, -138)
    ],
    false,
    'catmullrom',
    0.45
  );

  const { group: landscape, updateBeacons } = buildLandscapeAndCity(curve, isMobile, glowTex);
  scene.add(landscape);

  const padEnd = curve.getPointAt(1);
  const landingPad = buildLandingPad(padEnd, !isMobile);
  scene.add(landingPad);

  const gates = GATE_TS.map((t, i) => {
    const gate = buildNeonGate(i);
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    gate.position.copy(pos);
    gate.lookAt(pos.clone().add(tangent));
    // Place base lamp positions cleanly on ground y = -11.5
    gate.children.forEach((child) => {
      if (child.geometry?.type === 'SphereGeometry') {
        child.position.y = -11.5 - pos.y + 0.22;
      } else if (child.geometry?.type === 'CylinderGeometry') {
        const h = pos.y - -11.5;
        child.scale.y = Math.max(0.2, h / 16.5);
        child.position.y = -h * 0.5;
      }
    });
    scene.add(gate);
    return gate;
  });

  // Load GLB drone
  let rotors = [];
  const loader = new GLTFLoader();
  loader.load(
    '/models/drone.glb',
    (gltf) => {
      const prepared = prepareLoadedDrone(gltf, !isMobile);
      rotors = prepared.rotors;
      droneRoot.add(prepared.container);
    },
    undefined,
    (err) => {
      console.error('Failed to load /models/drone.glb', err);
      if (onModelError) onModelError(err);
    }
  );

  const state = {
    progress: 0,
    prevProgress: 0,
    smoothSpeed: 0,
    smoothBank: 0,
    pointerX: 0,
    pointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0
  };

  const posVec = new THREE.Vector3();
  const tanVec = new THREE.Vector3();
  const prevTan = new THREE.Vector3();
  const nextTan = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const camPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const turnCross = new THREE.Vector3();
  const pulseFlashColor = new THREE.Color('#ffffff');
  const workingColor = new THREE.Color();

  function setPointer(nx, ny) {
    state.pointerX = nx;
    state.pointerY = ny;
  }

  function setProgress(t) {
    const clamped = THREE.MathUtils.clamp(t, 0, 1);
    const prev = state.progress;

    GATE_TS.forEach((gt, i) => {
      const crossedForward = prev < gt && clamped >= gt;
      const crossedBackward = prev > gt && clamped <= gt;
      if (crossedForward || crossedBackward) {
        gates[i].userData.pulseStrength = 1.0;
      }
    });

    state.prevProgress = prev;
    state.progress = clamped;
  }

  function resize() {
    isMobile = window.matchMedia('(max-width: 768px)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    composer.setSize(window.innerWidth, window.innerHeight);

    bloomPass.strength = isMobile ? 0.28 : 0.65;
    bloomPass.radius = isMobile ? 0.25 : 0.44;
    bloomPass.threshold = isMobile ? 0.9 : 0.86;

    camera.fov = isMobile ? 58 : 48;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  function update(elapsed, delta) {
    const t = state.progress;
    const landedFactor = THREE.MathUtils.smoothstep(t, 0.96, 1.0);

    // Spinning propellers
    const propSpeed = THREE.MathUtils.lerp(28, 3.6, landedFactor);
    rotors.forEach((rotor) => {
      rotor.rotation.y += rotor.userData.spinDir * propSpeed * delta;
    });

    // Blinking red tower beacons
    updateBeacons(elapsed);

    curve.getPointAt(t, posVec);
    curve.getTangentAt(t, tanVec).normalize();

    const tBack = Math.max(0, t - 0.015);
    const tFwd = Math.min(1, t + 0.015);
    curve.getTangentAt(tBack, prevTan).normalize();
    curve.getTangentAt(tFwd, nextTan).normalize();

    // Scroll speed for pitch when moving
    const rawVelocity = (t - state.prevProgress) / Math.max(delta, 0.008);
    state.prevProgress = t;
    state.smoothSpeed = THREE.MathUtils.lerp(
      state.smoothSpeed,
      THREE.MathUtils.clamp(rawVelocity, -1.5, 1.5),
      0.14
    );

    // Curve turn banking clamped strictly to ±20° roll
    turnCross.crossVectors(prevTan, nextTan);
    const signedTurn = turnCross.y;
    const motionMagnitude = Math.min(1, Math.abs(state.smoothSpeed) * 2.2 + 0.25);
    const targetBank = THREE.MathUtils.clamp(-signedTurn * 9.0 * motionMagnitude, -MAX_ROLL_RAD, MAX_ROLL_RAD);
    state.smoothBank = THREE.MathUtils.lerp(state.smoothBank, targetBank, 0.12);

    // Small idle hover bob (2.5 cm up and down)
    const hoverAmp = (1 - landedFactor) * 0.025;
    const hoverY = Math.sin(elapsed * 2.6) * hoverAmp;

    droneRoot.position.set(posVec.x, posVec.y + hoverY, posVec.z);

    // Drone always faces forward (+Z) along the flight curve
    droneRoot.lookAt(posVec.clone().add(tanVec));

    // Home cursor tilt (roll & pitch clamped, no sideways yaw)
    state.smoothPointerX = THREE.MathUtils.lerp(state.smoothPointerX, state.pointerX, 0.08);
    state.smoothPointerY = THREE.MathUtils.lerp(state.smoothPointerY, state.pointerY, 0.08);
    const homeTiltWeight = 1 - THREE.MathUtils.smoothstep(t, 0.01, 0.07);

    const forwardPitch =
      Math.abs(state.smoothSpeed) * 0.15 * (1 - landedFactor) +
      (1 - landedFactor) * 0.045;
    const cursorPitch = homeTiltWeight * state.smoothPointerY * 0.12;
    const cursorRoll = homeTiltWeight * -state.smoothPointerX * 0.22;

    const finalPitch = THREE.MathUtils.clamp(forwardPitch + cursorPitch, -MAX_PITCH_RAD, MAX_PITCH_RAD);
    const finalRoll = THREE.MathUtils.clamp(state.smoothBank + cursorRoll, -MAX_ROLL_RAD, MAX_ROLL_RAD);

    droneRoot.rotateX(finalPitch);
    droneRoot.rotateZ(finalRoll);

    // Neon gate pulse when drone passes
    gates.forEach((gate, i) => {
      const ud = gate.userData;
      ud.pulseStrength = Math.max(0, ud.pulseStrength - delta * 1.9);

      const dist = Math.abs(t - GATE_TS[i]);
      const prox = 1 - THREE.MathUtils.smoothstep(dist, 0.01, 0.08);
      const pulseWave = Math.sin(ud.pulseStrength * Math.PI);

      const scaleBoost = 1 + pulseWave * 0.13 + prox * 0.03;
      ud.neonRing.scale.setScalar(scaleBoost);

      ud.ringMat.emissiveIntensity = 1.95 + prox * 1.2 + pulseWave * 2.8;
      workingColor.copy(ud.baseColor).lerp(pulseFlashColor, pulseWave * 0.55);
      ud.ringMat.emissive.copy(workingColor);
    });

    // Chase camera: always behind and slightly above, framing drone cleanly right of center
    rightVec.crossVectors(tanVec, upVec).normalize();

    if (isMobile) {
      camPos
        .copy(posVec)
        .addScaledVector(tanVec, -5.6)
        .addScaledVector(upVec, 1.5)
        .addScaledVector(rightVec, -0.22);

      lookTarget
        .copy(posVec)
        .addScaledVector(tanVec, 4.2)
        .addScaledVector(upVec, -1.55);
    } else {
      camPos
        .copy(posVec)
        .addScaledVector(tanVec, -4.8)
        .addScaledVector(upVec, 1.25)
        .addScaledVector(rightVec, -0.55);

      lookTarget
        .copy(posVec)
        .addScaledVector(tanVec, 5.0)
        .addScaledVector(rightVec, -1.65)
        .addScaledVector(upVec, -0.05);
    }

    camera.position.copy(camPos);
    camera.lookAt(lookTarget);

    // Position soft camera fill light near camera & cyan rim light above and behind the drone
    cameraFillLight.position.copy(camPos).addScaledVector(upVec, 0.35);
    droneRimLight.position
      .copy(posVec)
      .addScaledVector(tanVec, -4.5)
      .addScaledVector(upVec, 5.2);

    sky.position.copy(camera.position);
    stars.position.copy(camera.position);

    composer.render();
  }

  return {
    setPointer,
    setProgress,
    resize,
    update
  };
}
