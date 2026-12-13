import * as THREE from 'three';
import { createCharacter, applyFace, applyPose, type CastId, type CharacterRig } from './character';
import { createRoom, type Room } from './room';
import type { Language } from '../lib/dialogue';
import {
  createBackpack,
  createDeskMat,
  createNote,
  createPhone,
  createShoeBox,
  createSneaker,
  createTablet,
  createWallet,
  createWaterBottle,
  type PropSet,
} from './props';
import {
  applyPropState,
  continuityAt,
  evaluateFrame,
  type FrameDirection,
  type RigMap,
} from './animation';
import {
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FPS,
  LAST_FRAME,
  clamp,
  smooth,
  PREVIEW_ASPECT,
  SHOTS,
} from '../lib/timeline';

export type StageApi = {
  setFrame: (frame: number, render?: boolean) => FrameDirection;
  renderFrame: (frame: number) => void;
  captureFrame: (frame: number, width?: number, height?: number) => string;
  current: () => FrameDirection;
  continuity: () => ReturnType<typeof continuityAt>;
  setLanguage: (language: Language) => void;
  resize: () => void;
  dispose: () => void;
  spec: {
    fps: number;
    frames: number;
    aspect: number;
    width: number;
    height: number;
    shots: number;
  };
};

type StageOptions = {
  container: HTMLElement;
  onReady?: (api: StageApi) => void;
  previewPixelRatio?: number;
  language?: Language;
};

function createShadowBlob() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(7,4,3,.56)');
  grad.addColorStop(0.4, 'rgba(7,4,3,.28)');
  grad.addColorStop(1, 'rgba(7,4,3,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  mesh.renderOrder = 2;
  return mesh;
}

const POLL_START_FRAME = 1290; // 43.0 seconds in the 47-second short
const POLL_FADE_FRAMES = 18;

function createPollTexture(language: Language): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 400;
  const g = canvas.getContext('2d')!;
  const roundedRect = (x: number, y: number, width: number, height: number, radius: number) => {
    const r = Math.min(radius, width / 2, height / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + width - r, y);
    g.quadraticCurveTo(x + width, y, x + width, y + r);
    g.lineTo(x + width, y + height - r);
    g.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    g.lineTo(x + r, y + height);
    g.quadraticCurveTo(x, y + height, x, y + height - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  };

  const background = g.createLinearGradient(0, 0, 1024, 400);
  background.addColorStop(0, 'rgba(19, 15, 12, 0.96)');
  background.addColorStop(1, 'rgba(30, 21, 14, 0.94)');
  roundedRect(8, 8, 1008, 384, 28);
  g.fillStyle = background;
  g.fill();
  g.strokeStyle = 'rgba(231, 178, 110, 0.62)';
  g.lineWidth = 2;
  g.stroke();
  roundedRect(34, 36, 7, 328, 4);
  g.fillStyle = '#dfaa6f';
  g.fill();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(231, 178, 110, 0.94)';
  g.font = '700 25px system-ui, sans-serif';
  g.fillText(language === 'english' ? 'QUICK POLL' : 'POLL', 512, 76);

  g.fillStyle = '#f5eee3';
  g.font = '600 50px system-ui, sans-serif';
  g.fillText(language === 'english' ? 'Did Leo do the right thing?' : 'Leo ne sahi kiya ya nahi?', 512, 145);

  const choices = language === 'english' ? ['YES', 'NO'] : ['HAAN', 'NAHI'];
  const choiceBoxes: Array<[number, string]> = [[194, choices[0]], [544, choices[1]]];
  for (const [x, label] of choiceBoxes) {
    roundedRect(x, 194, 286, 66, 18);
    g.fillStyle = 'rgba(255, 242, 222, 0.075)';
    g.fill();
    g.strokeStyle = 'rgba(231, 178, 110, 0.38)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#f0dfc8';
    g.font = '700 31px system-ui, sans-serif';
    g.fillText(label, x + 143, 227);
  }

  g.fillStyle = 'rgba(245, 238, 227, 0.82)';
  g.font = '500 29px system-ui, sans-serif';
  g.fillText(language === 'english' ? 'Tell us in the comments.' : 'Comments mein batao.', 512, 325);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildProps(language: Language): PropSet {
  const indian = language === 'hinglish';
  return {
    tablet: createTablet(language),
    amanPhone: createPhone('wifi', language),
    leoPhone: createPhone('offer', language),
    notes: {
      n500a: createNote(indian ? 500 : 50, language),
      n500b: createNote(indian ? 500 : 50, language),
      n200: createNote(indian ? 200 : 10, language),
      n100: createNote(indian ? 100 : 5, language),
    },
    sneakers: {
      left: createSneaker('L'),
      right: createSneaker('R'),
    },
    shoeBox: createShoeBox(language),
    rohitWallet: createWallet('#52392a', 'rohit', language),
    leoWallet: createWallet('#292b2b', 'leo', language),
    backpack: createBackpack(),
    mat: createDeskMat(),
    bottle: createWaterBottle(),
  };
}

export function createShortStage({ container, onReady, previewPixelRatio, language = 'hinglish' }: StageOptions): StageApi {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#130e0a');
  scene.fog = new THREE.FogExp2('#1b120d', 0.085);

  const camera = new THREE.PerspectiveCamera(40, PREVIEW_ASPECT, 0.035, 40);
  camera.position.set(0.5, 1.2, 1.6);
  const pollMaterial = new THREE.MeshBasicMaterial({
    map: createPollTexture(language),
    color: '#ffffff',
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const pollCard = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.32), pollMaterial);
  pollCard.name = 'final-comment-poll';
  pollCard.position.set(0, 0.6, -1.55);
  pollCard.renderOrder = 10000;
  pollCard.visible = false;
  camera.add(pollCard);
  scene.add(camera);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor('#130e0a', 1);
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.outline = 'none';
  canvas.tabIndex = 0;
  container.appendChild(canvas);

  const room: Room = createRoom(language);
  scene.add(room.group);

  const props = buildProps(language);
  scene.add(
    props.tablet.group,
    props.amanPhone.group,
    props.leoPhone.group,
    props.notes.n500a,
    props.notes.n500b,
    props.notes.n200,
    props.notes.n100,
    props.sneakers.left.group,
    props.sneakers.right.group,
    props.shoeBox,
    props.rohitWallet,
    props.leoWallet,
    props.backpack,
    props.mat,
    props.bottle,
  );

  const leo = createCharacter('leo');
  const aman = createCharacter('aman');
  const rohit = createCharacter('rohit');
  scene.add(leo.root, aman.root, rohit.root);
  const rigs: RigMap = { leo, aman, rohit } as unknown as RigMap;

  const characterShadows = {
    leo: createShadowBlob(),
    aman: createShadowBlob(),
    rohit: createShadowBlob(),
  };
  Object.values(characterShadows).forEach((s) => scene.add(s));

  // Warm key from camera-left, soft cool window fill, and the desk lamp's bounce.
  const hemi = new THREE.HemisphereLight('#93a7c2', '#3a261a', 0.62);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight('#b09a86', 0.18);
  scene.add(ambient);
  const key = new THREE.DirectionalLight('#ffd2a6', 2.15);
  key.position.set(-2.2, 3.25, 2.7);
  key.target.position.set(0.05, 0.85, -0.55);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 9;
  key.shadow.camera.left = -3.2;
  key.shadow.camera.right = 3.2;
  key.shadow.camera.top = 3.2;
  key.shadow.camera.bottom = -3.2;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.024;
  key.shadow.radius = 3;
  scene.add(key, key.target);

  const windowFill = new THREE.DirectionalLight('#86a7ca', 1.45);
  windowFill.position.set(-2.4, 2.25, -2.25);
  windowFill.target.position.set(0.2, 1.1, 0.1);
  scene.add(windowFill, windowFill.target);

  const bounce = new THREE.PointLight('#ff9a63', 3.2, 4.5, 2);
  bounce.position.set(0.7, 0.55, 1.25);
  scene.add(bounce);

  const lamp = new THREE.PointLight('#ffbe82', 8.5, 3.2, 2);
  lamp.position.copy(room.lampLightPosition);
  scene.add(lamp);
  const lampCone = new THREE.SpotLight('#ffa85b', 24, 3.0, 0.64, 0.85, 1.6);
  lampCone.position.copy(room.lampLightPosition);
  lampCone.target.position.set(1.25, 0.8, -0.4);
  scene.add(lampCone, lampCone.target);

  // Front fill keeps the eye sockets and prop faces legible in the warm key.
  const frontFill = new THREE.DirectionalLight('#ffd8b6', 0.72);
  frontFill.position.set(0.4, 1.65, 2.6);
  frontFill.target.position.set(0.05, 1.15, -0.5);
  scene.add(frontFill, frontFill.target);

  const coolRim = new THREE.DirectionalLight('#9db5d6', 0.55);
  coolRim.position.set(1.8, 1.7, -0.9);
  coolRim.target.position.set(0.1, 1.1, 0.2);
  scene.add(coolRim, coolRim.target);

  // slow dust, static geometry so every seek is identical
  const dustGeo = new THREE.BufferGeometry();
  const dustCount = 90;
  const dustPositions = new Float32Array(dustCount * 3);
  let seed = 11;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = 0; i < dustCount; i += 1) {
    dustPositions[i * 3] = -1.8 + rand() * 3.8;
    dustPositions[i * 3 + 1] = 0.25 + rand() * 2.2;
    dustPositions[i * 3 + 2] = -2.0 + rand() * 3.5;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: '#e2b678',
      size: 0.009,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  scene.add(dust);

  let currentLanguage: Language = language;
  let lastDirection = evaluateFrame(0, currentLanguage);

  const renderAtSize = (width: number, height: number) => {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  const applyDirection = (direction: FrameDirection) => {
    lastDirection = direction;
    pollCard.visible = direction.frame >= POLL_START_FRAME;
    pollMaterial.opacity = smooth(clamp((direction.frame - POLL_START_FRAME) / POLL_FADE_FRAMES));
    camera.position.set(...direction.camera.position);
    camera.fov = direction.camera.fov;
    camera.aspect = PREVIEW_ASPECT;
    camera.updateProjectionMatrix();
    camera.lookAt(new THREE.Vector3(...direction.camera.target));
    camera.updateMatrixWorld();

    (Object.keys(direction.actors) as CastId[]).forEach((id) => {
      const state = direction.actors[id];
      const rig = rigs[id];
      rig.root.visible = state.visible;
      rig.root.position.set(state.position[0], 0, state.position[2]);
      rig.root.rotation.y = state.yaw;
      applyPose(rig, state.pose);
      applyFace(rig, state.face);
      rig.root.updateMatrixWorld(true);
      const blob = characterShadows[id];
      const seated = id === 'rohit' || (state.pose.rootY ?? 0) < -0.2;
      blob.position.set(state.position[0], 0.014, state.position[2] + (seated ? 0.1 : 0));
      blob.scale.setScalar(seated ? 0.92 : 0.74);
      (blob.material as THREE.MeshBasicMaterial).opacity = seated ? 0.68 : 0.52;
      blob.visible = state.visible;
    });

    applyPropState(direction.actionFrame, direction, rigs, props, room, currentLanguage);
    scene.updateMatrixWorld(true);
    dust.rotation.y = direction.frame * 0.00015;
  };

  const setFrame = (frame: number, render = true) => {
    const direction = evaluateFrame(frame, currentLanguage);
    applyDirection(direction);
    if (render) renderer.render(scene, camera);
    return direction;
  };

  const api: StageApi = {
    setFrame,
    renderFrame: (frame: number) => setFrame(frame, true),
    captureFrame: (frame: number, width = EXPORT_WIDTH, height = EXPORT_HEIGHT) => {
      const prevWidth = container.clientWidth || 1;
      const prevHeight = container.clientHeight || 1;
      renderAtSize(width, height);
      const dir = evaluateFrame(frame, currentLanguage);
      applyDirection(dir);
      renderer.render(scene, camera);
      const data = canvas.toDataURL('image/png');
      renderer.setPixelRatio(previewPixelRatio ?? Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(prevWidth, prevHeight, false);
      camera.aspect = PREVIEW_ASPECT;
      camera.updateProjectionMatrix();
      applyDirection(lastDirection);
      renderer.render(scene, camera);
      return data;
    },
    current: () => lastDirection,
    continuity: () => continuityAt(lastDirection.actionFrame, currentLanguage),
    setLanguage: (nextLanguage) => {
      if (nextLanguage === currentLanguage) return;
      currentLanguage = nextLanguage;
      const previousPollTexture = pollMaterial.map;
      pollMaterial.map = createPollTexture(nextLanguage);
      pollMaterial.needsUpdate = true;
      previousPollTexture?.dispose();
      room.setLanguage(nextLanguage);
      props.amanPhone.setLanguage(nextLanguage);
      props.leoPhone.setLanguage(nextLanguage);
      props.tablet.setLanguage(nextLanguage);
      props.rohitWallet.setLanguage(nextLanguage);
      props.leoWallet.setLanguage(nextLanguage);
      props.shoeBox.setLanguage(nextLanguage);
      const indian = nextLanguage === 'hinglish';
      props.notes.n500a.setValue(indian ? 500 : 50, nextLanguage);
      props.notes.n500b.setValue(indian ? 500 : 50, nextLanguage);
      props.notes.n200.setValue(indian ? 200 : 10, nextLanguage);
      props.notes.n100.setValue(indian ? 100 : 5, nextLanguage);
      setFrame(lastDirection.frame);
    },
    resize: () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setPixelRatio(previewPixelRatio ?? Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, true);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    dispose: () => {
      observer.disconnect();
      renderer.dispose();
      pollMaterial.map?.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const mats = Array.isArray(object.material) ? object.material : [object.material];
          mats.forEach((m) => m.dispose());
        }
      });
      if (canvas.parentElement === container) container.removeChild(canvas);
    },
    spec: {
      fps: FPS,
      frames: LAST_FRAME + 1,
      aspect: PREVIEW_ASPECT,
      width: EXPORT_WIDTH,
      height: EXPORT_HEIGHT,
      shots: SHOTS.length,
    },
  };

  const observer = new ResizeObserver(() => api.resize());
  observer.observe(container);
  api.resize();

  const params = new URLSearchParams(window.location.search);
  const startParam = Number(params.get('frame') || 0);
  const initial = Number.isFinite(startParam) ? Math.max(0, Math.min(LAST_FRAME, Math.floor(startParam))) : 0;
  setFrame(initial);
  onReady?.(api);

  // Documented manual frame-evaluation entry point for local 1440×2560 capture.
  (window as unknown as Record<string, unknown>).__THE_300_WIFI_BILL__ = {
    spec: {
      fps: FPS,
      totalFrames: LAST_FRAME + 1,
      frames: `0–${LAST_FRAME}`,
      aspect: '9:16',
      exportWidth: EXPORT_WIDTH,
      exportHeight: EXPORT_HEIGHT,
      shots: SHOTS,
    },
    setFrame: (frame: number) => api.setFrame(frame),
    renderFrame: (frame: number) => api.renderFrame(frame),
    setLanguage: (nextLanguage: Language) => api.setLanguage(nextLanguage),
    evaluateFrame: (frame: number) => evaluateFrame(frame, currentLanguage),
    captureFrame: (frame: number, width?: number, height?: number) => api.captureFrame(frame, width, height),
    continuityAt: (frame: number) => continuityAt(frame, currentLanguage),
    dispose: api.dispose,
    debug: { scene, camera, renderer, room, props, rigs, THREE },
  };

  return api;
}

export type { CharacterRig };
