import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SoundEngine } from './audio';
import { buildCabin, type CabinAssembly, type FloatingProp } from './cabinBuilder';
import {
  CHAOS_COPY,
  FAULT_COPY,
  UI_COPY,
  loadLanguage,
  saveLanguage,
} from './i18n';
import {
  STICKER_CATALOG,
  createSeededRng,
  getDailyChallengeInfo,
  loadProfile,
  markTutorialCompleted,
  recordRunProgression,
} from './progression';
import { saveRankingEntry } from './ranking';
import { computeEmployeeRank, pickRobotQuip, type QuipEvent } from './robotQuips';
import { createStickerTexture, drawBulkheadDisplay } from './textures';
import {
  CHAOS_META,
  type ActiveChaosEvent,
  type ActiveFaultSummary,
  type CameraMode,
  type ChaosEventKind,
  type CustomGlbInfo,
  type EmployeeRank,
  type FaultKind,
  type GameModeKind,
  type GamePhase,
  type GameSnapshot,
  type Language,
  type OffscreenFaultHint,
  type RobotQuip,
  type ScorePopup,
  type ShiftDuration,
} from './types';

interface FaultRuntime {
  kind: FaultKind;
  active: boolean;
  severity: number; // 0..1 grows over time
  progress: number; // 0..1 repair progress
  coverOpen: boolean; // used by breaker
  sparkTimer: number;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  kind: 'spark' | 'steam' | 'mint' | 'coffee';
}

interface ControllerRig {
  grip: THREE.Group;
  ray: THREE.XRTargetRaySpace;
  line: THREE.Line;
  lineMat: THREE.LineBasicMaterial;
  cursor: THREE.Mesh;
  cursorMat: THREE.MeshBasicMaterial;
  fingerGroup: THREE.Group;
  inputSource: XRInputSource | null;
  active: boolean;
  selecting: boolean;
  heldProp: FloatingProp | null;
  activeStation: FaultKind | null;
  lastPos: THREE.Vector3;
  vel: THREE.Vector3;
  hoveredKey: string | null;
}

// Pre-allocated math helpers (Zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _dummy = new THREE.Object3D();

const CABIN_BOUNDS = {
  minX: -2.18,
  maxX: 2.18,
  minY: 0.25,
  maxY: 2.52,
  minZ: -1.85,
  maxZ: 1.45,
};

const STATION_ORDER: FaultKind[] = ['leak', 'fuse', 'valve', 'breaker'];
const STATION_ANGLES: Record<FaultKind, { yaw: number; pitch: number }> = {
  leak: { yaw: 0.56, pitch: -0.02 },
  fuse: { yaw: 0.58, pitch: -0.22 },
  valve: { yaw: -0.56, pitch: -0.02 },
  breaker: { yaw: -0.58, pitch: -0.22 },
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CabinaGameEngine {
  private readonly container: HTMLElement;
  private readonly onSnapshot: (snap: GameSnapshot) => void;
  private readonly onRankingSaved: (isNewRecord: boolean) => void;
  private readonly onProfileUpdated?: () => void;
  private readonly onGlbChange: (info: CustomGlbInfo | null, error: string | null) => void;
  private readonly onContextLost: (lost: boolean) => void;

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraRig: THREE.Group;
  private readonly cabin: CabinAssembly;
  private readonly sound = new SoundEngine();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly heldKeys = new Set<string>();

  // Pooled particle InstancedMesh
  private readonly particleCount = 120;
  private readonly particles: Particle[] = [];
  private readonly particleMesh: THREE.InstancedMesh;

  // Dynamic lights (dimmed during Blackout chaos, plus camera headlamp)
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly headlamp: THREE.SpotLight;
  private readonly headlampTarget: THREE.Object3D;

  // Game state (never triggers React render per frame)
  private language: Language = loadLanguage();
  private phase: GamePhase = 'title';
  private gameMode: GameModeKind = 'standard';
  private dailyInfo = getDailyChallengeInfo();
  private rng: () => number = Math.random;
  private durationSec: ShiftDuration = 75;
  private timeLeft = 75;
  private integrity = 100;
  private pressure = 100;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private repairs = 0;
  private outcome: 'victory' | 'collapse' | null = null;
  private rank: EmployeeRank | null = null;
  private newlyUnlocked: string[] = [];
  private isNewRecord = false;
  private lastRunId: string | null = null;
  private nextFaultTimer = 2.0;
  private elapsed = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private alertMessage: string | null = null;
  private alertTimer = 0;
  private lastDisplayUpdate = 0;
  private lastSnapshotEmit = 0;
  private lastCountdownSec = 11;

  // Tactile feedback, popups, hover reticle & guided tutorial
  private hoverLabel: string | null = null;
  private hoverAction: string | null = null;
  private lastHoverKey: string | null = null;
  private lastHoverCheck = 0;
  private scorePopup: ScorePopup | null = null;
  private scorePopupTimer = 0;
  private scorePopupSeq = 0;
  private tutorialStep = 0;
  private tutorialStep3Timer = 0;

  // Viral chaos, sarcastic robot, coffee splash, wrench bonk & 3D stickers state
  private activeChaos: ActiveChaosEvent | null = null;
  private chaosCooldown = 19;
  private chaosOrder: ChaosEventKind[] = ['zero-g', 'meteor', 'overdrive', 'blackout', 'reverse-g'];
  private chaosIndex = 0;
  private meteorImpactTimer = 0;
  private meteorExtraFaultFired = false;
  private blackoutRepairsThisRun = 0;
  private wrenchBonksThisRun = 0;
  private lastWrenchBonkAt = -10;
  private robotQuip: RobotQuip | null = null;
  private robotQuipTimer = 0;
  private lastQuipAt = -10;
  private quipSeq = 0;
  private lowHullWarned = false;
  private coffeeSplash = 0;
  private coffeeSplashesThisRun = 0;
  private lastCoffeeSplashAt = -10;
  private stickerTextures: THREE.CanvasTexture[] = [];

  // Desktop camera & interaction state
  private cameraMode: CameraMode = 'first-person';
  private aspect916 = false;
  private hudHidden = false;
  private camYaw = 0;
  private camPitch = -0.06;
  private targetYaw = 0;
  private targetPitch = -0.06;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDown = false;
  private desktopHeldProp: FloatingProp | null = null;
  private desktopActiveStation: FaultKind | null = null;
  private focusedStation: FaultKind | null = null;
  private grabDistance = 1.2;
  private lastHeldWorld = new THREE.Vector3();
  private heldVel = new THREE.Vector3();

  // WebXR state
  private vrSupported = false;
  private vrActive = false;
  private vrStarting = false;
  private xrSession: XRSession | null = null;
  private onXRSessionGranted = (): void => {
    if (this.disposed || this.vrActive || this.vrStarting) return;
    void this.startVRSession(true);
  };
  private controllers: ControllerRig[] = [];
  private controllerGeos: THREE.BufferGeometry[] = [];
  private controllerMats: THREE.Material[] = [];

  // Custom GLB & bundled asset state
  private gltfLoader = new GLTFLoader();
  private customGlbRoot: THREE.Object3D | null = null;
  private customGlbUrl: string | null = null;
  private customMixer: THREE.AnimationMixer | null = null;
  private bundledGeos: THREE.BufferGeometry[] = [];
  private bundledMats: THREE.Material[] = [];
  private bundledTexs: THREE.Texture[] = [];
  private seatedFuseEnergy: {
    coreMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshStandardMaterial;
    haloMat: THREE.MeshBasicMaterial;
    ringsGroup: THREE.Group;
  } | null = null;
  private propFuseEnergy: {
    coreMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshStandardMaterial;
    haloMat: THREE.MeshBasicMaterial;
    ringsGroup: THREE.Group;
  } | null = null;
  private fuseRepairFlash = 0;

  // Fault runtime states
  private faults: Record<FaultKind, FaultRuntime> = {
    leak: { kind: 'leak', active: false, severity: 0, progress: 0, coverOpen: false, sparkTimer: 0 },
    fuse: { kind: 'fuse', active: false, severity: 0, progress: 0, coverOpen: false, sparkTimer: 0 },
    valve: { kind: 'valve', active: false, severity: 0, progress: 0, coverOpen: false, sparkTimer: 0 },
    breaker: { kind: 'breaker', active: false, severity: 0, progress: 0, coverOpen: false, sparkTimer: 0 },
  };

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private readonly clickTargets: THREE.Object3D[] = [];
  private readonly propRoots: THREE.Object3D[] = [];

  constructor(
    container: HTMLElement,
    callbacks: {
      onSnapshot: (snap: GameSnapshot) => void;
      onRankingSaved: (isNewRecord: boolean) => void;
      onProfileUpdated?: () => void;
      onGlbChange: (info: CustomGlbInfo | null, error: string | null) => void;
      onContextLost: (lost: boolean) => void;
    },
  ) {
    this.container = container;
    this.onSnapshot = callbacks.onSnapshot;
    this.onRankingSaved = callbacks.onRankingSaved;
    this.onProfileUpdated = callbacks.onProfileUpdated;
    this.onGlbChange = callbacks.onGlbChange;
    this.onContextLost = callbacks.onContextLost;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1b2e);
    this.scene.fog = new THREE.FogExp2(0x0c1b2e, 0.022);

    // Mandatory studio environment reflection map (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera inside XR rig so WebXR local-floor aligns naturally inside cockpit
    this.cameraRig = new THREE.Group();
    this.cameraRig.position.set(0, 0, 0.05);
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.08, 80);
    this.camera.position.set(0, 1.48, 0.35);
    this.cameraRig.add(this.camera);
    this.scene.add(this.cameraRig);

    // Warm/cool 3-point lighting rig (bright NASA-punk cockpit; dims during Blackout)
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x7a6552, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.0);
    this.keyLight.position.set(1.8, 3.2, -3.5);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -4;
    this.keyLight.shadow.camera.right = 4;
    this.keyLight.shadow.camera.top = 4;
    this.keyLight.shadow.camera.bottom = -4;
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 12;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.9);
    this.rimLight.position.set(-2.5, 2.2, 2.8);
    this.scene.add(this.rimLight);

    // Helmet emergency headlamp (activates automatically during Total Blackout)
    this.headlamp = new THREE.SpotLight(0xfff7ed, 0, 9.5, Math.PI * 0.24, 0.45, 1.2);
    this.headlamp.position.set(0, 0.02, 0);
    this.headlampTarget = new THREE.Object3D();
    this.headlampTarget.position.set(0, -0.06, -2.5);
    this.camera.add(this.headlamp);
    this.camera.add(this.headlampTarget);
    this.headlamp.target = this.headlampTarget;

    // Build cabin assembly
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.cabin = buildCabin(maxAniso);
    this.scene.add(this.cabin.root);

    // Collect raycast targets
    for (const k of STATION_ORDER) {
      this.clickTargets.push(this.cabin.stations[k].hitbox);
    }
    for (const p of this.cabin.props) {
      this.propRoots.push(p.group);
      this.clickTargets.push(p.group);
    }

    // Pooled InstancedMesh particles (sparks, steam puffs, mint repair burst)
    const pGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.6,
        scale: 0,
        kind: 'spark',
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _col.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Set up WebXR controllers
    this.setupXRControllers();
    void this.checkXRSupport();

    // Load bundled optimized VR models (BoyaRobot, Fusible + dynamic core, TazaCafe)
    this.loadBundledModels();

    // Update diegetic screen initially
    drawBulkheadDisplay(
      this.cabin.display.ctx,
      this.cabin.display.texture,
      this.timeLeft,
      this.integrity,
      0,
      this.phase,
      this.language,
      null,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitSnapshot(true);

    // Kick off render loop
    this.lastFrameTime = performance.now();
    this.scheduleNextFrame();
  }

  private async checkXRSupport(): Promise<void> {
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      try {
        navigator.xr.addEventListener('sessiongranted', this.onXRSessionGranted);
      } catch {
        // Ignore if sessiongranted event is not supported
      }
      try {
        this.vrSupported = await navigator.xr.isSessionSupported('immersive-vr');
      } catch {
        this.vrSupported = false;
      }
      this.emitSnapshot(true);

      // In Meta Quest Horizon OS immersive PWA mode, the headset expects an immediate
      // immersive-vr session on load (allowed without user gesture). On standard 2D
      // browsers this silently fails and falls back to the manual "Enter VR" button.
      if (this.vrSupported && !this.vrActive && !this.disposed) {
        void this.startVRSession(true);
      }
    }
  }

  private setupXRControllers(): void {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -3.2),
    ]);
    const cursorGeo = new THREE.SphereGeometry(0.024, 10, 10);

    // 3D Retro-NASA Insulated Space-Glove VR Hand geometries & materials
    const palmGeo = new THREE.BoxGeometry(0.072, 0.036, 0.088);
    const cuffGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.055, 14);
    const cuffRingGeo = new THREE.TorusGeometry(0.046, 0.007, 8, 16);
    const fingerGeo = new THREE.BoxGeometry(0.015, 0.015, 0.054);
    const thumbGeo = new THREE.BoxGeometry(0.018, 0.018, 0.044);
    const knuckleGeo = new THREE.BoxGeometry(0.074, 0.012, 0.018);

    const suitWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xe7e5df,
      roughness: 0.42,
      metalness: 0.14,
    });
    const gloveGripMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.65,
      metalness: 0.25,
    });
    const cuffOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xf26419,
      roughness: 0.35,
      metalness: 0.35,
    });

    this.controllerGeos.push(lineGeo, cursorGeo, palmGeo, cuffGeo, cuffRingGeo, fingerGeo, thumbGeo, knuckleGeo);
    this.controllerMats.push(suitWhiteMat, gloveGripMat, cuffOrangeMat);

    for (let i = 0; i < 2; i++) {
      const ray = this.renderer.xr.getController(i);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xf26419, transparent: true, opacity: 0.85 });
      const cursorMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
      this.controllerMats.push(lineMat, cursorMat);

      const line = new THREE.Line(lineGeo, lineMat);
      line.visible = false;
      ray.add(line);

      const cursor = new THREE.Mesh(cursorGeo, cursorMat);
      cursor.position.set(0, 0, -1.2);
      cursor.visible = false;
      ray.add(cursor);

      const grip = this.renderer.xr.getControllerGrip(i);
      const handSide = i === 0 ? -1 : 1;

      const palm = new THREE.Mesh(palmGeo, suitWhiteMat);
      palm.position.set(0, 0, -0.02);

      const knuckle = new THREE.Mesh(knuckleGeo, cuffOrangeMat);
      knuckle.position.set(0, 0.018, -0.052);

      const cuff = new THREE.Mesh(cuffGeo, suitWhiteMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0, 0.048);

      const cuffRing = new THREE.Mesh(cuffRingGeo, cuffOrangeMat);
      cuffRing.position.set(0, 0, 0.032);

      const thumb = new THREE.Mesh(thumbGeo, gloveGripMat);
      thumb.position.set(handSide * -0.042, -0.004, -0.036);
      thumb.rotation.y = handSide * 0.42;

      const fingerGroup = new THREE.Group();
      fingerGroup.position.set(0, 0.002, -0.062);
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(fingerGeo, gloveGripMat);
        finger.position.set(-0.026 + f * 0.0175, 0, -0.025);
        fingerGroup.add(finger);
      }

      grip.add(palm, knuckle, cuff, cuffRing, thumb, fingerGroup);

      const rig: ControllerRig = {
        grip,
        ray,
        line,
        lineMat,
        cursor,
        cursorMat,
        fingerGroup,
        inputSource: null,
        active: false,
        selecting: false,
        heldProp: null,
        activeStation: null,
        lastPos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        hoveredKey: null,
      };

      ray.addEventListener('connected', (event) => {
        const data = (event as unknown as { data?: XRInputSource }).data;
        rig.inputSource = data ?? null;
        rig.active = true;
        rig.line.visible = true;
        rig.cursor.visible = true;
      });
      ray.addEventListener('disconnected', () => {
        rig.inputSource = null;
        rig.active = false;
        rig.line.visible = false;
        rig.cursor.visible = false;
        rig.selecting = false;
        this.releaseXRProp(rig);
        rig.activeStation = null;
      });
      ray.addEventListener('selectstart', () => this.onXRSelectStart(rig, i));
      ray.addEventListener('selectend', () => this.onXRSelectEnd(rig, i));

      this.cameraRig.add(ray, grip);
      this.controllers.push(rig);
    }
  }

  private pulseHaptics(intensity: number, durationMs: number, controllerIdx?: number): void {
    if (!this.vrActive) return;
    const targets =
      typeof controllerIdx === 'number'
        ? [this.controllers[controllerIdx]].filter(Boolean)
        : this.controllers;
    for (const rig of targets) {
      if (!rig?.active || !rig.inputSource?.gamepad) continue;
      try {
        const gp = rig.inputSource.gamepad as unknown as {
          hapticActuators?: Array<{ pulse?: (val: number, dur: number) => Promise<boolean> | void }>;
          vibrationActuator?: {
            playEffect?: (
              type: string,
              params: { duration: number; strongMagnitude: number; weakMagnitude: number },
            ) => Promise<void> | void;
          };
        };
        const actuator = gp.hapticActuators?.[0];
        if (actuator?.pulse) {
          void actuator.pulse(Math.min(1, Math.max(0.05, intensity)), durationMs);
        } else if (gp.vibrationActuator?.playEffect) {
          void gp.vibrationActuator.playEffect('dual-rumble', {
            duration: durationMs,
            strongMagnitude: Math.min(1, intensity),
            weakMagnitude: Math.min(1, intensity * 0.6),
          });
        }
      } catch {
        // Ignore unsupported browser haptic calls
      }
    }
  }

  private onXRSelectStart(rig: ControllerRig, controllerIdx: number): void {
    this.sound.unlock();
    rig.selecting = true;
    if (this.phase === 'title') {
      this.pulseHaptics(0.45, 40, controllerIdx);
      this.startShift();
      return;
    }
    if (this.phase !== 'playing') return;

    // 1. Direct physical proximity grab (natural VR hand reach inside cockpit!)
    rig.grip.getWorldPosition(_v3);
    for (const prop of this.cabin.props) {
      if (!prop.grabbable || prop.grabbed) continue;
      if (prop.group.position.distanceTo(_v3) < 0.28) {
        rig.heldProp = prop;
        prop.grabbed = true;
        this.sound.playGrab();
        this.pulseHaptics(0.5, 45, controllerIdx);
        rig.lastPos.copy(prop.group.position);
        this.onTutorialGrabProp();
        return;
      }
    }
    for (const k of STATION_ORDER) {
      if (this.faults[k].active && this.cabin.stations[k].focusPoint.distanceTo(_v3) < 0.38) {
        rig.activeStation = k;
        this.pulseHaptics(0.42, 40, controllerIdx);
        this.handleStationTap(k);
        return;
      }
    }

    // 2. Fallback to precision laser raycast
    this.setRayFromXRController(rig.ray);
    const hits = this.raycaster.intersectObjects(this.clickTargets, true);
    if (hits.length === 0) return;

    const hit = hits[0];
    const propId = hit.object.userData.propId as string | undefined;
    const station = hit.object.userData.station as FaultKind | undefined;

    if (propId) {
      const prop = this.cabin.props.find((p) => p.id === propId);
      if (prop && prop.grabbable) {
        rig.heldProp = prop;
        prop.grabbed = true;
        this.sound.playGrab();
        this.pulseHaptics(0.45, 40, controllerIdx);
        rig.lastPos.copy(prop.group.position);
        this.onTutorialGrabProp();
        return;
      }
    }
    if (station) {
      rig.activeStation = station;
      this.pulseHaptics(0.38, 35, controllerIdx);
      this.handleStationTap(station);
    }
  }

  private onXRSelectEnd(rig: ControllerRig, controllerIdx: number): void {
    rig.selecting = false;
    if (rig.heldProp) {
      const p = rig.heldProp;
      if (p.isFuse && this.faults.fuse.active) {
        if (p.group.position.distanceTo(this.cabin.stations.fuse.focusPoint) < 0.58) {
          this.pulseHaptics(0.8, 90, controllerIdx);
          this.completeFault(
            'fuse',
            150,
            this.language === 'en' ? 'Mid-air fuse snap!' : '¡Fusible encajado en el aire!',
          );
          this.resetPropHome(p);
        }
      }
      if (p.isTape && this.faults.leak.active) {
        if (p.group.position.distanceTo(this.cabin.stations.leak.focusPoint) < 0.62) {
          this.advanceFault('leak', 0.48);
          this.sound.playTapeApply();
          this.pulseHaptics(0.45, 45, controllerIdx);
        }
      }
      this.releaseXRProp(rig);
    }
    rig.activeStation = null;
  }

  private releaseXRProp(rig: ControllerRig): void {
    if (!rig.heldProp) return;
    rig.heldProp.grabbed = false;
    rig.heldProp.velocity.copy(rig.vel).multiplyScalar(0.85);
    rig.heldProp = null;
  }

  private setRayFromXRController(ray: THREE.XRTargetRaySpace): void {
    _m4.identity().extractRotation(ray.matrixWorld);
    _v1.set(0, 0, -1).applyMatrix4(_m4).normalize();
    _v2.setFromMatrixPosition(ray.matrixWorld);
    this.raycaster.set(_v2, _v1);
  }

  public async toggleVR(): Promise<void> {
    this.sound.unlock();
    if (this.vrActive && this.xrSession) {
      await this.xrSession.end();
      return;
    }
    await this.startVRSession(false);
  }

  private async startVRSession(silent: boolean): Promise<boolean> {
    if (this.disposed || this.vrActive || this.vrStarting) return false;
    if (!navigator.xr || !this.vrSupported) {
      if (!silent) {
        this.showAlert(
          this.language === 'en'
            ? 'WebXR unavailable in this browser. Open in Meta Quest Browser or play on desktop.'
            : 'WebXR no disponible en este navegador. Usa Meta Quest Browser o escritorio.',
        );
      }
      return false;
    }
    this.vrStarting = true;
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor'],
      });
      if (this.disposed) {
        void session.end();
        return false;
      }
      this.xrSession = session;
      this.vrActive = true;
      session.addEventListener('end', () => {
        this.vrActive = false;
        this.xrSession = null;
        this.cameraRig.position.set(0, 0, 0.05);
        this.camera.position.set(0, 1.48, 0.35);
        this.renderer.setAnimationLoop(null);
        this.scheduleNextFrame();
        this.emitSnapshot(true);
      });
      // Switch to WebXR native animation loop
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.camera.position.set(0, 0, 0);
      this.cameraRig.position.set(0, 0, -0.05);
      await this.renderer.xr.setSession(session);
      this.renderer.setAnimationLoop((_time) => {
        if (this.disposed) return;
        const now = performance.now();
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        this.stepAndRender(Math.min(Math.max(rawDt, 0.001), 0.05));
      });
      this.emitSnapshot(true);
      return true;
    } catch {
      if (!silent) {
        this.showAlert(
          this.language === 'en' ? 'Could not start VR session.' : 'No se pudo iniciar la sesión VR.',
        );
      }
      return false;
    } finally {
      this.vrStarting = false;
    }
  }

  public setLanguage(lang: Language): void {
    if (this.language === lang) return;
    this.language = lang;
    saveLanguage(lang);
    if (this.activeChaos) {
      const copy = CHAOS_COPY[lang][this.activeChaos.kind];
      this.activeChaos.label = copy.label;
      this.activeChaos.subtitle = copy.subtitle;
    }
    const activeCount = STATION_ORDER.filter((k) => this.faults[k].active).length;
    drawBulkheadDisplay(
      this.cabin.display.ctx,
      this.cabin.display.texture,
      this.timeLeft,
      this.integrity,
      activeCount,
      this.phase,
      this.language,
      this.activeChaos?.label ?? null,
    );
    this.emitSnapshot(true);
  }

  public dismissTutorial(): void {
    this.tutorialStep = 0;
    this.tutorialStep3Timer = 0;
    markTutorialCompleted();
    this.onProfileUpdated?.();
    this.emitSnapshot(true);
  }

  public replayTutorial(): void {
    this.tutorialStep = 1;
    this.tutorialStep3Timer = 0;
    this.emitSnapshot(true);
  }

  private onTutorialGrabProp(): void {
    if (this.tutorialStep === 2) {
      this.tutorialStep = 3;
      this.tutorialStep3Timer = 5.5;
      this.emitSnapshot(true);
    }
  }

  public setGameMode(mode: GameModeKind): void {
    this.gameMode = mode;
    if (mode === 'daily') {
      this.dailyInfo = getDailyChallengeInfo();
      this.durationSec = 75;
      if (this.phase === 'title' || this.phase === 'ended') {
        this.timeLeft = 75;
      }
    }
    this.emitSnapshot(true);
  }

  public setDuration(duration: ShiftDuration): void {
    if (this.gameMode === 'daily') {
      this.durationSec = 75;
      if (this.phase === 'title' || this.phase === 'ended') {
        this.timeLeft = 75;
      }
      this.emitSnapshot(true);
      return;
    }
    this.durationSec = duration;
    if (this.phase === 'title' || this.phase === 'ended') {
      this.timeLeft = duration;
    }
    this.emitSnapshot(true);
  }

  public getCaptureTarget(): { canvas: HTMLCanvasElement; audioStream: MediaStream | null } {
    this.sound.unlock();
    return {
      canvas: this.renderer.domElement,
      audioStream: this.sound.getAudioStream(),
    };
  }

  public applyEquippedStickers(stickerIds: string[]): void {
    // Clean up previous dynamic sticker textures
    this.stickerTextures.forEach((t) => t.dispose());
    this.stickerTextures = [];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const activeStickers = stickerIds
      .map((id) => STICKER_CATALOG.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .slice(0, this.cabin.stickerSlots.length);

    this.cabin.stickerSlots.forEach((slot, idx) => {
      const mat = slot.material as THREE.MeshBasicMaterial;
      const item = activeStickers[idx];
      if (!item) {
        mat.map = null;
        mat.needsUpdate = true;
        slot.visible = false;
        return;
      }
      const tex = createStickerTexture(item.shortText, item.bgHex, item.accentHex, maxAniso);
      this.stickerTextures.push(tex);
      mat.map = tex;
      mat.needsUpdate = true;
      slot.visible = true;
    });
  }

  public wipeCoffee(): void {
    if (this.coffeeSplash <= 0.02) return;
    this.coffeeSplash = 0;
    this.cabin.coffeeGlassStain.visible = false;
    (this.cabin.coffeeGlassStain.material as THREE.MeshBasicMaterial).opacity = 0;
    this.sound.playWipeVisor();
    this.pulseHaptics(0.35, 35);
    this.showAlert(this.language === 'en' ? 'Visor clean' : 'Visor limpio');
    this.emitSnapshot(true);
  }

  public toggleMusic(): void {
    this.sound.unlock();
    this.sound.toggleMusic();
    this.emitSnapshot(true);
  }

  public startShift(): void {
    this.sound.unlock();
    if (this.gameMode === 'daily') {
      this.dailyInfo = getDailyChallengeInfo();
      this.durationSec = 75;
      this.rng = createSeededRng(this.dailyInfo.seed);
    } else {
      this.rng = Math.random;
    }

    this.phase = 'playing';
    this.timeLeft = this.durationSec;
    this.integrity = 100;
    this.pressure = 100;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.repairs = 0;
    this.outcome = null;
    this.rank = null;
    this.newlyUnlocked = [];
    this.isNewRecord = false;
    this.lastRunId = null;
    this.nextFaultTimer = this.gameMode === 'nightmare' ? 1.0 : 1.4;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.desktopActiveStation = null;
    this.desktopHeldProp = null;
    this.focusedStation = null;
    this.hoverLabel = null;
    this.hoverAction = null;
    this.scorePopup = null;
    this.scorePopupTimer = 0;
    this.lastCountdownSec = 11;
    this.targetYaw = 0;
    this.targetPitch = -0.06;

    // Interactive guided tutorial on first shift (or if user clicked Replay Tutorial)
    if (this.tutorialStep === 0 && !loadProfile().tutorialCompleted) {
      this.tutorialStep = 1;
    }
    this.tutorialStep3Timer = 0;

    // Reset viral micro-events, coffee splash, wrench bonks & robot quips
    this.clearChaosEvent();
    this.chaosCooldown = 16.5 + this.rng() * 3.0;
    const pool: ChaosEventKind[] = ['zero-g', 'meteor', 'overdrive', 'blackout', 'reverse-g'];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    this.chaosOrder = pool;
    this.chaosIndex = 0;
    this.blackoutRepairsThisRun = 0;
    this.wrenchBonksThisRun = 0;
    this.lastWrenchBonkAt = -10;
    this.lowHullWarned = false;
    this.coffeeSplash = 0;
    this.coffeeSplashesThisRun = 0;
    this.lastCoffeeSplashAt = -10;
    this.cabin.coffeeGlassStain.visible = false;
    (this.cabin.coffeeGlassStain.material as THREE.MeshBasicMaterial).opacity = 0;

    // Reset faults
    for (const k of STATION_ORDER) {
      const f = this.faults[k];
      f.active = false;
      f.severity = 0;
      f.progress = 0;
      f.coverOpen = false;
      f.sparkTimer = 0;
    }

    // Reset props neatly on console
    for (const p of this.cabin.props) {
      this.resetPropHome(p);
    }

    // Start sarcastic robot opener & immediate first cue
    const startEvent: QuipEvent =
      this.gameMode === 'daily'
        ? 'daily_start'
        : this.gameMode === 'nightmare'
          ? 'nightmare_start'
          : 'shift_start';
    this.sayQuip(startEvent, true);
    this.showAlert(
      this.language === 'en'
        ? this.gameMode === 'daily'
          ? `Daily Run ${this.dailyInfo.code} · Good luck!`
          : this.gameMode === 'nightmare'
            ? 'Nightmare Mode! ×1.5 repair points'
            : 'Shift started! Fix alerts 1–4'
        : this.gameMode === 'daily'
          ? `Reto Diario ${this.dailyInfo.code} · ¡Suerte!`
          : this.gameMode === 'nightmare'
            ? '¡Modo Pesadilla! Reparaciones ×1.5'
            : '¡Turno iniciado! Atiende las alertas 1–4',
    );
    this.triggerRandomFault(true);
    this.emitSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.sound.setSteamIntensity(0);
      this.sound.setMusicState(false, 0, false, false);
      this.desktopActiveStation = null;
      this.emitSnapshot(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastFrameTime = performance.now();
      this.emitSnapshot(true);
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.sound.setSteamIntensity(0);
    this.sound.setMusicState(false, 0, false, false);
    this.clearChaosEvent();
    this.coffeeSplash = 0;
    this.cabin.coffeeGlassStain.visible = false;
    this.robotQuip = null;
    this.timeLeft = this.durationSec;
    this.integrity = 100;
    this.pressure = 100;
    this.outcome = null;
    for (const k of STATION_ORDER) {
      this.faults[k].active = false;
      this.faults[k].progress = 0;
      this.faults[k].severity = 0;
      this.faults[k].coverOpen = false;
    }
    for (const p of this.cabin.props) {
      this.resetPropHome(p);
    }
    this.emitSnapshot(true);
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.emitSnapshot(true);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitSnapshot(true);
  }

  public cycleCameraMode(): void {
    const modes: CameraMode[] = ['first-person', 'spectator-cabin', 'spectator-orbit'];
    const idx = modes.indexOf(this.cameraMode);
    this.cameraMode = modes[(idx + 1) % modes.length];
    if (this.cameraMode !== 'first-person') {
      this.showAlert(
        this.language === 'en'
          ? this.cameraMode === 'spectator-cabin'
            ? 'Spectator Cam: Stabilized cabin'
            : 'Spectator Cam: Cinematic orbit'
          : this.cameraMode === 'spectator-cabin'
            ? 'Vista Espectador: Cabina estabilizada'
            : 'Vista Espectador: Órbita cinematográfica',
      );
    } else {
      this.showAlert(this.language === 'en' ? 'First-person camera' : 'Vista en primera persona');
    }
    this.emitSnapshot(true);
  }

  public setAspect916(enabled: boolean): void {
    this.aspect916 = enabled;
    this.emitSnapshot(true);
  }

  public setHudHidden(hidden: boolean): void {
    this.hudHidden = hidden;
    this.emitSnapshot(true);
  }

  public focusStation(kind: FaultKind): void {
    this.sound.unlock();
    this.focusedStation = kind;
    const angles = STATION_ANGLES[kind];
    this.targetYaw = angles.yaw;
    this.targetPitch = angles.pitch;
    if (this.cameraMode !== 'first-person') {
      this.cameraMode = 'first-person';
    }
    this.emitSnapshot(true);
  }

  public handleVoiceStation(kind: FaultKind): void {
    this.focusStation(kind);
    if (this.phase === 'playing' && this.faults[kind].active) {
      this.handleStationTap(kind);
      this.advanceFault(kind, 0.35);
      const label = FAULT_COPY[this.language][kind].shortLabel;
      this.showAlert(this.language === 'en' ? `Voice command: ${label}` : `Comando de voz: ${label}`);
    }
  }

  public triggerNoiseChaos(level: number): void {
    if (this.phase !== 'playing' && this.phase !== 'title') return;
    this.sound.unlock();
    const power = 0.7 + level * 1.4;
    for (const p of this.cabin.props) {
      if (p.grabbed) continue;
      p.velocity.x += (Math.random() - 0.5) * power * 1.6;
      p.velocity.y += (0.5 + Math.random() * 0.9) * power;
      p.velocity.z += (Math.random() - 0.5) * power * 1.1;
      p.angVel.set(
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6,
      );
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.035);
    this.sound.playDrop(1.2);
    this.sayQuip('noise_spike');
    this.showAlert(
      this.language === 'en' ? 'Too loud! Loose props floating' : '¡Demasiado ruido! Objetos flotando',
    );
  }

  public loadCustomGlbFile(file: File): void {
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      this.onGlbChange(null, 'Selecciona un archivo válido con extensión .glb o .gltf.');
      return;
    }
    const url = URL.createObjectURL(file);
    this.gltfLoader.load(
      url,
      (gltf) => {
        this.clearCustomGlb();
        this.customGlbUrl = url;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 0.42 / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));

        let meshCount = 0;
        let vertexCountApprox = 0;
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            meshCount++;
            const posAttr = m.geometry.getAttribute('position');
            if (posAttr) vertexCountApprox += posAttr.count;
            m.castShadow = !this.isSoftwareGl;
            m.receiveShadow = true;
          }
        });

        this.cabin.defaultBuoy.visible = false;
        this.cabin.customGlbMount.add(model);
        this.customGlbRoot = model;

        if (gltf.animations && gltf.animations.length > 0) {
          this.customMixer = new THREE.AnimationMixer(model);
          gltf.animations.forEach((clip) => {
            this.customMixer?.clipAction(clip).play();
          });
        }

        this.onGlbChange(
          {
            fileName: file.name,
            hasAnimations: gltf.animations.length > 0,
            animationCount: gltf.animations.length,
            meshCount,
            vertexCountApprox,
          },
          null,
        );
        this.showAlert(`Modelo cargado: ${file.name}`);
      },
      undefined,
      () => {
        URL.revokeObjectURL(url);
        this.onGlbChange(null, 'No se pudo leer el modelo 3D. Asegúrate de exportar un .glb autocontenido.');
      },
    );
  }

  public clearCustomGlb(): void {
    if (this.customMixer) {
      this.customMixer.stopAllAction();
      this.customMixer = null;
    }
    if (this.customGlbRoot) {
      this.customGlbRoot.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      this.cabin.customGlbMount.remove(this.customGlbRoot);
      this.customGlbRoot = null;
    }
    if (this.customGlbUrl) {
      URL.revokeObjectURL(this.customGlbUrl);
      this.customGlbUrl = null;
    }
    this.cabin.defaultBuoy.visible = true;
    this.onGlbChange(null, null);
  }

  private createDynamicFuseEnergyCore(): {
    group: THREE.Group;
    coreMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshStandardMaterial;
    haloMat: THREE.MeshBasicMaterial;
    ringsGroup: THREE.Group;
  } {
    const group = new THREE.Group();
    const coreGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.132, 14);
    const haloGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.124, 14);
    const ringGeo = new THREE.TorusGeometry(0.037, 0.0048, 8, 18);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.7,
      roughness: 0.15,
      metalness: 0.1,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.bundledGeos.push(coreGeo, haloGeo, ringGeo);
    this.bundledMats.push(coreMat, ringMat, haloMat);

    const core = new THREE.Mesh(coreGeo, coreMat);
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.renderOrder = 3;

    const ringsGroup = new THREE.Group();
    const r1 = new THREE.Mesh(ringGeo, ringMat);
    r1.rotation.x = Math.PI / 2;
    r1.position.y = 0.032;
    const r2 = new THREE.Mesh(ringGeo, ringMat);
    r2.rotation.x = Math.PI / 2;
    r2.position.y = -0.032;
    ringsGroup.add(r1, r2);

    group.add(core, halo, ringsGroup);
    return { group, coreMat, ringMat, haloMat, ringsGroup };
  }

  private trackLoadedObjectResources(obj: THREE.Object3D): void {
    const seenGeos = new Set<THREE.BufferGeometry>();
    const seenMats = new Set<THREE.Material>();
    const seenTexs = new Set<THREE.Texture>();
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = !this.isSoftwareGl;
        m.receiveShadow = true;
        if (!seenGeos.has(m.geometry)) {
          seenGeos.add(m.geometry);
          this.bundledGeos.push(m.geometry);
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (!mat || seenMats.has(mat)) continue;
          seenMats.add(mat);
          this.bundledMats.push(mat);
          const std = mat as THREE.MeshStandardMaterial;
          for (const t of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.emissiveMap]) {
            if (t && !seenTexs.has(t)) {
              seenTexs.add(t);
              t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
              this.bundledTexs.push(t);
            }
          }
        }
      }
    });
  }

  private loadBundledModels(): void {
    const assetBase = `${import.meta.env.BASE_URL}assets/`;
    // 1. Assistant Robot Buoy (BoyaRobot.glb)
    this.gltfLoader.load(
      `${assetBase}BoyaRobot.glb`,
      (gltf) => {
        if (this.disposed) return;
        const model = gltf.scene;
        this.trackLoadedObjectResources(model);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 0.42 / maxDim;
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));

        // Replace procedural placeholder buoy meshes cleanly
        while (this.cabin.defaultBuoy.children.length > 0) {
          this.cabin.defaultBuoy.remove(this.cabin.defaultBuoy.children[0]);
        }
        this.cabin.defaultBuoy.add(model);
      },
      undefined,
      () => {
        // Keep procedural fallback silently if unavailable
      },
    );

    // 2. Atlas-packed Fuse + Coffee Mug (Fusible+TasaCafe.glb)
    this.gltfLoader.load(
      `${assetBase}Fusible+TasaCafe.glb`,
      (gltf) => {
        if (this.disposed) return;
        this.trackLoadedObjectResources(gltf.scene);

        const fuseNode = gltf.scene.getObjectByName('Fusible');
        const mugNode = gltf.scene.getObjectByName('TazaCafe');

        if (fuseNode) {
          const fBox = new THREE.Box3().setFromObject(fuseNode);
          const fSize = fBox.getSize(new THREE.Vector3());
          const fScale = 0.24 / Math.max(fSize.y, 0.001);

          // Seated Fuse in Station 2 + Dynamic Energy Core
          const seatedMount = this.cabin.stations.fuse.fuseSeatedMesh;
          if (seatedMount) {
            while (seatedMount.children.length > 0) {
              seatedMount.remove(seatedMount.children[0]);
            }
            const seatedModel = fuseNode.clone(true);
            seatedModel.scale.setScalar(fScale);
            const energy = this.createDynamicFuseEnergyCore();
            seatedMount.add(seatedModel, energy.group);
            this.seatedFuseEnergy = {
              coreMat: energy.coreMat,
              ringMat: energy.ringMat,
              haloMat: energy.haloMat,
              ringsGroup: energy.ringsGroup,
            };
          }

          // Grabbable / Ejectable Spare Fuse Prop + Dynamic Energy Core
          const spareProp = this.cabin.props.find((p) => p.id === 'spare_fuse');
          if (spareProp) {
            while (spareProp.group.children.length > 0) {
              spareProp.group.remove(spareProp.group.children[0]);
            }
            const propModel = fuseNode.clone(true);
            propModel.scale.setScalar(fScale);
            const energy = this.createDynamicFuseEnergyCore();
            spareProp.group.add(propModel, energy.group);
            spareProp.group.traverse((c) => {
              if ((c as THREE.Mesh).isMesh) {
                c.userData.propId = 'spare_fuse';
              }
            });
            this.propFuseEnergy = {
              coreMat: energy.coreMat,
              ringMat: energy.ringMat,
              haloMat: energy.haloMat,
              ringsGroup: energy.ringsGroup,
            };
          }
        }

        if (mugNode) {
          const mBox = new THREE.Box3().setFromObject(mugNode);
          const mSize = mBox.getSize(new THREE.Vector3());
          const mScale = 0.155 / Math.max(mSize.y, 0.001);

          const mugProp = this.cabin.props.find((p) => p.id === 'coffee_mug');
          if (mugProp) {
            while (mugProp.group.children.length > 0) {
              mugProp.group.remove(mugProp.group.children[0]);
            }
            const mugModel = mugNode.clone(true);
            mugModel.scale.setScalar(mScale);
            mugProp.group.add(mugModel);
            mugProp.homePos.y = 1.09;
            if (!mugProp.grabbed && this.phase !== 'playing') {
              mugProp.group.position.y = mugProp.homePos.y;
            }
            mugProp.group.traverse((c) => {
              if ((c as THREE.Mesh).isMesh) {
                c.userData.propId = 'coffee_mug';
              }
            });
          }
        }
      },
      undefined,
      () => {
        // Keep procedural fallback silently if unavailable
      },
    );
  }

  private resetPropHome(p: FloatingProp): void {
    p.grabbed = false;
    p.group.position.copy(p.homePos);
    p.group.rotation.copy(p.homeRot);
    p.velocity.set(0, 0, 0);
    p.angVel.set(0, 0, 0);
  }

  private showAlert(msg: string): void {
    this.alertMessage = msg;
    this.alertTimer = 2.6;
    this.emitSnapshot(true);
  }

  private sayQuip(event: QuipEvent, force = false): void {
    if (!force && this.elapsed - this.lastQuipAt < 3.4) return;
    this.lastQuipAt = this.elapsed;
    const picked = pickRobotQuip(event, this.language, this.rng);
    this.quipSeq += 1;
    this.robotQuip = { text: picked.text, mood: picked.mood, id: this.quipSeq };
    this.robotQuipTimer = 4.3;
    this.sound.playRobotSpeak(picked.mood);
    this.emitSnapshot(true);
  }

  private triggerChaosEvent(): void {
    const kind = this.chaosOrder[this.chaosIndex % this.chaosOrder.length];
    this.chaosIndex += 1;
    const meta = CHAOS_META[kind];
    const copy = CHAOS_COPY[this.language][kind];
    this.activeChaos = {
      kind,
      label: copy.label,
      subtitle: copy.subtitle,
      timeLeft: meta.duration,
      duration: meta.duration,
    };
    this.meteorImpactTimer = 1.2;
    this.meteorExtraFaultFired = false;

    this.sound.playChaosAlert(kind);
    this.pulseHaptics(0.75, 130);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.045);

    if (kind === 'zero-g') {
      for (const p of this.cabin.props) {
        if (p.grabbed) continue;
        p.velocity.x += (this.rng() - 0.5) * 1.1;
        p.velocity.y += 0.75 + this.rng() * 0.75;
        p.velocity.z += p.id === 'coffee_mug' ? (this.rng() > 0.45 ? -1.4 : 1.15) : (this.rng() - 0.5) * 0.9;
        p.angVel.set((this.rng() - 0.5) * 5, (this.rng() - 0.5) * 5, (this.rng() - 0.5) * 5);
      }
      this.sayQuip('chaos_zero_g', true);
    } else if (kind === 'meteor') {
      this.cabin.meteorStreaks.forEach((m, idx) => {
        m.visible = true;
        m.position.set(-7 + idx * 2.1, 4.4 + (idx % 3) * 1.2, -9.5 - (idx % 3) * 2.4);
      });
      this.sayQuip('chaos_meteor', true);
    } else if (kind === 'blackout') {
      this.sayQuip('chaos_blackout', true);
    } else if (kind === 'reverse-g') {
      for (const p of this.cabin.props) {
        if (p.grabbed) continue;
        p.velocity.y += 1.9 + this.rng() * 0.9;
        p.velocity.x += (this.rng() - 0.5) * 0.8;
        p.angVel.set((this.rng() - 0.5) * 6, (this.rng() - 0.5) * 6, (this.rng() - 0.5) * 6);
      }
      this.sayQuip('chaos_reverse_g', true);
    } else {
      this.sayQuip('chaos_overdrive', true);
    }

    this.emitSnapshot(true);
  }

  private clearChaosEvent(): void {
    this.activeChaos = null;
    this.cabin.meteorStreaks.forEach((m) => {
      m.visible = false;
    });
  }

  private triggerCoffeeSplash(): void {
    if (this.elapsed - this.lastCoffeeSplashAt < 4.5) return;
    this.lastCoffeeSplashAt = this.elapsed;
    this.coffeeSplash = 1.0;
    this.coffeeSplashesThisRun += 1;
    this.cabin.coffeeGlassStain.visible = true;
    (this.cabin.coffeeGlassStain.material as THREE.MeshBasicMaterial).opacity = 0.88;
    this.sound.playCoffeeSplash();
    this.pulseHaptics(0.65, 110);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.032);
    const mug = this.cabin.props.find((p) => p.id === 'coffee_mug');
    if (mug) {
      this.spawnBurst(mug.group.position, 'coffee', 18);
    }
    this.sayQuip('coffee_splash', true);
    this.showAlert(
      this.language === 'en'
        ? 'Coffee on visor! Press F or click to wipe'
        : '¡Café en el visor! Pulsa F o haz click para limpiar',
    );
    this.emitSnapshot(true);
  }

  private triggerRandomFault(isFirst = false): void {
    const inactive = STATION_ORDER.filter((k) => !this.faults[k].active);
    if (inactive.length === 0) return;

    const kind = isFirst
      ? 'leak'
      : inactive[Math.floor(this.rng() * inactive.length)];
    const f = this.faults[kind];
    f.active = true;
    f.severity = 0.08;
    f.progress = 0;
    f.coverOpen = false;
    f.sparkTimer = 0.1;

    this.sound.playFaultAlarm(inactive.length <= 2);
    this.pulseHaptics(0.35, 55);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.025);

    const en = this.language === 'en';
    const anchorPos = this.cabin.stations[kind].focusPoint;
    if (kind === 'fuse') {
      const fuseProp = this.cabin.props.find((p) => p.isFuse);
      if (fuseProp && !fuseProp.grabbed) {
        fuseProp.group.position.set(-1.15, 1.32, -0.95);
        fuseProp.velocity.set(1.15, 0.85, 0.45);
        fuseProp.angVel.set(4.2, -3.5, 5.1);
      }
      this.spawnBurst(anchorPos, 'spark', 18);
      this.sound.playSpark();
      this.showAlert(
        en ? 'Fuse ejected! Catch & snap it in (2)' : '¡Fusible eyectado! Atrápalo y enchúfalo (2)',
      );
    } else if (kind === 'leak') {
      this.spawnBurst(anchorPos, 'steam', 16);
      for (const p of this.cabin.props) {
        if (!p.grabbed) {
          p.velocity.y += 0.28 + this.rng() * 0.2;
          p.velocity.x -= 0.15 + this.rng() * 0.12;
        }
      }
      this.showAlert(
        en ? 'Hull leak! Seal with duct tape (1)' : '¡Fuga en el casco! Sella con cinta (1)',
      );
    } else if (kind === 'valve') {
      this.spawnBurst(anchorPos, 'steam', 14);
      this.showAlert(
        en ? 'Overheated valve! Turn it shut (3)' : '¡Válvula sobrecalentada! Gírala (3)',
      );
    } else if (kind === 'breaker') {
      this.spawnBurst(anchorPos, 'spark', 16);
      this.sound.playSpark();
      this.showAlert(
        en ? 'Breaker tripped! Open cover & flip lever (4)' : '¡Disyuntor disparado! Abre tapa y baja palanca (4)',
      );
    }
    if (!isFirst) {
      const quipMap: Record<FaultKind, QuipEvent> = {
        leak: 'fault_leak',
        fuse: 'fault_fuse',
        valve: 'fault_valve',
        breaker: 'fault_breaker',
      };
      this.sayQuip(quipMap[kind]);
    }
    this.emitSnapshot(true);
  }

  private handleStationTap(kind: FaultKind): void {
    const f = this.faults[kind];
    if (!f.active) {
      this.sound.playSwitchClunk();
      return;
    }
    const en = this.language === 'en';
    if (kind === 'breaker') {
      if (!f.coverOpen) {
        f.coverOpen = true;
        f.progress = 0.42;
        this.sound.playSwitchClunk();
        this.spawnBurst(this.cabin.stations.breaker.focusPoint, 'spark', 8);
        this.showAlert(
          en ? 'Cover open: click again to flip the lever' : 'Tapa abierta: pulsa otra vez para bajar la palanca',
        );
        this.emitSnapshot(true);
      } else {
        this.completeFault('breaker', 0, en ? 'Power restored!' : '¡Energía restaurada!');
      }
    } else if (kind === 'leak') {
      this.sound.playTapeApply();
      this.advanceFault('leak', this.desktopHeldProp?.isTape ? 0.5 : 0.34);
    } else if (kind === 'fuse') {
      if (this.desktopHeldProp?.isFuse) {
        this.completeFault('fuse', 120, en ? 'Perfect snap!' : '¡Encaje perfecto!');
        this.resetPropHome(this.desktopHeldProp);
        this.desktopHeldProp = null;
      } else {
        this.sound.playGrab();
        this.advanceFault('fuse', 0.38);
      }
    } else if (kind === 'valve') {
      this.sound.playValveTick();
      this.advanceFault('valve', 0.22);
    }
  }

  private triggerWrenchBonk(kind: 'valve' | 'breaker'): void {
    const f = this.faults[kind];
    if (!f.active || this.elapsed - this.lastWrenchBonkAt < 1.5) return;
    this.lastWrenchBonkAt = this.elapsed;
    this.wrenchBonksThisRun += 1;
    this.sound.playWrenchBonk();
    this.pulseHaptics(0.75, 95);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.028);
    this.spawnBurst(this.cabin.stations[kind].focusPoint, 'spark', 14);
    this.sayQuip('wrench_bonk', true);

    if (kind === 'breaker') {
      if (!f.coverOpen) {
        f.coverOpen = true;
        f.progress = Math.max(f.progress, 0.52);
        this.showAlert(
          this.language === 'en'
            ? 'Percussive maintenance! Cover popped open'
            : '¡Mantenimiento a golpes! Tapa abierta',
        );
        this.emitSnapshot(true);
      } else {
        this.completeFault(
          'breaker',
          90,
          this.language === 'en' ? 'Wrench percussive fix!' : '¡Arreglo con llave maestra!',
        );
      }
    } else {
      this.advanceFault('valve', 0.42);
    }
  }

  private advanceFault(kind: FaultKind, delta: number): void {
    const f = this.faults[kind];
    if (!f.active) return;
    f.progress = Math.min(1, f.progress + delta);
    if (f.progress >= 1) {
      const en = this.language === 'en';
      const msgs: Record<FaultKind, string> = en
        ? {
            leak: 'Hull leak sealed!',
            fuse: 'Fuse installed!',
            valve: 'Pressure stabilized!',
            breaker: 'Power restored!',
          }
        : {
            leak: '¡Fuga sellada!',
            fuse: '¡Fusible colocado!',
            valve: '¡Presión controlada!',
            breaker: '¡Energía restaurada!',
          };
      this.completeFault(kind, 0, msgs[kind]);
    }
  }

  private completeFault(kind: FaultKind, bonus: number, msg: string): void {
    const f = this.faults[kind];
    if (!f.active) return;
    f.active = false;
    f.severity = 0;
    f.progress = 0;
    f.coverOpen = false;

    this.repairs += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    if (this.activeChaos?.kind === 'blackout') {
      this.blackoutRepairsThisRun += 1;
    }

    const modeMult = this.gameMode === 'nightmare' ? 1.5 : 1.0;
    const chaosMult = this.activeChaos ? CHAOS_META[this.activeChaos.kind].multiplier : 1.0;
    const points = Math.round((200 + bonus) * (1 + (this.combo - 1) * 0.25) * modeMult * chaosMult);
    this.score += points;
    this.integrity = Math.min(100, this.integrity + 6);
    this.pressure = Math.min(100, this.pressure + 14);

    // Floating tactile score popup
    this.scorePopupSeq += 1;
    this.scorePopup = {
      id: this.scorePopupSeq,
      points,
      label: chaosMult > 1 ? `${msg} ×${chaosMult}` : msg,
      accent: chaosMult > 1 ? '#EAB308' : '#4ADE80',
    };
    this.scorePopupTimer = 1.45;

    // Guided tutorial progression
    if (this.tutorialStep === 1) {
      this.tutorialStep = 2;
    } else if (this.tutorialStep === 2 && this.repairs >= 2) {
      this.tutorialStep = 3;
      this.tutorialStep3Timer = 5.5;
    }

    // Tactile game feel: brief hitstop + camera punch + mint particles + ascending chime + VR haptics
    if (kind === 'fuse') {
      this.fuseRepairFlash = 1.2;
    }
    this.hitstopTimer = 0.04;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.022);
    this.spawnBurst(this.cabin.stations[kind].focusPoint, 'mint', 22);
    this.sound.playRepairSuccess(this.combo);
    this.pulseHaptics(0.65, 80);

    if (this.combo >= 5) {
      this.sayQuip('combo_5', true);
    } else if (this.combo === 3) {
      this.sayQuip('combo_3', true);
    } else if (this.rng() < 0.5) {
      this.sayQuip('repair_fast');
    }

    const multTag = chaosMult > 1 ? ` (×${chaosMult})` : '';
    this.showAlert(`${msg} +${points}${multTag}`);
    this.emitSnapshot(true);
  }

  private endShift(outcome: 'victory' | 'collapse'): void {
    this.phase = 'ended';
    this.outcome = outcome;
    this.clearChaosEvent();
    this.sound.setSteamIntensity(0);
    this.sound.setMusicState(false, 0, false, false);
    this.sound.playShiftEnd(outcome === 'victory');
    this.pulseHaptics(outcome === 'victory' ? 0.55 : 0.9, 220);
    this.desktopActiveStation = null;
    this.desktopHeldProp = null;
    this.hoverLabel = null;
    this.hoverAction = null;

    if (this.tutorialStep > 0) {
      this.tutorialStep = 0;
      markTutorialCompleted();
    }

    if (outcome === 'victory') {
      const bonus = Math.round(this.integrity * 8 * (this.gameMode === 'nightmare' ? 1.5 : 1));
      this.score += bonus;
    }

    this.rank = computeEmployeeRank(
      this.score,
      this.repairs,
      this.integrity,
      outcome,
      this.gameMode,
      this.language,
    );

    const prog = recordRunProgression({
      score: this.score,
      repairs: this.repairs,
      maxCombo: this.maxCombo,
      coffeeSplashes: this.coffeeSplashesThisRun,
      blackoutRepairs: this.blackoutRepairsThisRun,
      wrenchBonks: this.wrenchBonksThisRun,
      gameMode: this.gameMode,
      outcome,
      lang: this.language,
    });
    this.newlyUnlocked = prog.newlyUnlocked;
    this.applyEquippedStickers(prog.profile.equippedStickers);
    this.onProfileUpdated?.();

    const res = saveRankingEntry({
      score: this.score,
      repairs: this.repairs,
      maxCombo: this.maxCombo,
      integrityLeft: Math.round(this.integrity),
      durationSec: this.durationSec,
      gameMode: this.gameMode,
      mode: this.vrActive ? 'vr' : 'desktop',
      outcome,
    });
    this.isNewRecord = res.isNewRecord;
    this.lastRunId = res.saved.id;
    this.sayQuip(outcome === 'victory' ? 'victory' : 'collapse', true);
    this.onRankingSaved(res.isNewRecord);
    this.emitSnapshot(true);
  }

  private spawnBurst(origin: THREE.Vector3, kind: 'spark' | 'steam' | 'mint' | 'coffee', count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.kind = kind;
      p.pos.copy(origin);
      p.pos.x += (Math.random() - 0.5) * 0.12;
      p.pos.y += (Math.random() - 0.5) * 0.12;
      p.pos.z += (Math.random() - 0.5) * 0.12;
      const spd = kind === 'steam' ? 0.55 + Math.random() * 0.65 : 1.1 + Math.random() * 1.9;
      p.vel.set(
        (Math.random() - 0.5) * spd * 1.4,
        (kind === 'steam' ? 0.35 : 0.25) + Math.random() * spd * 0.85,
        (Math.random() - 0.25) * spd,
      );
      p.maxLife = kind === 'steam' ? 0.9 + Math.random() * 0.5 : 0.45 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.scale = kind === 'steam' ? 1.8 : kind === 'coffee' ? 1.15 : 0.85;
      spawned++;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.vrActive) return;
    const tick = () => {
      if (this.disposed || this.vrActive) return;
      const now = performance.now();
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      this.stepAndRender(Math.min(Math.max(rawDt, 0.001), 0.05));
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepAndRender(dt: number): void {
    this.elapsed += dt;

    // Alert timer decay
    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) {
        this.alertMessage = null;
        this.emitSnapshot(true);
      }
    }

    // Robot quip speech bubble decay
    if (this.robotQuipTimer > 0) {
      this.robotQuipTimer -= dt;
      if (this.robotQuipTimer <= 0) {
        this.robotQuip = null;
        this.emitSnapshot(true);
      }
    }

    // Score popup decay
    if (this.scorePopupTimer > 0) {
      this.scorePopupTimer -= dt;
      if (this.scorePopupTimer <= 0) {
        this.scorePopup = null;
        this.emitSnapshot(true);
      }
    }

    // Tutorial Step 3 auto-complete timer
    if (this.tutorialStep === 3 && this.tutorialStep3Timer > 0) {
      this.tutorialStep3Timer -= dt;
      if (this.tutorialStep3Timer <= 0) {
        this.dismissTutorial();
      }
    }

    // Coffee visor & 3D glass stain gradual drip decay
    if (this.coffeeSplash > 0) {
      this.coffeeSplash = Math.max(0, this.coffeeSplash - dt * 0.125);
      const stainMat = this.cabin.coffeeGlassStain.material as THREE.MeshBasicMaterial;
      stainMat.opacity = this.coffeeSplash * 0.88;
      if (this.coffeeSplash <= 0.01) {
        this.coffeeSplash = 0;
        this.cabin.coffeeGlassStain.visible = false;
      }
    }

    // Brief tactile hitstop freezes simulation progression without killing camera polish
    const simDt = this.hitstopTimer > 0 ? 0 : dt;
    if (this.hitstopTimer > 0) this.hitstopTimer -= dt;

    // Animate exterior planet & satellite
    this.cabin.planetGroup.rotation.y += dt * 0.015;
    this.cabin.satellite.position.x = -5.0 + ((this.elapsed * 0.32) % 10.5);
    this.cabin.satellite.position.y = 2.15 + Math.sin(this.elapsed * 0.55) * 0.18;
    this.cabin.satellite.rotation.z = Math.sin(this.elapsed * 0.4) * 0.14;

    // Animate exterior meteor streaks when Meteor Shower chaos is active
    if (this.activeChaos?.kind === 'meteor') {
      for (let i = 0; i < this.cabin.meteorStreaks.length; i++) {
        const m = this.cabin.meteorStreaks[i];
        m.position.x += dt * (11 + (i % 3) * 3.5);
        m.position.y -= dt * (6.2 + (i % 2) * 2.4);
        if (m.position.y < -3.5 || m.position.x > 9.5) {
          m.position.set(-7.5 - (i % 3) * 1.4, 4.8 + (i % 4) * 1.1, -9.2 - (i % 3) * 2.2);
        }
      }
    }

    // Assistant Robot Buoy / Custom GLB idle float + comical panic reaction
    const activeCountForRobot = STATION_ORDER.filter((k) => this.faults[k].active).length;
    if (activeCountForRobot > 0 && this.phase === 'playing') {
      const panicFreq = 4.5 + activeCountForRobot * 2.2;
      this.cabin.customGlbMount.position.y = 1.58 + Math.sin(this.elapsed * panicFreq) * 0.065;
      this.cabin.customGlbMount.rotation.z = Math.sin(this.elapsed * (panicFreq * 1.4)) * 0.14;
      const firstActive = STATION_ORDER.find((k) => this.faults[k].active);
      const targetRobotYaw =
        firstActive === 'leak' || firstActive === 'fuse' ? -0.55 : firstActive === 'valve' || firstActive === 'breaker' ? 0.55 : 0;
      this.cabin.customGlbMount.rotation.y = THREE.MathUtils.damp(this.cabin.customGlbMount.rotation.y, targetRobotYaw, 5, dt);
    } else {
      this.cabin.customGlbMount.position.y = 1.56 + Math.sin(this.elapsed * 1.5) * 0.045;
      this.cabin.customGlbMount.rotation.z = THREE.MathUtils.damp(this.cabin.customGlbMount.rotation.z, 0, 6, dt);
      const idleYaw = Math.sin(this.elapsed * 0.6) * 0.35;
      this.cabin.customGlbMount.rotation.y = THREE.MathUtils.damp(this.cabin.customGlbMount.rotation.y, idleYaw, 3.5, dt);
    }
    if (this.customMixer) {
      this.customMixer.update(dt);
    }

    // Adaptive procedural synth music driver
    const musicIntensity = Math.min(
      1,
      this.combo * 0.14 + activeCountForRobot * 0.22 + (this.gameMode === 'nightmare' ? 0.22 : 0),
    );
    this.sound.setMusicState(
      this.phase === 'playing',
      musicIntensity,
      this.activeChaos?.kind === 'overdrive',
      this.timeLeft <= 15 || this.integrity <= 30,
    );

    // Active simulation updates
    if (this.phase === 'playing' && simDt > 0) {
      this.updatePlayingSimulation(simDt);
    }

    // Update XR controllers & desktop held prop / hover reticle
    this.updateXRControllers(dt);
    this.updateDesktopHeldProp(dt);
    this.updateDesktopHover();

    // Update physics props (zero-g / reverse-g floating & wrench percussive maintenance)
    this.updateProps(simDt || dt * 0.25);

    // Update station visuals (beacons, arrows, hull LEDs, blackout lighting, headlamp)
    this.updateStationVisuals(dt);

    // Update particles
    this.updateParticles(dt);

    // Update camera (desktop or spectator)
    if (!this.vrActive) {
      this.updateDesktopCamera(dt);
    }

    // Refresh diegetic overhead bulkhead screen (~6 Hz)
    if (this.elapsed - this.lastDisplayUpdate > 0.16) {
      this.lastDisplayUpdate = this.elapsed;
      const activeCount = STATION_ORDER.filter((k) => this.faults[k].active).length;
      drawBulkheadDisplay(
        this.cabin.display.ctx,
        this.cabin.display.texture,
        this.timeLeft,
        this.integrity,
        activeCount,
        this.phase,
        this.language,
        this.activeChaos?.label ?? null,
      );
    }

    this.renderer.render(this.scene, this.camera);

    // Throttled snapshot to React HUD (<= 10 Hz)
    if (this.elapsed - this.lastSnapshotEmit > 0.1) {
      this.emitSnapshot(false);
    }
  }

  private updatePlayingSimulation(dt: number): void {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endShift('victory');
      return;
    }

    // Final-10-seconds adrenaline countdown audio & Boya-Bot quip
    const secCeil = Math.ceil(this.timeLeft);
    if (secCeil <= 10 && secCeil < this.lastCountdownSec && secCeil > 0) {
      this.lastCountdownSec = secCeil;
      this.sound.playCountdownTick(secCeil <= 3);
      if (secCeil <= 3) this.pulseHaptics(0.4, 45);
      if (secCeil === 10) {
        this.sayQuip('final_countdown', true);
      }
    }

    // Surprise Chaos Micro-Events every ~20 seconds
    if (this.activeChaos) {
      this.activeChaos.timeLeft -= dt;
      if (this.activeChaos.kind === 'meteor') {
        this.meteorImpactTimer -= dt;
        if (this.meteorImpactTimer <= 0) {
          this.meteorImpactTimer = 2.1 + this.rng() * 0.8;
          this.sound.playMeteorImpact();
          this.pulseHaptics(0.85, 130);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.055);
          for (const p of this.cabin.props) {
            if (!p.grabbed) {
              p.velocity.x += (this.rng() - 0.5) * 1.2;
              p.velocity.y += 0.45 + this.rng() * 0.55;
              p.velocity.z += (this.rng() - 0.5) * 1.1;
            }
          }
          const curFaults = STATION_ORDER.filter((k) => this.faults[k].active).length;
          if (!this.meteorExtraFaultFired && curFaults < 2) {
            this.meteorExtraFaultFired = true;
            this.triggerRandomFault();
          }
        }
      }
      if (this.activeChaos.timeLeft <= 0) {
        this.clearChaosEvent();
        this.chaosCooldown = 18.5 + this.rng() * 3.5;
        this.emitSnapshot(true);
      }
    } else if (this.timeLeft > 11) {
      this.chaosCooldown -= dt;
      if (this.chaosCooldown <= 0) {
        this.triggerChaosEvent();
      }
    }

    // Smooth difficulty ramp across the 60–90s shift (accelerated in Nightmare)
    const isNightmare = this.gameMode === 'nightmare';
    const progressRatio = 1 - this.timeLeft / this.durationSec;
    const maxConcurrent = isNightmare
      ? progressRatio < 0.25
        ? 2
        : progressRatio < 0.65
          ? 3
          : 4
      : progressRatio < 0.3
        ? 1
        : progressRatio < 0.65
          ? 2
          : 3;
    const activeFaults = STATION_ORDER.filter((k) => this.faults[k].active);

    if (activeFaults.length < maxConcurrent) {
      this.nextFaultTimer -= dt;
      if (this.nextFaultTimer <= 0) {
        this.triggerRandomFault();
        const baseGap = isNightmare ? 3.1 - progressRatio * 1.5 : 4.2 - progressRatio * 2.1;
        this.nextFaultTimer = Math.max(0.95, baseGap) + this.rng() * 1.25;
      }
    }

    // Continuous desktop hold repair (tactile smooth progress!)
    if (this.desktopActiveStation && this.faults[this.desktopActiveStation].active) {
      const k = this.desktopActiveStation;
      if (k === 'valve') {
        this.advanceFault('valve', dt * 0.68);
        if (Math.random() < dt * 8) this.sound.playValveTick();
      } else if (k === 'leak') {
        this.advanceFault('leak', dt * (this.desktopHeldProp?.isTape ? 0.92 : 0.62));
      } else if (k === 'fuse') {
        this.advanceFault('fuse', dt * 0.65);
      }
    }

    // Fault progression & damage
    let totalDamageRate = 0;
    let steamAmount = 0;
    const severitySpeed = isNightmare ? 1.32 : 1.0;
    for (const k of activeFaults) {
      const f = this.faults[k];
      f.severity = Math.min(1, f.severity + dt * (0.048 + progressRatio * 0.032) * severitySpeed);
      totalDamageRate += (1.4 + f.severity * 2.4) * (isNightmare ? 1.2 : 1.0);

      f.sparkTimer -= dt;
      if (f.sparkTimer <= 0) {
        const origin = this.cabin.stations[k].focusPoint;
        if (k === 'leak' || k === 'valve') {
          this.spawnBurst(origin, 'steam', 3);
          f.sparkTimer = 0.14;
        } else {
          this.spawnBurst(origin, 'spark', 4);
          if (Math.random() < 0.35) this.sound.playSpark();
          f.sparkTimer = 0.55;
        }
      }

      if (k === 'leak' || k === 'valve') steamAmount += 0.5 + f.severity * 0.5;
    }

    this.sound.setSteamIntensity(Math.min(1, steamAmount));

    if (activeFaults.length > 0) {
      this.integrity = Math.max(0, this.integrity - totalDamageRate * dt);
      if (this.faults.leak.active || this.faults.valve.active) {
        this.pressure = Math.max(15, this.pressure - dt * (4.5 + steamAmount * 4.5));
      }
      if (!this.lowHullWarned && this.integrity > 0 && this.integrity < 30) {
        this.lowHullWarned = true;
        this.sayQuip('low_hull', true);
      }
      if (this.integrity <= 0) {
        this.endShift('collapse');
      }
    } else {
      // Gentle recovery when all stations are green
      this.pressure = Math.min(100, this.pressure + dt * 7);
    }

    // Check combo decay if idle too long with severe faults
    if (activeFaults.some((k) => this.faults[k].severity > 0.72) && this.combo > 0) {
      this.combo = 0;
    }
  }

  private updateXRControllers(dt: number): void {
    if (!this.vrActive) return;
    for (let idx = 0; idx < this.controllers.length; idx++) {
      const rig = this.controllers[idx];
      if (!rig.active) continue;

      // Smooth articulated space-glove finger curl when gripping/selecting
      const targetCurl = rig.selecting || rig.heldProp ? 1.12 : 0.14;
      rig.fingerGroup.rotation.x = THREE.MathUtils.damp(rig.fingerGroup.rotation.x, targetCurl, 16, dt);

      this.setRayFromXRController(rig.ray);
      const hits = this.raycaster.intersectObjects(this.clickTargets, true);
      if (hits.length > 0) {
        rig.cursor.position.set(0, 0, -Math.min(hits[0].distance, 3.0));
        const propId = hits[0].object.userData.propId as string | undefined;
        const station = hits[0].object.userData.station as FaultKind | undefined;
        const nextKey = propId ? `p:${propId}` : station ? `s:${station}` : null;
        if (nextKey && nextKey !== rig.hoveredKey) {
          rig.hoveredKey = nextKey;
          this.pulseHaptics(0.14, 18, idx);
        }
        if (station && this.faults[station].active) {
          rig.lineMat.color.setHex(0xeab308);
          rig.cursorMat.color.setHex(0xd63638);
        } else if (propId) {
          rig.lineMat.color.setHex(0x38bdf8);
          rig.cursorMat.color.setHex(0x7dd3fc);
        } else {
          rig.lineMat.color.setHex(0xf26419);
          rig.cursorMat.color.setHex(0xeab308);
        }
      } else {
        rig.cursor.position.set(0, 0, -1.6);
        rig.hoveredKey = null;
        rig.lineMat.color.setHex(0xf26419);
        rig.cursorMat.color.setHex(0xeab308);
      }

      _v1.set(0, 0, -0.75).applyMatrix4(rig.ray.matrixWorld);
      rig.vel.subVectors(_v1, rig.lastPos).divideScalar(Math.max(dt, 0.008));
      rig.lastPos.copy(_v1);

      // Wave controller briskly in VR to wipe coffee off visor!
      if (this.coffeeSplash > 0.12 && rig.vel.length() > 2.2) {
        this.wipeCoffee();
      }

      if (rig.heldProp) {
        rig.heldProp.group.position.lerp(_v1, 1 - Math.exp(-16 * dt));
      }
      if (rig.selecting && rig.activeStation && this.faults[rig.activeStation].active) {
        if (rig.activeStation !== 'breaker') {
          this.advanceFault(rig.activeStation, dt * 0.72);
          if (rig.activeStation === 'valve' && Math.random() < dt * 7) {
            this.sound.playValveTick();
            this.pulseHaptics(0.24, 22, idx);
          }
        }
      }
    }
  }

  private updateDesktopHover(): void {
    if (this.vrActive || this.phase !== 'playing' || this.draggingLook || this.desktopHeldProp) {
      if (this.hoverLabel !== null) {
        this.hoverLabel = null;
        this.hoverAction = null;
        this.lastHoverKey = null;
      }
      return;
    }
    if (this.elapsed - this.lastHoverCheck < 0.08) return;
    this.lastHoverCheck = this.elapsed;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickTargets, true);
    if (hits.length === 0) {
      this.hoverLabel = null;
      this.hoverAction = null;
      this.lastHoverKey = null;
      return;
    }

    const hit = hits[0];
    const station = hit.object.userData.station as FaultKind | undefined;
    const propId = hit.object.userData.propId as string | undefined;
    const ui = UI_COPY[this.language];

    if (station && this.faults[station].active) {
      const key = `s:${station}`;
      if (this.lastHoverKey !== key) {
        this.lastHoverKey = key;
        this.sound.playHoverTick();
      }
      this.hoverLabel = FAULT_COPY[this.language][station].label;
      this.hoverAction = station === 'breaker' ? ui.hoverBreaker : ui.hoverRepair;
      return;
    }

    if (propId) {
      const prop = this.cabin.props.find((p) => p.id === propId);
      if (prop) {
        const key = `p:${propId}`;
        if (this.lastHoverKey !== key) {
          this.lastHoverKey = key;
          this.sound.playHoverTick();
        }
        const propNamesEn: Record<string, string> = {
          duct_tape: 'Industrial Tape',
          spare_fuse: 'Spare Fuse',
          coffee_mug: 'Zero-G Coffee Mug',
          wrench: 'Orbital Wrench',
        };
        this.hoverLabel = this.language === 'en' ? (propNamesEn[prop.id] ?? prop.label) : prop.label;
        this.hoverAction = ui.hoverGrab;
        return;
      }
    }

    this.hoverLabel = null;
    this.hoverAction = null;
    this.lastHoverKey = null;
  }

  private updateDesktopHeldProp(dt: number): void {
    if (!this.desktopHeldProp || this.vrActive) return;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    _v1.copy(this.raycaster.ray.origin).addScaledVector(this.raycaster.ray.direction, this.grabDistance);
    // Clamp inside cabin
    _v1.x = THREE.MathUtils.clamp(_v1.x, CABIN_BOUNDS.minX + 0.12, CABIN_BOUNDS.maxX - 0.12);
    _v1.y = THREE.MathUtils.clamp(_v1.y, CABIN_BOUNDS.minY + 0.1, CABIN_BOUNDS.maxY - 0.12);
    _v1.z = THREE.MathUtils.clamp(_v1.z, CABIN_BOUNDS.minZ + 0.12, CABIN_BOUNDS.maxZ - 0.15);

    this.heldVel.subVectors(_v1, this.lastHeldWorld).divideScalar(Math.max(dt, 0.01));
    this.lastHeldWorld.copy(_v1);
    this.desktopHeldProp.group.position.lerp(_v1, 1 - Math.exp(-18 * dt));
    this.desktopHeldProp.group.rotation.y += dt * 1.4;
  }

  private updateProps(dt: number): void {
    const forceZeroG = this.activeChaos?.kind === 'zero-g';
    const forceReverseG = this.activeChaos?.kind === 'reverse-g';
    const lowG = forceZeroG || forceReverseG ? 1 : 1 - Math.max(0, Math.min(1, (this.pressure - 20) / 80));
    const gravity = forceReverseG
      ? 3.6
      : forceZeroG
        ? 0.06
        : THREE.MathUtils.lerp(-5.8, -0.18, lowG);
    const deskTopY = 1.02;

    for (const p of this.cabin.props) {
      if (p.grabbed) continue;

      const nearHome =
        p.group.position.distanceTo(p.homePos) < 0.08 &&
        p.velocity.lengthSq() < 0.01 &&
        lowG < 0.25 &&
        !forceReverseG;

      if (nearHome && this.phase !== 'playing') {
        p.group.position.y = THREE.MathUtils.damp(p.group.position.y, p.homePos.y, 6, dt);
        continue;
      }

      if (lowG > 0.28 && !forceReverseG && Math.random() < dt * lowG * 0.8) {
        p.velocity.x += (Math.random() - 0.5) * 0.55;
        p.velocity.y += (0.25 + Math.random() * 0.5) * lowG;
        p.velocity.z += (Math.random() - 0.5) * 0.4;
        p.angVel.x += (Math.random() - 0.5) * 1.6;
        p.angVel.y += (Math.random() - 0.5) * 1.6;
      }

      if (nearHome && lowG <= 0.25) continue;

      p.velocity.y += gravity * dt;
      p.velocity.multiplyScalar(Math.pow(lowG > 0.35 ? 0.92 : 0.72, dt));
      p.group.position.addScaledVector(p.velocity, dt);
      p.group.rotation.x += p.angVel.x * dt;
      p.group.rotation.y += p.angVel.y * dt;
      p.group.rotation.z += p.angVel.z * dt;
      p.angVel.multiplyScalar(Math.pow(0.84, dt));

      // Console desk surface bounce
      if (
        p.group.position.z < -0.95 &&
        p.group.position.z > -2.0 &&
        Math.abs(p.group.position.x) < 1.5 &&
        p.group.position.y - p.radius < deskTopY &&
        p.velocity.y < 0 &&
        p.group.position.y > deskTopY - 0.22
      ) {
        const impact = Math.abs(p.velocity.y);
        p.group.position.y = deskTopY + p.radius * 0.4;
        p.velocity.y *= -0.42;
        if (impact > 0.75) this.sound.playDrop(impact);
      }

      // Cabin bounds bounce
      const pos = p.group.position;
      let bounced = 0;
      let hitFrontGlass = false;
      if (pos.x - p.radius < CABIN_BOUNDS.minX) {
        pos.x = CABIN_BOUNDS.minX + p.radius;
        bounced = Math.max(bounced, Math.abs(p.velocity.x));
        p.velocity.x = Math.abs(p.velocity.x) * 0.58;
      } else if (pos.x + p.radius > CABIN_BOUNDS.maxX) {
        pos.x = CABIN_BOUNDS.maxX - p.radius;
        bounced = Math.max(bounced, Math.abs(p.velocity.x));
        p.velocity.x = -Math.abs(p.velocity.x) * 0.58;
      }
      if (pos.y - p.radius < CABIN_BOUNDS.minY) {
        pos.y = CABIN_BOUNDS.minY + p.radius;
        bounced = Math.max(bounced, Math.abs(p.velocity.y));
        p.velocity.y = Math.abs(p.velocity.y) * 0.48;
      } else if (pos.y + p.radius > CABIN_BOUNDS.maxY) {
        pos.y = CABIN_BOUNDS.maxY - p.radius;
        bounced = Math.max(bounced, Math.abs(p.velocity.y));
        p.velocity.y = -Math.abs(p.velocity.y) * 0.52;
      }
      if (pos.z - p.radius < CABIN_BOUNDS.minZ) {
        pos.z = CABIN_BOUNDS.minZ + p.radius;
        const zImpact = Math.abs(p.velocity.z);
        bounced = Math.max(bounced, zImpact);
        if (pos.y > 1.05 && Math.abs(pos.x) < 1.55 && zImpact > 0.72) {
          hitFrontGlass = true;
        }
        p.velocity.z = zImpact * 0.58;
      } else if (pos.z + p.radius > CABIN_BOUNDS.maxZ) {
        pos.z = CABIN_BOUNDS.maxZ - p.radius;
        bounced = Math.max(bounced, Math.abs(p.velocity.z));
        p.velocity.z = -Math.abs(p.velocity.z) * 0.58;
      }
      if (bounced > 0.85) this.sound.playDrop(bounced);

      // Percussive Wrench Maintenance Easter Egg!
      if (p.id === 'wrench' && this.phase === 'playing' && p.velocity.length() > 1.0) {
        if (this.faults.valve.active && pos.distanceTo(this.cabin.stations.valve.focusPoint) < 0.6) {
          this.triggerWrenchBonk('valve');
          p.velocity.multiplyScalar(-0.45);
        } else if (
          this.faults.breaker.active &&
          pos.distanceTo(this.cabin.stations.breaker.focusPoint) < 0.6
        ) {
          this.triggerWrenchBonk('breaker');
          p.velocity.multiplyScalar(-0.45);
        }
      }

      // Physical coffee splash when the mug slams the viewport glass or flies into the visor!
      if (p.id === 'coffee_mug' && this.phase === 'playing') {
        const nearVisor = pos.z > -0.35 && pos.y > 1.12 && p.velocity.length() > 0.88;
        if (hitFrontGlass || nearVisor) {
          this.triggerCoffeeSplash();
        }
      }
    }
  }

  private updateStationVisuals(dt: number): void {
    const blink = (Math.sin(this.elapsed * 10) + 1) * 0.5;
    let maxAlert = 0;

    for (const k of STATION_ORDER) {
      const st = this.cabin.stations[k];
      const f = this.faults[k];

      if (f.active) {
        maxAlert = Math.max(maxAlert, 0.4 + f.severity * 0.6);
        st.beaconMat.emissiveIntensity = 0.35 + blink * 2.2;
      } else {
        st.beaconMat.emissiveIntensity = 0.14;
      }

      if (k === 'leak') {
        if (st.crackGroup) st.crackGroup.visible = f.active;
        if (st.patchMeshes) {
          st.patchMeshes.forEach((m, idx) => {
            m.visible = f.active && f.progress > (idx + 0.5) / 3.4;
          });
        }
      } else if (k === 'fuse') {
        if (st.fuseSeatedMesh) st.fuseSeatedMesh.visible = !f.active || f.progress > 0.82;
        if (st.fuseSocketGlow) {
          st.fuseSocketGlow.color.setHex(f.active ? 0xeab308 : 0x2b6cb0);
          st.fuseSocketGlow.emissive.setHex(f.active ? 0xf26419 : 0x2b6cb0);
          st.fuseSocketGlow.emissiveIntensity = f.active ? 0.6 + blink * 1.4 : 0.35;
        }
        // Animate dynamic energy core inside seated fuse
        if (this.fuseRepairFlash > 0) this.fuseRepairFlash = Math.max(0, this.fuseRepairFlash - dt);
        if (this.seatedFuseEnergy) {
          const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.2);
          const flash = this.fuseRepairFlash > 0;
          const hex = flash ? 0x4ade80 : 0x38bdf8;
          this.seatedFuseEnergy.coreMat.color.setHex(hex);
          this.seatedFuseEnergy.coreMat.emissive.setHex(hex);
          this.seatedFuseEnergy.coreMat.emissiveIntensity = flash ? 2.8 : 1.35 + pulse * 0.85;
          this.seatedFuseEnergy.ringMat.emissive.setHex(hex);
          this.seatedFuseEnergy.ringMat.emissiveIntensity = 1.1 + pulse * 0.7;
          this.seatedFuseEnergy.haloMat.color.setHex(hex);
          this.seatedFuseEnergy.haloMat.opacity = flash ? 0.52 : 0.22 + pulse * 0.16;
          this.seatedFuseEnergy.ringsGroup.position.y = Math.sin(this.elapsed * 5.0) * 0.012;
        }
        // Animate dynamic energy core inside spare / flying fuse prop
        if (this.propFuseEnergy) {
          const spareProp = this.cabin.props.find((p) => p.id === 'spare_fuse');
          const nearSocket =
            Boolean(spareProp) &&
            spareProp!.group.position.distanceTo(st.focusPoint) < 0.85;
          if (f.active && !nearSocket) {
            // Unstable blown amber/orange flicker while flying loose
            const flicker = Math.sin(this.elapsed * 29) * Math.cos(this.elapsed * 13) > -0.15 ? 1 : 0.12;
            const hex = 0xf26419;
            this.propFuseEnergy.coreMat.color.setHex(hex);
            this.propFuseEnergy.coreMat.emissive.setHex(hex);
            this.propFuseEnergy.coreMat.emissiveIntensity = 0.18 + flicker * 1.15;
            this.propFuseEnergy.ringMat.emissive.setHex(0xeab308);
            this.propFuseEnergy.ringMat.emissiveIntensity = flicker * 0.9;
            this.propFuseEnergy.haloMat.color.setHex(0xf26419);
            this.propFuseEnergy.haloMat.opacity = flicker * 0.25;
          } else {
            // Charged cyan/electric blue when held near socket or on standby
            const surge = f.active && nearSocket ? 1.0 : 0.0;
            const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * (surge ? 9.0 : 3.5));
            const hex = surge ? 0x4ade80 : 0x38bdf8;
            this.propFuseEnergy.coreMat.color.setHex(hex);
            this.propFuseEnergy.coreMat.emissive.setHex(hex);
            this.propFuseEnergy.coreMat.emissiveIntensity = (surge ? 2.2 : 1.1) + pulse * 0.8;
            this.propFuseEnergy.ringMat.emissive.setHex(hex);
            this.propFuseEnergy.ringMat.emissiveIntensity = 0.9 + pulse * 0.7;
            this.propFuseEnergy.haloMat.color.setHex(hex);
            this.propFuseEnergy.haloMat.opacity = (surge ? 0.42 : 0.2) + pulse * 0.14;
            this.propFuseEnergy.ringsGroup.position.y = Math.sin(this.elapsed * 4.5) * 0.01;
          }
        }
      } else if (k === 'valve') {
        if (st.valveWheel) {
          const spinning = f.active && (this.desktopActiveStation === 'valve' || this.controllers.some((c) => c.selecting && c.activeStation === 'valve'));
          if (spinning) {
            st.valveWheel.rotation.z -= dt * 4.8;
          } else if (f.active) {
            st.valveWheel.rotation.z += Math.sin(this.elapsed * 22) * dt * 0.8;
          }
        }
        if (st.valveNeedle) {
          const targetAngle = f.active ? -1.45 * (1 - f.progress) : 1.15;
          st.valveNeedle.rotation.z = THREE.MathUtils.damp(st.valveNeedle.rotation.z, targetAngle, 6, dt);
        }
      } else if (k === 'breaker') {
        if (st.breakerCover) {
          const targetCover = f.active && f.coverOpen ? -1.85 : 0;
          st.breakerCover.rotation.x = THREE.MathUtils.damp(st.breakerCover.rotation.x, targetCover, 11, dt);
        }
        if (st.breakerLever) {
          const targetLever = f.active ? -0.78 : 0.72;
          st.breakerLever.rotation.x = THREE.MathUtils.damp(st.breakerLever.rotation.x, targetLever, 12, dt);
        }
        if (st.breakerLampMat) {
          const hex = f.active ? 0xd63638 : 0x16a34a;
          st.breakerLampMat.color.setHex(hex);
          st.breakerLampMat.emissive.setHex(hex);
          st.breakerLampMat.emissiveIntensity = f.active ? 0.7 + blink * 1.1 : 0.9;
        }
      }
    }

    // Animate floating 3D directional warning chevrons above active stations
    for (const k of STATION_ORDER) {
      const arrow = this.cabin.stationArrows[k];
      const f = this.faults[k];
      arrow.visible = f.active && this.phase === 'playing';
      if (arrow.visible) {
        const baseY = (arrow.userData.baseY as number | undefined) ?? arrow.position.y;
        arrow.position.y = baseY + Math.sin(this.elapsed * 6.5) * 0.055;
        arrow.rotation.y += dt * 3.0;
      }
    }

    // Diegetic console hull integrity LEDs
    const ledHex = this.integrity > 55 ? 0x16a34a : this.integrity > 25 ? 0xeab308 : 0xd63638;
    this.cabin.hullLedMat.color.setHex(ledHex);
    this.cabin.hullLedMat.emissive.setHex(ledHex);
    this.cabin.hullLedMat.emissiveIntensity = this.integrity <= 25 ? 0.5 + blink * 1.4 : 1.05;

    // Dynamic cabin lighting for Blackout, Reverse-G, Overdrive & Zero-G
    const isBlackout = this.activeChaos?.kind === 'blackout';
    const isReverseG = this.activeChaos?.kind === 'reverse-g';

    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, isBlackout ? 0.12 : 1.05, 6, dt);
    this.keyLight.intensity = THREE.MathUtils.damp(this.keyLight.intensity, isBlackout ? 0.1 : 2.0, 6, dt);
    this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, isBlackout ? 0.08 : 0.9, 6, dt);
    this.headlamp.intensity = THREE.MathUtils.damp(this.headlamp.intensity, isBlackout ? 5.2 : 0, 8, dt);

    if (isBlackout) {
      this.cabin.lightStripMat.emissive.setHex(0xef4444);
      this.cabin.lightStripMat.emissiveIntensity = 0.08 + blink * 0.14;
      this.cabin.alarmLights[0].color.setHex(0xd63638);
      this.cabin.alarmLights[1].color.setHex(0xf26419);
      this.cabin.alarmLights[0].intensity = 0.35 + blink * 1.15;
      this.cabin.alarmLights[1].intensity = 0.35 + (1 - blink) * 1.15;
    } else if (isReverseG) {
      this.cabin.lightStripMat.emissive.setHex(0xc084fc);
      this.cabin.lightStripMat.emissiveIntensity = 1.05;
      this.cabin.alarmLights[0].color.setHex(0xc084fc);
      this.cabin.alarmLights[1].color.setHex(0xa855f7);
      this.cabin.alarmLights[0].intensity = 0.95 + blink * 1.3;
      this.cabin.alarmLights[1].intensity = 0.95 + (1 - blink) * 1.3;
    } else if (this.activeChaos?.kind === 'overdrive') {
      this.cabin.lightStripMat.emissive.setHex(0xfef08a);
      this.cabin.lightStripMat.emissiveIntensity = 1.25;
      this.cabin.alarmLights[0].color.setHex(0xeab308);
      this.cabin.alarmLights[1].color.setHex(0x38bdf8);
      this.cabin.alarmLights[0].intensity = 0.8 + blink * 2.2;
      this.cabin.alarmLights[1].intensity = 0.8 + (1 - blink) * 2.2;
    } else if (this.activeChaos?.kind === 'zero-g') {
      this.cabin.lightStripMat.emissive.setHex(0x7dd3fc);
      this.cabin.lightStripMat.emissiveIntensity = 1.1;
      this.cabin.alarmLights[0].color.setHex(0x38bdf8);
      this.cabin.alarmLights[1].color.setHex(0x60a5fa);
      this.cabin.alarmLights[0].intensity = Math.max(0.75, maxAlert * 1.8);
      this.cabin.alarmLights[1].intensity = Math.max(0.75, maxAlert * 1.8);
    } else {
      this.cabin.lightStripMat.emissive.setHex(0xfff1d6);
      this.cabin.lightStripMat.emissiveIntensity = 0.85;
      this.cabin.alarmLights[0].color.setHex(0xf26419);
      this.cabin.alarmLights[1].color.setHex(0xd63638);
      this.cabin.alarmLights[0].intensity = maxAlert * (0.4 + blink * 2.1);
      this.cabin.alarmLights[1].intensity = maxAlert * (0.4 + (1 - blink) * 2.1);
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const lifeRatio = p.life / p.maxLife;
      if (p.kind === 'spark') {
        p.vel.y -= 4.2 * dt;
        _col.setHex(lifeRatio > 0.5 ? 0xfef08a : 0xf26419);
      } else if (p.kind === 'steam') {
        p.vel.multiplyScalar(Math.pow(0.45, dt));
        _col.setHex(0xe2e8f0);
      } else if (p.kind === 'coffee') {
        p.vel.y -= 2.6 * dt;
        _col.setHex(lifeRatio > 0.4 ? 0x6b3616 : 0x3b1c0a);
      } else {
        p.vel.y -= 1.2 * dt;
        _col.setHex(0x4ade80);
      }
      p.pos.addScaledVector(p.vel, dt);
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(this.elapsed * 3 + i, this.elapsed * 2, i);
      const sc = p.scale * (p.kind === 'steam' ? 1.5 - lifeRatio * 0.7 : lifeRatio);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _col);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateDesktopCamera(dt: number): void {
    // Title screen slow atmospheric pan
    if (this.phase === 'title' && this.cameraMode === 'first-person') {
      const targetPos = _v1.set(Math.sin(this.elapsed * 0.28) * 0.28, 1.52 + Math.cos(this.elapsed * 0.2) * 0.04, 0.52);
      this.camera.position.lerp(targetPos, 1 - Math.exp(-3.5 * dt));
      _v2.set(Math.sin(this.elapsed * 0.18) * 0.15, 1.44, -1.65);
      this.camera.lookAt(_v2);
      return;
    }

    if (this.cameraMode === 'spectator-cabin') {
      // Stabilized wide corner shot (zero dizzy shake for TikTok/YouTube clips!)
      _v1.set(-1.75, 2.08, 0.92);
      this.camera.position.lerp(_v1, 1 - Math.exp(-4.0 * dt));
      _v2.set(0.18, 1.32, -1.45);
      this.camera.lookAt(_v2);
      return;
    }

    if (this.cameraMode === 'spectator-orbit') {
      const a = Math.sin(this.elapsed * 0.42) * 0.72;
      _v1.set(Math.sin(a) * 1.95, 1.85 + Math.cos(this.elapsed * 0.35) * 0.18, Math.cos(a) * 1.15 - 0.15);
      this.camera.position.lerp(_v1, 1 - Math.exp(-3.5 * dt));
      _v2.set(0, 1.36, -1.35);
      this.camera.lookAt(_v2);
      return;
    }

    // Standard first-person desktop play with keyboard pan
    if (this.heldKeys.has('KeyQ') || this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA')) {
      this.targetYaw = Math.min(0.82, this.targetYaw + dt * 1.5);
    }
    if (this.heldKeys.has('KeyE') || this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD')) {
      this.targetYaw = Math.max(-0.82, this.targetYaw - dt * 1.5);
    }
    if (this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW')) {
      this.targetPitch = Math.min(0.45, this.targetPitch + dt * 1.1);
    }
    if (this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS')) {
      this.targetPitch = Math.max(-0.48, this.targetPitch - dt * 1.1);
    }

    this.camYaw = THREE.MathUtils.damp(this.camYaw, this.targetYaw, 10, dt);
    this.camPitch = THREE.MathUtils.damp(this.camPitch, this.targetPitch, 10, dt);

    // Subtle decaying impact camera shake
    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.001) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.015, dt);
    }

    _v1.set(sx, 1.48 + sy, 0.35);
    this.camera.position.lerp(_v1, 1 - Math.exp(-8 * dt));
    _q1.setFromEuler(new THREE.Euler(this.camPitch, this.camYaw, 0, 'YXZ'));
    this.camera.quaternion.copy(_q1);
  }

  private computeOffscreenFaults(): OffscreenFaultHint[] {
    if (this.phase !== 'playing' || this.vrActive || this.cameraMode !== 'first-person') return [];
    const results: OffscreenFaultHint[] = [];
    this.camera.getWorldDirection(_v1);
    _v1.y = 0;
    if (_v1.lengthSq() < 0.0001) return results;
    _v1.normalize();
    // Horizontal right vector: forward × up(0,1,0)
    _v2.set(-_v1.z, 0, _v1.x).normalize();

    const camPos = this.camera.position;
    for (const k of STATION_ORDER) {
      if (!this.faults[k].active) continue;
      _v3.subVectors(this.cabin.stations[k].focusPoint, camPos);
      _v3.y = 0;
      if (_v3.lengthSq() < 0.001) continue;
      _v3.normalize();
      const forwardDot = _v1.dot(_v3);
      const rightDot = _v2.dot(_v3);
      // Outside ~32° half-FOV horizontally -> show directional edge pointer
      if (forwardDot < 0.85 || Math.abs(rightDot) > 0.52) {
        results.push({
          id: k,
          side: rightDot >= 0 ? 'right' : 'left',
          label: FAULT_COPY[this.language][k].shortLabel,
        });
      }
    }
    return results;
  }

  private emitSnapshot(force: boolean): void {
    if (!force && this.elapsed - this.lastSnapshotEmit < 0.08) return;
    this.lastSnapshotEmit = this.elapsed;

    const faultCopy = FAULT_COPY[this.language];
    const activeFaults: ActiveFaultSummary[] = STATION_ORDER.filter((k) => this.faults[k].active).map((k) => ({
      id: k,
      label: faultCopy[k].shortLabel,
      actionHint:
        k === 'breaker' && this.faults[k].coverOpen
          ? faultCopy[k].breakerStep2
          : faultCopy[k].actionHint,
      severity: this.faults[k].severity,
      progress: this.faults[k].progress,
    }));

    const propNamesEn: Record<string, string> = {
      duct_tape: 'Industrial Tape',
      spare_fuse: 'Spare Fuse',
      coffee_mug: 'Zero-G Coffee Mug',
      wrench: 'Orbital Wrench',
    };
    const holdingItem = this.desktopHeldProp
      ? this.language === 'en'
        ? (propNamesEn[this.desktopHeldProp.id] ?? this.desktopHeldProp.label)
        : this.desktopHeldProp.label
      : null;

    this.onSnapshot({
      language: this.language,
      phase: this.phase,
      gameMode: this.gameMode,
      dailyCode: this.dailyInfo.code,
      durationSec: this.durationSec,
      timeLeft: this.timeLeft,
      integrity: this.integrity,
      pressure: this.pressure,
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      repairs: this.repairs,
      mode: this.vrActive ? 'vr' : 'desktop',
      vrSupported: this.vrSupported,
      vrActive: this.vrActive,
      cameraMode: this.cameraMode,
      aspect916: this.aspect916,
      hudHidden: this.hudHidden,
      muted: this.sound.isMuted(),
      musicEnabled: this.sound.isMusicEnabled(),
      holdingItem,
      hoverLabel: this.hoverLabel,
      hoverAction: this.hoverAction,
      focusedStation: this.focusedStation,
      activeFaults,
      offscreenFaults: this.computeOffscreenFaults(),
      activeChaos: this.activeChaos ? { ...this.activeChaos } : null,
      robotQuip: this.robotQuip ? { ...this.robotQuip } : null,
      scorePopup: this.scorePopup ? { ...this.scorePopup } : null,
      coffeeSplash: this.coffeeSplash,
      coffeeSplashesThisRun: this.coffeeSplashesThisRun,
      tutorialStep: this.tutorialStep,
      alertMessage: this.alertMessage,
      outcome: this.outcome,
      rank: this.rank,
      isNewRecord: this.isNewRecord,
      lastRunId: this.lastRunId,
      newlyUnlocked: this.newlyUnlocked,
    });
  }

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (this.vrActive) return;
    this.updatePointerNdc(e);
    this.pointerDown = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.phase === 'title') {
      this.draggingLook = true;
      return;
    }
    if (this.phase !== 'playing') return;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickTargets, true);
    if (hits.length > 0) {
      const hit = hits[0];
      const propId = hit.object.userData.propId as string | undefined;
      const station = hit.object.userData.station as FaultKind | undefined;

      // Prioritize station if directly clicking active fault
      if (station && this.faults[station].active) {
        this.desktopActiveStation = station;
        this.focusedStation = station;
        this.handleStationTap(station);
        return;
      }

      if (propId) {
        const prop = this.cabin.props.find((p) => p.id === propId);
        if (prop && prop.grabbable) {
          this.desktopHeldProp = prop;
          prop.grabbed = true;
          this.grabDistance = Math.max(0.75, Math.min(2.1, hit.distance));
          this.lastHeldWorld.copy(prop.group.position);
          this.sound.playGrab();
          this.onTutorialGrabProp();
          this.emitSnapshot(true);
          return;
        }
      }

      if (station) {
        this.desktopActiveStation = station;
        this.focusedStation = station;
        this.handleStationTap(station);
        return;
      }
    }

    this.draggingLook = true;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.vrActive) return;
    this.updatePointerNdc(e);
    if (this.draggingLook && this.cameraMode === 'first-person') {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.targetYaw = THREE.MathUtils.clamp(this.targetYaw - dx * 0.0042, -0.82, 0.82);
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * 0.0038, -0.48, 0.45);
    }
  };

  private readonly onPointerUp = (): void => {
    this.pointerDown = false;
    this.draggingLook = false;
    this.desktopActiveStation = null;

    if (this.desktopHeldProp) {
      const p = this.desktopHeldProp;
      if (p.isFuse && this.faults.fuse.active) {
        if (p.group.position.distanceTo(this.cabin.stations.fuse.focusPoint) < 0.65) {
          this.completeFault(
            'fuse',
            150,
            this.language === 'en' ? 'Fuse snapped in!' : '¡Fusible encajado!',
          );
          this.resetPropHome(p);
          this.desktopHeldProp = null;
          this.emitSnapshot(true);
          return;
        }
      }
      if (p.isTape && this.faults.leak.active) {
        if (p.group.position.distanceTo(this.cabin.stations.leak.focusPoint) < 0.72) {
          this.advanceFault('leak', 0.48);
          this.sound.playTapeApply();
        }
      }
      p.grabbed = false;
      p.velocity.copy(this.heldVel).clampLength(0, 6.0);
      p.angVel.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
      this.desktopHeldProp = null;
      this.emitSnapshot(true);
    }
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    // Ignore typing in input elements
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.heldKeys.add(e.code);

    if (e.code === 'Escape') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if ((e.code === 'Enter' || e.code === 'Space') && (this.phase === 'title' || this.phase === 'ended')) {
      e.preventDefault();
      this.startShift();
      return;
    }

    if (e.code === 'KeyC') {
      this.cycleCameraMode();
      return;
    }
    if (e.code === 'KeyV') {
      this.setHudHidden(!this.hudHidden);
      return;
    }
    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (e.code === 'KeyF' && this.coffeeSplash > 0.05) {
      this.wipeCoffee();
      return;
    }

    if (e.code === 'Digit1') this.focusStation('leak');
    else if (e.code === 'Digit2') this.focusStation('fuse');
    else if (e.code === 'Digit3') this.focusStation('valve');
    else if (e.code === 'Digit4') this.focusStation('breaker');
    else if (e.code === 'Space' && this.phase === 'playing' && this.focusedStation) {
      e.preventDefault();
      this.handleStationTap(this.focusedStation);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.heldKeys.clear();
    this.draggingLook = false;
    this.desktopActiveStation = null;
    if (this.desktopHeldProp) {
      this.desktopHeldProp.grabbed = false;
      this.desktopHeldProp = null;
    }
  };

  private readonly onResize = (): void => {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private readonly onGlContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost(true);
  };

  private readonly onGlContextRestored = (): void => {
    this.onContextLost(false);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    dom.addEventListener('webglcontextlost', this.onGlContextLost);
    dom.addEventListener('webglcontextrestored', this.onGlContextRestored);
    void this.pointerDown;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.renderer.setAnimationLoop(null);

    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      try {
        navigator.xr.removeEventListener('sessiongranted', this.onXRSessionGranted);
      } catch {
        // Ignore if unsupported
      }
    }

    if (this.xrSession) {
      void this.xrSession.end();
      this.xrSession = null;
    }

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    dom.removeEventListener('webglcontextlost', this.onGlContextLost);
    dom.removeEventListener('webglcontextrestored', this.onGlContextRestored);

    this.clearCustomGlb();
    this.sound.dispose();

    this.cabin.disposables.geometries.forEach((g) => g.dispose());
    this.cabin.disposables.materials.forEach((m) => m.dispose());
    this.cabin.disposables.textures.forEach((t) => t.dispose());
    this.stickerTextures.forEach((t) => t.dispose());
    this.controllerGeos.forEach((g) => g.dispose());
    this.controllerMats.forEach((m) => m.dispose());
    this.bundledGeos.forEach((g) => g.dispose());
    this.bundledMats.forEach((m) => m.dispose());
    this.bundledTexs.forEach((t) => t.dispose());
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.renderer.dispose();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
