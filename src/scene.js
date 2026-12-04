import * as THREE from 'three';

const GATE_TS = [0.08, 0.24, 0.4, 0.56, 0.72];

// 7 station progress positions along the curved path:
// Home -> Gate 1 -> About -> Gate 2 -> Details -> Gate 3 -> Prizes -> Gate 4 -> Guidelines -> Gate 5 -> Team -> Landing Pad (Register)
export const STATION_TS = [0.0, 0.16, 0.32, 0.48, 0.64, 0.8, 1.0];

function buildSkyDome(isMobile) {
  const segments = isMobile ? 16 : 32;
  const geo = new THREE.SphereGeometry(480, segments, Math.floor(segments * 0.65));
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#194fa8') },
      midColor: { value: new THREE.Color('#63a9ef') },
      horizonColor: { value: new THREE.Color('#d9eeff') },
      sunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonMix = smoothstep(0.45, 0.62, h);
        float zenithMix = smoothstep(0.58, 0.92, h);
        vec3 col = mix(horizonColor, midColor, horizonMix);
        col = mix(col, topColor, zenithMix);
        float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
        col += vec3(1.0, 0.96, 0.85) * pow(sunAmt, 42.0) * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

function buildPlaceholderDrone(castShadows) {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1b1749',
    roughness: 0.35,
    metalness: 0.45
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: '#e625a4',
    emissive: '#580a3e',
    roughness: 0.3,
    metalness: 0.3
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.45,
    metalness: 0.55
  });
  const propMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0c4a6e',
    roughness: 0.25,
    metalness: 0.2,
    transparent: true,
    opacity: 0.9
  });
  const ledMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  // Central chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 1.55), bodyMat);
  root.add(body);

  // Top canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), accentMat);
  canopy.scale.set(0.95, 0.48, 1.25);
  canopy.position.set(0, 0.2, -0.05);
  root.add(canopy);

  // Front gimbal camera pod (faces -Z forward)
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12), armMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.04, -0.86);
  root.add(nose);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), ledMat);
  lens.rotation.y = Math.PI;
  lens.position.set(0, -0.04, -0.975);
  root.add(lens);

  // Landing skids
  [-0.45, 0.45].forEach((x) => {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.25), armMat);
    skid.position.set(x, -0.4, 0);
    root.add(skid);

    [-0.36, 0.36].forEach((z) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.06), armMat);
      strut.position.set(x, -0.25, z);
      root.add(strut);
    });
  });

  // 4 diagonal arms + motors + spinning propellers
  const propellers = [];
  const armOffsets = [
    { x: -0.95, z: -0.95, dir: 1 },
    { x: 0.95, z: -0.95, dir: -1 },
    { x: -0.95, z: 0.95, dir: -1 },
    { x: 0.95, z: 0.95, dir: 1 }
  ];

  armOffsets.forEach(({ x, z, dir }) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 1.45), armMat);
    arm.position.set(x * 0.5, 0.03, z * 0.5);
    arm.lookAt(x, 0.03, z);
    root.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 12), bodyMat);
    motor.position.set(x, 0.12, z);
    root.add(motor);

    const propGroup = new THREE.Group();
    propGroup.position.set(x, 0.25, z);
    propGroup.userData.spinDir = dir;

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.025, 0.12), propMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 1.15), propMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), accentMat);
    propGroup.add(blade1, blade2, hub);
    root.add(propGroup);
    propellers.push(propGroup);
  });

  if (castShadows) {
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  return { root, propellers };
}

function buildGate(index, castShadows) {
  const gate = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1b1749',
    roughness: 0.4,
    metalness: 0.45
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#e625a4',
    emissive: '#7a1056',
    emissiveIntensity: 0.8,
    roughness: 0.25
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.22, 12, 32), ringMat);
  gate.add(ring);

  [-4.1, 4.1].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.45), frameMat);
    pillar.position.set(x, -3.5, 0);
    gate.add(pillar);
  });

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.42), frameMat);
  topBar.position.set(0, 4.45, 0);
  gate.add(topBar);

  if (castShadows) {
    gate.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true;
    });
  }

  gate.userData = { index, ringMat };
  return gate;
}

function buildLandingPad(pos, receiveShadows) {
  const pad = new THREE.Group();
  pad.position.set(pos.x, pos.y - 0.48, pos.z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.8, 0.45, 24),
    new THREE.MeshStandardMaterial({ color: '#1b1749', roughness: 0.5, metalness: 0.3 })
  );
  base.position.y = -0.22;
  if (receiveShadows) base.receiveShadow = true;
  pad.add(base);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.7, 4.35, 32),
    new THREE.MeshBasicMaterial({ color: '#e625a4', side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  pad.add(ring);

  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 24),
    new THREE.MeshStandardMaterial({ color: '#27225f', roughness: 0.65 })
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.01;
  if (receiveShadows) innerDisc.receiveShadow = true;
  pad.add(innerDisc);

  // Stylized 'H' pad bars
  const markMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 2.7), markMat);
  leftBar.position.set(-0.95, 0.03, 0);
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 2.7), markMat);
  rightBar.position.set(0.95, 0.03, 0);
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.03, 0.42), markMat);
  crossBar.position.set(0, 0.03, 0);
  pad.add(leftBar, rightBar, crossBar);

  return pad;
}

function buildClouds(isMobile) {
  const group = new THREE.Group();
  const count = isMobile ? 4 : 12;
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.82
  });

  const positions = [
    [-28, 16, -10],
    [32, 18, -22],
    [-34, 14, -46],
    [28, 20, -68],
    [-26, 17, -92],
    [30, 15, -118],
    [-18, 22, -145],
    [22, 19, -162],
    [-40, 12, -30],
    [40, 14, -85],
    [16, 24, 2],
    [-20, 21, -125]
  ];

  for (let i = 0; i < count; i++) {
    const [x, y, z] = positions[i];
    const cloud = new THREE.Group();
    cloud.position.set(x, y, z);

    const puffs = isMobile ? 2 : 3;
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.8 + p * 0.6, 10, 8), mat);
      puff.position.set((p - 1) * 2.4, (p % 2) * 0.7, 0);
      puff.scale.set(1.3, 0.65, 1.0);
      cloud.add(puff);
    }
    group.add(cloud);
  }
  return group;
}

export function createDroneScene(canvas) {
  let isMobile = window.matchMedia('(max-width: 768px)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: isMobile ? 'default' : 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = !isMobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#cde6ff', isMobile ? 0.0046 : 0.0038);

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 58 : 48,
    window.innerWidth / window.innerHeight,
    0.1,
    700
  );

  // Lights
  const hemiLight = new THREE.HemisphereLight('#f0f9ff', '#5b8a72', 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff7e6', 1.65);
  sunLight.position.set(24, 42, 18);
  if (!isMobile) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 220;
    sunLight.shadow.camera.left = -45;
    sunLight.shadow.camera.right = 45;
    sunLight.shadow.camera.top = 45;
    sunLight.shadow.camera.bottom = -45;
  }
  scene.add(sunLight);

  // Sky dome & subtle horizon terrain
  const sky = buildSkyDome(isMobile);
  scene.add(sky);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({ color: '#8ab89b', roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -11;
  if (!isMobile) ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(320, 40, '#69997b', '#76a889');
  grid.position.set(0, -10.95, -60);
  scene.add(grid);

  const clouds = buildClouds(isMobile);
  scene.add(clouds);

  // Curved flight path through 5 gates ending on a landing pad
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 3.2, 22),     // t = 0.00 (Home)
      new THREE.Vector3(2.2, 4.1, 8),    // Gate 1 (~0.08)
      new THREE.Vector3(4.8, 5.0, -5),   // Station 1 (About + Objectives)
      new THREE.Vector3(7.4, 6.2, -19),  // Gate 2 (~0.24)
      new THREE.Vector3(5.6, 7.0, -32),  // Station 2 (Event Details)
      new THREE.Vector3(0.8, 5.8, -47),  // Gate 3 (~0.40)
      new THREE.Vector3(-4.2, 4.8, -60), // Station 3 (Prizes)
      new THREE.Vector3(-7.4, 6.3, -75), // Gate 4 (~0.56)
      new THREE.Vector3(-4.8, 7.2, -88), // Station 4 (Guidelines)
      new THREE.Vector3(0.4, 5.3, -103), // Gate 5 (~0.72)
      new THREE.Vector3(2.8, 3.6, -116), // Station 5 (Team)
      new THREE.Vector3(1.2, 0.8, -129), // Final descent
      new THREE.Vector3(0, -2.5, -138)   // t = 1.00 (Landing Pad / Register)
    ],
    false,
    'catmullrom',
    0.45
  );

  // Subtle curved path guide line
  const pathPoints = curve.getPoints(isMobile ? 80 : 160);
  const pathLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pathPoints),
    new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })
  );
  scene.add(pathLine);

  // 5 Gates
  const gates = GATE_TS.map((t, i) => {
    const gate = buildGate(i, !isMobile);
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    gate.position.copy(pos);
    gate.lookAt(pos.clone().add(tangent));
    scene.add(gate);
    return gate;
  });

  // Landing pad at end of curve
  const padEnd = curve.getPointAt(1);
  const landingPad = buildLandingPad(padEnd, !isMobile);
  scene.add(landingPad);

  // Drone
  const drone = buildPlaceholderDrone(!isMobile);
  scene.add(drone.root);

  // Runtime state
  const state = {
    progress: 0,
    pointerX: 0,
    pointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0
  };

  const posVec = new THREE.Vector3();
  const tanVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const camPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const prevTan = new THREE.Vector3();

  function setPointer(nx, ny) {
    state.pointerX = nx;
    state.pointerY = ny;
  }

  function setProgress(t) {
    state.progress = THREE.MathUtils.clamp(t, 0, 1);
  }

  function resize() {
    isMobile = window.matchMedia('(max-width: 768px)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.fov = isMobile ? 58 : 48;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  function update(elapsed, delta) {
    const t = state.progress;

    // Spin propellers (slow smoothly after landing on pad)
    const landedFactor = THREE.MathUtils.smoothstep(t, 0.96, 1.0);
    const propSpeed = THREE.MathUtils.lerp(24, 3.2, landedFactor);
    drone.propellers.forEach((prop) => {
      prop.rotation.y += prop.userData.spinDir * propSpeed * delta;
    });

    // Curve position & tangent
    curve.getPointAt(t, posVec);
    curve.getTangentAt(t, tanVec).normalize();

    const prevT = Math.max(0, t - 0.01);
    curve.getTangentAt(prevT, prevTan).normalize();

    // Vertical hover bobbing (stops when resting on landing pad)
    const hoverAmp = (1 - landedFactor) * 0.14;
    const hoverY = Math.sin(elapsed * 2.5) * hoverAmp;

    drone.root.position.set(posVec.x, posVec.y + hoverY, posVec.z);

    // Base orientation facing forward along curve tangent
    const lookAhead = posVec.clone().add(tanVec);
    drone.root.lookAt(lookAhead);

    // Smooth pointer lerp for Home cursor tilt
    state.smoothPointerX = THREE.MathUtils.lerp(state.smoothPointerX, state.pointerX, 0.08);
    state.smoothPointerY = THREE.MathUtils.lerp(state.smoothPointerY, state.pointerY, 0.08);

    const homeTiltWeight = 1 - THREE.MathUtils.smoothstep(t, 0.01, 0.07);
    const bankAmount = (tanVec.x - prevTan.x) * 4.5;

    // Apply cursor tilt at Home + subtle curve banking in flight
    const pitchTilt =
      homeTiltWeight * state.smoothPointerY * 0.28 + (1 - landedFactor) * -0.06;
    const rollTilt =
      homeTiltWeight * -state.smoothPointerX * 0.34 - THREE.MathUtils.clamp(bankAmount, -0.35, 0.35);
    const yawTilt = homeTiltWeight * -state.smoothPointerX * 0.22;

    drone.root.rotateY(yawTilt);
    drone.root.rotateX(pitchTilt);
    drone.root.rotateZ(rollTilt);

    // Pulse nearby gate ring
    gates.forEach((gate, i) => {
      const dist = Math.abs(t - GATE_TS[i]);
      const glow = 1 - THREE.MathUtils.smoothstep(dist, 0.01, 0.09);
      gate.userData.ringMat.emissiveIntensity = 0.65 + glow * 1.45;
    });

    // Camera framing so the drone stays beside the left panel (desktop) or above the bottom panel (mobile)
    rightVec.crossVectors(tanVec, upVec).normalize();

    if (isMobile) {
      camPos
        .copy(posVec)
        .addScaledVector(tanVec, -6.2)
        .addScaledVector(upVec, 1.85)
        .addScaledVector(rightVec, 0.65);

      lookTarget
        .copy(posVec)
        .addScaledVector(tanVec, 1.4)
        .addScaledVector(upVec, -1.25);
    } else {
      camPos
        .copy(posVec)
        .addScaledVector(tanVec, -6.3)
        .addScaledVector(upVec, 1.65)
        .addScaledVector(rightVec, 0.85);

      // Looking left of the drone places the drone cleanly on the right side beside the panel
      lookTarget
        .copy(posVec)
        .addScaledVector(tanVec, 1.8)
        .addScaledVector(rightVec, -2.35)
        .addScaledVector(upVec, 0.08);
    }

    camera.position.copy(camPos);
    camera.lookAt(lookTarget);

    // Keep sky dome centered on camera
    sky.position.copy(camera.position);

    renderer.render(scene, camera);
  }

  return {
    setPointer,
    setProgress,
    resize,
    update
  };
}
