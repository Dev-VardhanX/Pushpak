import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const GATE_TS = [0.055, 0.105, 0.215, 0.265, 0.375, 0.425, 0.535, 0.585, 0.695, 0.745, 0.87, 0.93];
export const STATION_TS = [0.0, 0.16, 0.32, 0.48, 0.64, 0.8, 1.0];

const MAX_ROLL_RAD = THREE.MathUtils.degToRad(24);
const MAX_PITCH_RAD = THREE.MathUtils.degToRad(12);

function buildPbrGrassField(curve, isMobile, maxAniso) {
  const group = new THREE.Group();
  const groundY = -11.5;

  const texLoader = new THREE.TextureLoader();
  const loadTex = (url, isColor) => {
    const tex = texLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(84, 84);
    tex.anisotropy = isMobile ? 2 : Math.min(8, maxAniso);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const diffMap = loadTex('/textures/grass_diff.jpg', true);
  const norMap = loadTex('/textures/grass_nor.jpg', false);
  const roughMap = loadTex('/textures/grass_rough.jpg', false);

  const grassMat = new THREE.MeshStandardMaterial({
    map: diffMap,
    normalMap: norMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: roughMap,
    roughness: 0.9,
    metalness: 0.02,
    color: new THREE.Color('#7c8478'),
    transparent: true
  });

  grassMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvGroundWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWorldPos;')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        vec2 relGround = (vGroundWorldPos.xz - vec2(0.0, -310.0)) * vec2(1.45, 0.72);
        float distFromCourse = length(relGround);
        float edgeFade = 1.0 - smoothstep(260.0, 440.0, distFromCourse);
        gl_FragColor.a *= edgeFade;`
      );
  };

  const grassPlane = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), grassMat);
  grassPlane.rotation.x = -Math.PI / 2;
  grassPlane.position.set(0, groundY, -310);
  group.add(grassPlane);

  const guidePts = [];
  const samples = isMobile ? 110 : 180;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < samples; i += 2) {
    const pt = curve.getPointAt(i / samples);
    const ptN = curve.getPointAt((i + 1) / samples);
    const tan = curve.getTangentAt(i / samples);
    const flatTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatTan, up).normalize();

    const pL = new THREE.Vector3(pt.x, groundY + 0.04, pt.z).addScaledVector(right, -4.3);
    const pR = new THREE.Vector3(pt.x, groundY + 0.04, pt.z).addScaledVector(right, 4.3);
    const pLN = new THREE.Vector3(ptN.x, groundY + 0.04, ptN.z).addScaledVector(right, -4.3);
    const pRN = new THREE.Vector3(ptN.x, groundY + 0.04, ptN.z).addScaledVector(right, 4.3);
    guidePts.push(pL, pLN, pR, pRN);
  }
  const guideLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(guidePts),
    new THREE.LineBasicMaterial({ color: '#e4e4e7', transparent: true, opacity: 0.25 })
  );
  group.add(guideLines);

  return { group, groundY };
}

function createGlowSpriteTexture(innerColor, outerColor) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRacingGate(index, pos, groundY, haloTex) {
  const gate = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1b1d24',
    roughness: 0.28,
    metalness: 0.8
  });

  const accentHex = index % 2 === 0 ? '#ffffff' : '#d4d4d8';
  const baseColor = new THREE.Color(accentHex);
  const ledMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: 1.35,
    roughness: 0.18
  });

  const outerArch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.13, 14, 56), frameMat);
  const innerStrip = new THREE.Mesh(new THREE.TorusGeometry(4.06, 0.08, 12, 56), ledMat);

  const haloMat = new THREE.MeshBasicMaterial({
    color: baseColor,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(3.82, 4.36, 56), haloMat);
  gate.add(outerArch, innerStrip, haloRing);

  [-4.2, 4.2].forEach((x) => {
    const h = pos.y - groundY;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, h, 10), frameMat);
    post.position.set(x, -h * 0.5, 0);
    gate.add(post);

    const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.25, 12), frameMat);
    baseCollar.position.set(x, -h + 0.12, 0);
    gate.add(baseCollar);

    const baseGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: baseColor,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    baseGlow.position.set(x, -h + 0.28, 0);
    baseGlow.scale.set(1.3, 1.3, 1);
    gate.add(baseGlow);
  });

  gate.userData = {
    index,
    innerStrip,
    haloRing,
    haloMat,
    ledMat,
    baseColor,
    pulseStrength: 0
  };
  return gate;
}

function buildLandingPad(pos) {
  const pad = new THREE.Group();
  pad.position.set(pos.x, pos.y - 0.34, pos.z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 5.5, 0.5, 32),
    new THREE.MeshStandardMaterial({ color: '#1a1b20', roughness: 0.42, metalness: 0.58 })
  );
  base.position.y = -0.25;
  pad.add(base);

  const outerTrim = new THREE.Mesh(
    new THREE.TorusGeometry(4.0, 0.065, 10, 48),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffffff',
      emissiveIntensity: 0.78,
      roughness: 0.3
    })
  );
  outerTrim.rotation.x = Math.PI / 2;
  outerTrim.position.y = 0.03;
  pad.add(outerTrim);

  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.85, 32),
    new THREE.MeshStandardMaterial({ color: '#1c1d22', roughness: 0.68, metalness: 0.18 })
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.01;
  pad.add(innerDisc);

  const hMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#a1a1aa',
    emissiveIntensity: 0.48,
    roughness: 0.45
  });
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 2.3), hMat);
  leftBar.position.set(-0.82, 0.025, 0);
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 2.3), hMat);
  rightBar.position.set(0.82, 0.025, 0);
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.03, 0.32), hMat);
  crossBar.position.set(0, 0.025, 0);
  pad.add(leftBar, rightBar, crossBar);

  return pad;
}

function prepareLoadedDrone(gltf, primaryGlowTex, secondaryGlowTex) {
  const model = gltf.scene;
  const rotors = [];
  const rotorDirs = {
    Rotor_FL: 1,
    Rotor_FR: -1,
    Rotor_BL: -1,
    Rotor_BR: 1
  };

  const hubMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#ffffff',
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.4
  });
  const blurMat = new THREE.MeshBasicMaterial({
    color: '#e4e4e7',
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  model.traverse((obj) => {
    if (!obj.isMesh) return;

    if (obj.material) {
      obj.material = obj.material.clone();
      obj.material.color.set('#7a8294');
      obj.material.roughness = 0.28;
      obj.material.metalness = 0.76;
    }

    if (obj.name.startsWith('Rotor_')) {
      obj.geometry.computeBoundingBox();
      const center = new THREE.Vector3();
      obj.geometry.boundingBox.getCenter(center);
      obj.geometry.translate(-center.x, -center.y, -center.z);
      obj.position.add(center);
      obj.userData.spinDir = rotorDirs[obj.name] ?? 1;

      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.014, 12), hubMat);
      hubCap.position.y = 0.004;
      obj.add(hubCap);

      const hubGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: primaryGlowTex,
          color: '#ffffff',
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      hubGlow.position.y = 0.012;
      hubGlow.scale.set(0.11, 0.11, 1);
      obj.add(hubGlow);

      const blurRing = new THREE.Mesh(new THREE.RingGeometry(0.032, 0.132, 24), blurMat);
      blurRing.rotation.x = -Math.PI / 2;
      blurRing.position.y = 0.001;
      obj.add(blurRing);

      rotors.push(obj);
    }
  });

  model.scale.setScalar(2.85);
  model.updateMatrixWorld(true);

  const fullBox = new THREE.Box3().setFromObject(model);
  const modelCenter = new THREE.Vector3();
  fullBox.getCenter(modelCenter);
  model.position.sub(modelCenter);

  const container = new THREE.Group();
  container.add(model);

  const accentLedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#ffffff',
    emissiveIntensity: 2.2
  });
  [-0.22, 0.22].forEach((x) => {
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.16), accentLedMat);
    ledStrip.position.set(x, -0.02, 0.18);
    container.add(ledStrip);

    const cheekGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: secondaryGlowTex,
        color: '#ffffff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    cheekGlow.position.set(x, -0.02, 0.22);
    cheekGlow.scale.set(0.36, 0.36, 1);
    container.add(cheekGlow);
  });

  return { container, rotors, blurMat };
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
  renderer.toneMappingExposure = 0.98;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2d313a');
  scene.backgroundBlurriness = 0.025;
  scene.backgroundIntensity = 0.88;
  scene.environmentIntensity = 1.25;

  const rgbeLoader = new RGBELoader();
  rgbeLoader.load(
    '/env/autumn_park_2k.hdr',
    (hdrTex) => {
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      scene.background = hdrTex;
      scene.environment = hdrTex;
      scene.backgroundRotation.y = Math.PI * 0.65;
      scene.environmentRotation.y = Math.PI * 0.65;
    },
    undefined,
    (err) => {
      console.error('Failed to load /env/autumn_park_2k.hdr', err);
    }
  );

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 58 : 48,
    window.innerWidth / window.innerHeight,
    0.1,
    1200
  );

  const hemiLight = new THREE.HemisphereLight('#e4e4e7', '#52525b', 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#ffffff', 1.65);
  sunLight.position.set(24, 24, -65);
  scene.add(sunLight);

  const cameraFillLight = new THREE.PointLight('#ffffff', 1.65, 24, 1.3);
  scene.add(cameraFillLight);

  const droneRoot = new THREE.Group();
  scene.add(droneRoot);

  const droneRimLight = new THREE.DirectionalLight('#ffffff', 1.75);
  droneRimLight.target = droneRoot;
  scene.add(droneRimLight);

  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 3.6, 40),
      new THREE.Vector3(14, 6.4, -18),
      new THREE.Vector3(30, 9.8, -78),
      new THREE.Vector3(24, 13.4, -142),
      new THREE.Vector3(2, 10.6, -206),
      new THREE.Vector3(-24, 7.2, -268),
      new THREE.Vector3(-34, 11.4, -332),
      new THREE.Vector3(-14, 15.2, -396),
      new THREE.Vector3(20, 12.6, -460),
      new THREE.Vector3(28, 7.6, -522),
      new THREE.Vector3(10, 4.4, -580),
      new THREE.Vector3(-2, 1.4, -626),
      new THREE.Vector3(0, -2.5, -660)
    ],
    false,
    'catmullrom',
    0.48
  );

  const { group: grassField, groundY } = buildPbrGrassField(
    curve,
    isMobile,
    renderer.capabilities.getMaxAnisotropy()
  );
  scene.add(grassField);

  const padEnd = curve.getPointAt(1);
  scene.add(buildLandingPad(padEnd));

  const primaryGlowTex = createGlowSpriteTexture('rgba(255,255,255,0.95)', 'rgba(212,212,216,0.45)');
  const secondaryGlowTex = createGlowSpriteTexture('rgba(255,255,255,0.95)', 'rgba(161,161,170,0.45)');

  const gates = GATE_TS.map((t, i) => {
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const gate = buildRacingGate(i, pos, groundY, i % 2 === 0 ? primaryGlowTex : secondaryGlowTex);
    gate.position.copy(pos);
    gate.lookAt(pos.clone().add(tangent));
    scene.add(gate);
    return gate;
  });

  let rotors = [];
  let rotorBlurMat = null;
  const loader = new GLTFLoader();
  loader.load(
    '/models/drone.glb',
    (gltf) => {
      const prepared = prepareLoadedDrone(gltf, primaryGlowTex, secondaryGlowTex);
      rotors = prepared.rotors;
      rotorBlurMat = prepared.blurMat;
      droneRoot.add(prepared.container);
    },
    undefined,
    (err) => {
      console.error('Failed to load /models/drone.glb', err);
      if (onModelError) onModelError(err);
    }
  );

  const state = {
    targetProgress: 0,
    smoothProgress: 0,
    prevSmoothProgress: 0,
    smoothSpeed: 0,
    smoothBank: 0,
    smoothPitch: 0,
    pointerX: 0,
    pointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
    camInitialized: false,
    altitude: 3.4 - groundY
  };

  const posVec = new THREE.Vector3();
  const tanVec = new THREE.Vector3();
  const prevTan = new THREE.Vector3();
  const nextTan = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const desiredCamPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const currentLook = new THREE.Vector3();
  const turnCross = new THREE.Vector3();
  const pulseFlashColor = new THREE.Color('#ffffff');
  const workingColor = new THREE.Color();

  function setPointer(nx, ny) {
    state.pointerX = nx;
    state.pointerY = ny;
  }

  function setProgress(t) {
    state.targetProgress = THREE.MathUtils.clamp(t, 0, 1);
  }

  function getAltitude() {
    return Math.max(0, state.altitude);
  }

  function resize() {
    isMobile = window.matchMedia('(max-width: 768px)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.fov = isMobile ? 58 : 48;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  function update(elapsed, delta) {
    const prevT = state.smoothProgress;
    state.smoothProgress = THREE.MathUtils.damp(state.smoothProgress, state.targetProgress, 4.4, delta);
    const t = state.smoothProgress;

    GATE_TS.forEach((gt, i) => {
      if ((prevT < gt && t >= gt) || (prevT > gt && t <= gt)) {
        gates[i].userData.pulseStrength = 1.0;
      }
    });

    const landedFactor = THREE.MathUtils.smoothstep(t, 0.96, 1.0);

    const propSpeed = THREE.MathUtils.lerp(28, 3.6, landedFactor);
    rotors.forEach((rotor) => {
      rotor.rotation.y += rotor.userData.spinDir * propSpeed * delta;
    });
    if (rotorBlurMat) {
      rotorBlurMat.opacity = THREE.MathUtils.lerp(0.18, 0.03, landedFactor);
    }

    curve.getPointAt(t, posVec);
    curve.getTangentAt(t, tanVec).normalize();

    state.altitude = posVec.y - groundY;

    const tBack = Math.max(0, t - 0.015);
    const tFwd = Math.min(1, t + 0.015);
    curve.getTangentAt(tBack, prevTan).normalize();
    curve.getTangentAt(tFwd, nextTan).normalize();

    const rawVelocity = (t - state.prevSmoothProgress) / Math.max(delta, 0.008);
    state.prevSmoothProgress = t;
    state.smoothSpeed = THREE.MathUtils.damp(
      state.smoothSpeed,
      THREE.MathUtils.clamp(rawVelocity, -1.5, 1.5),
      9.0,
      delta
    );

    turnCross.crossVectors(prevTan, nextTan);
    const signedTurn = turnCross.y;
    const motionMagnitude = Math.min(1, Math.abs(state.smoothSpeed) * 2.2 + 0.25);
    const targetBank = THREE.MathUtils.clamp(-signedTurn * 8.5 * motionMagnitude, -MAX_ROLL_RAD, MAX_ROLL_RAD);
    state.smoothBank = THREE.MathUtils.damp(state.smoothBank, targetBank, 7.0, delta);

    const hoverAmp = (1 - landedFactor) * 0.025;
    const hoverY = (Math.sin(elapsed * 2.4) * 0.7 + Math.sin(elapsed * 4.1) * 0.3) * hoverAmp;

    droneRoot.position.set(posVec.x, posVec.y + hoverY, posVec.z);
    droneRoot.lookAt(posVec.clone().add(tanVec));

    state.smoothPointerX = THREE.MathUtils.damp(state.smoothPointerX, state.pointerX, 6.0, delta);
    state.smoothPointerY = THREE.MathUtils.damp(state.smoothPointerY, state.pointerY, 6.0, delta);
    const homeTiltWeight = 1 - THREE.MathUtils.smoothstep(t, 0.01, 0.07);

    const targetPitch =
      Math.abs(state.smoothSpeed) * 0.14 * (1 - landedFactor) +
      (1 - landedFactor) * 0.04 +
      homeTiltWeight * state.smoothPointerY * 0.12;
    state.smoothPitch = THREE.MathUtils.damp(state.smoothPitch, targetPitch, 8.0, delta);

    const finalPitch = THREE.MathUtils.clamp(state.smoothPitch, -MAX_PITCH_RAD, MAX_PITCH_RAD);
    const finalRoll = THREE.MathUtils.clamp(
      state.smoothBank + homeTiltWeight * -state.smoothPointerX * 0.22,
      -MAX_ROLL_RAD,
      MAX_ROLL_RAD
    );

    droneRoot.rotateX(finalPitch);
    droneRoot.rotateZ(finalRoll);

    gates.forEach((gate, i) => {
      const ud = gate.userData;
      ud.pulseStrength = Math.max(0, ud.pulseStrength - delta * 1.9);

      const dist = Math.abs(t - GATE_TS[i]);
      const prox = 1 - THREE.MathUtils.smoothstep(dist, 0.01, 0.08);
      const pulseWave = Math.sin(ud.pulseStrength * Math.PI);

      const scaleBoost = 1 + pulseWave * 0.05;
      ud.innerStrip.scale.setScalar(scaleBoost);
      ud.haloRing.scale.setScalar(scaleBoost);
      ud.haloMat.opacity = 0.26 + prox * 0.2 + pulseWave * 0.42;
      ud.ledMat.emissiveIntensity = 1.25 + prox * 0.6 + pulseWave * 1.2;
      workingColor.copy(ud.baseColor).lerp(pulseFlashColor, pulseWave * 0.4);
      ud.ledMat.emissive.copy(workingColor);
    });

    rightVec.crossVectors(tanVec, upVec).normalize();

    const homeFraming = 1 - THREE.MathUtils.smoothstep(t, 0.01, 0.07);

    if (isMobile) {
      desiredCamPos
        .copy(posVec)
        .addScaledVector(tanVec, -5.6)
        .addScaledVector(upVec, THREE.MathUtils.lerp(1.4, 1.9, homeFraming))
        .addScaledVector(rightVec, -0.08);

      desiredLook
        .copy(posVec)
        .addScaledVector(tanVec, 4.4)
        .addScaledVector(upVec, THREE.MathUtils.lerp(0.1, 0.9, homeFraming));
    } else {
      desiredCamPos
        .copy(posVec)
        .addScaledVector(tanVec, THREE.MathUtils.lerp(-4.8, -5.1, homeFraming))
        .addScaledVector(upVec, THREE.MathUtils.lerp(1.2, 1.65, homeFraming))
        .addScaledVector(rightVec, THREE.MathUtils.lerp(-0.18, 0.0, homeFraming));

      desiredLook
        .copy(posVec)
        .addScaledVector(tanVec, 5.2)
        .addScaledVector(rightVec, THREE.MathUtils.lerp(-0.18, 0.0, homeFraming))
        .addScaledVector(upVec, THREE.MathUtils.lerp(-0.08, 0.88, homeFraming));
    }

    if (!state.camInitialized) {
      camera.position.copy(desiredCamPos);
      currentLook.copy(desiredLook);
      state.camInitialized = true;
    } else {
      const camAlpha = 1 - Math.exp(-9.5 * delta);
      camera.position.lerp(desiredCamPos, camAlpha);
      currentLook.lerp(desiredLook, camAlpha);
    }
    camera.lookAt(currentLook);

    cameraFillLight.position.copy(camera.position).addScaledVector(upVec, 0.35);
    droneRimLight.position
      .copy(posVec)
      .addScaledVector(tanVec, -4.5)
      .addScaledVector(upVec, 5.2);

    renderer.render(scene, camera);
  }

  return {
    setPointer,
    setProgress,
    getAltitude,
    resize,
    update
  };
}
