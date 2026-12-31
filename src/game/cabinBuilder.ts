import * as THREE from 'three';
import {
  createBulkheadDisplayCanvas,
  createClipboardTexture,
  createCoffeeStainTexture,
  createFloorGrateTexture,
  createFloorMatTexture,
  createGaugeDialTexture,
  createHazardStripeTexture,
  createPanelTexture,
  createPlanetTexture,
  createStationLabelTexture,
} from './textures';
import type { FaultKind } from './types';

export interface FloatingProp {
  id: string;
  label: string;
  group: THREE.Group;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  velocity: THREE.Vector3;
  angVel: THREE.Vector3;
  radius: number;
  isFuse?: boolean;
  isTape?: boolean;
  grabbable: boolean;
  grabbed: boolean;
}

export interface StationVisuals {
  kind: FaultKind;
  anchor: THREE.Group;
  hitbox: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  focusPoint: THREE.Vector3;
  cameraLookTarget: THREE.Vector3;
  // Fault-specific animated parts
  patchMeshes?: THREE.Mesh[];
  crackGroup?: THREE.Group;
  fuseSocketGlow?: THREE.MeshStandardMaterial;
  fuseSeatedMesh?: THREE.Group;
  valveWheel?: THREE.Group;
  valveNeedle?: THREE.Object3D;
  breakerCover?: THREE.Group;
  breakerLever?: THREE.Group;
  breakerLampMat?: THREE.MeshStandardMaterial;
}

export interface CabinAssembly {
  root: THREE.Group;
  planetGroup: THREE.Group;
  satellite: THREE.Group;
  stars: THREE.InstancedMesh;
  stations: Record<FaultKind, StationVisuals>;
  props: FloatingProp[];
  customGlbMount: THREE.Group;
  defaultBuoy: THREE.Group;
  alarmLights: THREE.PointLight[];
  lightStripMat: THREE.MeshStandardMaterial;
  hullLedMat: THREE.MeshStandardMaterial;
  stationArrows: Record<FaultKind, THREE.Mesh>;
  stickerSlots: THREE.Mesh[];
  coffeeGlassStain: THREE.Mesh;
  meteorStreaks: THREE.Mesh[];
  display: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    texture: THREE.CanvasTexture;
  };
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export function buildCabin(maxAniso: number): CabinAssembly {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackT = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Shared retro-futuristic NASA-punk textures
  const ivoryPanelTex = trackT(createPanelTexture('#E7E5DF', '#8F9AA6', maxAniso));
  ivoryPanelTex.repeat.set(2, 1);
  const slatePanelTex = trackT(createPanelTexture('#2D3A47', '#18212B', maxAniso));
  const hazardTex = trackT(createHazardStripeTexture(maxAniso));
  const floorTex = trackT(createFloorGrateTexture(maxAniso));
  const planetTex = trackT(createPlanetTexture(maxAniso));
  const gaugeTex = trackT(createGaugeDialTexture(maxAniso));
  const clipboardTex = trackT(createClipboardTexture(maxAniso));

  // Shared PBR Materials (varied roughness >= 0.25 & metalness)
  const matIvory = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ivoryPanelTex,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const matIvorySolid = trackM(
    new THREE.MeshStandardMaterial({ color: 0xe7e5df, roughness: 0.58, metalness: 0.06 }),
  );
  const matAluminum = trackM(
    new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.28, metalness: 0.85 }),
  );
  const matSlate = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: slatePanelTex,
      roughness: 0.52,
      metalness: 0.35,
    }),
  );
  const matGraphite = trackM(
    new THREE.MeshStandardMaterial({ color: 0x1f2a36, roughness: 0.45, metalness: 0.48 }),
  );
  const matFloor = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.72,
      metalness: 0.42,
    }),
  );
  const matHazard = trackM(
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: hazardTex, roughness: 0.66, metalness: 0.05 }),
  );
  const matOrange = trackM(
    new THREE.MeshStandardMaterial({ color: 0xf26419, roughness: 0.34, metalness: 0.22 }),
  );
  const matRed = trackM(
    new THREE.MeshStandardMaterial({ color: 0xd63638, roughness: 0.32, metalness: 0.28 }),
  );
  const matCobalt = trackM(
    new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.36, metalness: 0.3 }),
  );
  const matYellow = trackM(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, metalness: 0.05 }),
  );
  const matCopper = trackM(
    new THREE.MeshStandardMaterial({ color: 0xc87d4b, roughness: 0.24, metalness: 0.92 }),
  );
  const matRubber = trackM(
    new THREE.MeshStandardMaterial({ color: 0x22272c, roughness: 0.9, metalness: 0.0 }),
  );
  const matGlass = trackM(
    new THREE.MeshPhysicalMaterial({
      color: 0xbde0fe,
      transparent: true,
      opacity: 0.14,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  const matCoverGlass = trackM(
    new THREE.MeshPhysicalMaterial({
      color: 0xffe4b5,
      transparent: true,
      opacity: 0.36,
      roughness: 0.12,
      metalness: 0.05,
      depthWrite: false,
    }),
  );
  const matMintGlow = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  );

  // ---- ORBITAL EXTERIOR (Planet + Sunlit Clouds + Stars + Satellite) ----
  const planetGroup = new THREE.Group();
  planetGroup.position.set(1.6, -7.8, -14.5);
  const planetMesh = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(7.2, 48, 36)),
    trackM(
      new THREE.MeshStandardMaterial({
        map: planetTex,
        roughness: 0.82,
        metalness: 0.05,
      }),
    ),
  );
  planetGroup.add(planetMesh);
  // Subtle atmosphere halo ring
  const halo = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(7.42, 36, 24)),
    trackM(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    ),
  );
  planetGroup.add(halo);
  root.add(planetGroup);

  // Instanced Starfield
  const starCount = 260;
  const starGeo = trackG(new THREE.SphereGeometry(0.06, 6, 6));
  const starMat = trackM(new THREE.MeshBasicMaterial({ color: 0xf4f1e6 }));
  const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const theta = (Math.random() - 0.5) * Math.PI * 1.4;
    const phi = (Math.random() - 0.3) * Math.PI * 0.9;
    const dist = 24 + Math.random() * 14;
    dummy.position.set(
      Math.sin(theta) * Math.cos(phi) * dist,
      Math.sin(phi) * dist + 2,
      -Math.cos(theta) * Math.cos(phi) * dist,
    );
    const sc = 0.55 + Math.random() * 1.45;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(i % 9 === 0 ? 0xfde68a : i % 7 === 0 ? 0xbae6fd : 0xf4f1e6);
    stars.setColorAt(i, cTmp);
  }
  stars.instanceMatrix.needsUpdate = true;
  if (stars.instanceColor) stars.instanceColor.needsUpdate = true;
  stars.computeBoundingSphere();
  root.add(stars);

  // Distant retro satellite gliding outside window
  const satellite = new THREE.Group();
  const satBody = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.28, 0.32, 0.85, 12)), matAluminum);
  satBody.rotation.z = Math.PI / 2;
  const satBand = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12)), matOrange);
  satBand.rotation.z = Math.PI / 2;
  const wingGeo = trackG(new THREE.BoxGeometry(0.95, 0.04, 0.38));
  const satWingMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.25, metalness: 0.78 }));
  const wingL = new THREE.Mesh(wingGeo, satWingMat);
  wingL.position.set(0, 0, 0.65);
  const wingR = new THREE.Mesh(wingGeo, satWingMat);
  wingR.position.set(0, 0, -0.65);
  satellite.add(satBody, satBand, wingL, wingR);
  satellite.position.set(-4.5, 2.3, -9.2);
  satellite.rotation.set(0.25, 0.4, -0.15);
  root.add(satellite);

  // ---- CABIN SHELL (Bright Orbital Retro-Futuristic Interior) ----
  // Floor
  const floor = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.2, 0.14, 4.4)), matFloor);
  floor.position.set(0, -0.07, -0.35);
  floor.receiveShadow = true;
  root.add(floor);

  // VR Room-Scale Cockpit Center Orientation Mat
  const floorMatTex = trackT(createFloorMatTexture(maxAniso));
  const vrFloorMat = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(1.18, 1.18)),
    trackM(
      new THREE.MeshBasicMaterial({
        map: floorMatTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
  );
  vrFloorMat.rotation.x = -Math.PI / 2;
  vrFloorMat.position.set(0, 0.005, 0.15);
  root.add(vrFloorMat);

  // Ceiling with overhead light bars
  const ceiling = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.2, 0.16, 4.4)), matIvory);
  ceiling.position.set(0, 2.86, -0.35);
  root.add(ceiling);

  const lightStripGeo = trackG(new THREE.BoxGeometry(1.4, 0.05, 0.16));
  const lightStripMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xfff8eb, emissive: 0xfff4d6, emissiveIntensity: 1.5, roughness: 0.2 }),
  );
  [-1.05, 1.05].forEach((lx) => {
    const housing = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.52, 0.08, 0.24)), matGraphite);
    housing.position.set(lx, 2.75, -0.95);
    const bar = new THREE.Mesh(lightStripGeo, lightStripMat);
    bar.position.set(lx, 2.72, -0.95);
    root.add(housing, bar);
  });

  // Back wall (behind player so orbit / spectator views stay enclosed)
  const backWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.2, 2.9, 0.18)), matIvory);
  backWall.position.set(0, 1.4, 1.85);
  root.add(backWall);

  // Side walls (angled subtly inward toward front viewport)
  const leftWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 2.9, 4.4)), matIvory);
  leftWall.position.set(-2.55, 1.4, -0.35);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 2.9, 4.4)), matIvory);
  rightWall.position.set(2.55, 1.4, -0.35);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // Front Bulkhead around Panoramic Viewport
  const frontLower = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.2, 1.15, 0.22)), matIvory);
  frontLower.position.set(0, 0.56, -2.18);
  frontLower.receiveShadow = true;
  const frontUpper = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.2, 0.62, 0.22)), matIvory);
  frontUpper.position.set(0, 2.52, -2.18);
  const frontSideL = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.02, 1.18, 0.22)), matIvory);
  frontSideL.position.set(-2.09, 1.72, -2.18);
  const frontSideR = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.02, 1.18, 0.22)), matIvory);
  frontSideR.position.set(2.09, 1.72, -2.18);
  root.add(frontLower, frontUpper, frontSideL, frontSideR);

  // Window frame mullions (thick NASA-punk rounded feel)
  const mullionH = trackG(new THREE.BoxGeometry(3.26, 0.1, 0.28));
  const mullTop = new THREE.Mesh(mullionH, matGraphite);
  mullTop.position.set(0, 2.24, -2.16);
  const mullBot = new THREE.Mesh(mullionH, matGraphite);
  mullBot.position.set(0, 1.16, -2.16);
  const mullVGeo = trackG(new THREE.BoxGeometry(0.1, 1.18, 0.28));
  const mullL = new THREE.Mesh(mullVGeo, matGraphite);
  mullL.position.set(-1.58, 1.7, -2.16);
  const mullR = new THREE.Mesh(mullVGeo, matGraphite);
  mullR.position.set(1.58, 1.7, -2.16);
  root.add(mullTop, mullBot, mullL, mullR);

  // Viewport Glass (subtle reflection, depthWrite off)
  const glassPane = new THREE.Mesh(trackG(new THREE.PlaneGeometry(3.12, 1.04)), matGlass);
  glassPane.position.set(0, 1.7, -2.19);
  glassPane.renderOrder = 2;
  root.add(glassPane);

  // 3D Coffee Stain Decal on Viewport Glass (fades in when coffee mug splashes!)
  const coffeeStainTex = trackT(createCoffeeStainTexture(maxAniso));
  const coffeeGlassStain = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(1.55, 0.92)),
    trackM(
      new THREE.MeshBasicMaterial({
        map: coffeeStainTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    ),
  );
  coffeeGlassStain.position.set(0.14, 1.68, -2.165);
  coffeeGlassStain.renderOrder = 3;
  coffeeGlassStain.visible = false;
  root.add(coffeeGlassStain);

  // Exterior Meteor Streaks (activated during the Meteor Shower chaos event)
  const meteorStreaks: THREE.Mesh[] = [];
  const meteorGeo = trackG(new THREE.BoxGeometry(0.08, 0.08, 2.3));
  const meteorMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.92,
    }),
  );
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(meteorGeo, meteorMat);
    m.visible = false;
    m.position.set(-6 + i * 1.8, 4.5, -10.5 - (i % 3) * 2.2);
    m.rotation.set(0.28, -0.55, 0.35);
    root.add(m);
    meteorStreaks.push(m);
  }

  // Hazard trim bands
  const hazardFront = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.9, 0.12, 0.04)), matHazard);
  hazardFront.position.set(0, 0.98, -2.06);
  root.add(hazardFront);

  // Structural ribs
  const ribGeo = trackG(new THREE.BoxGeometry(0.14, 2.9, 0.16));
  [-2.35, 2.35].forEach((rx) => {
    [-1.4, -0.1, 1.15].forEach((rz) => {
      const rib = new THREE.Mesh(ribGeo, matGraphite);
      rib.position.set(rx, 1.4, rz);
      root.add(rib);
    });
  });

  // Main curved-feel desk / console wraparound (stepped cleanly to avoid Z-fighting)
  const centerDesk = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.6, 0.14, 0.95)), matSlate);
  centerDesk.position.set(0, 0.94, -1.62);
  centerDesk.castShadow = true;
  centerDesk.receiveShadow = true;
  const centerBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.4, 0.92, 0.65)), matGraphite);
  centerBase.position.set(0, 0.44, -1.78);
  // Machined graphite junction flanges on both ends of centerDesk
  const seamCapGeo = trackG(new THREE.BoxGeometry(0.055, 0.165, 0.99));
  const seamCapL = new THREE.Mesh(seamCapGeo, matGraphite);
  seamCapL.position.set(-1.31, 0.935, -1.62);
  const seamCapR = new THREE.Mesh(seamCapGeo, matGraphite);
  seamCapR.position.set(1.31, 0.935, -1.62);
  root.add(centerDesk, centerBase, seamCapL, seamCapR);

  // Side wings stepped 4cm below centerDesk top (zero coplanar overlap)
  const leftWing = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.92, 0.13, 1.5)), matSlate);
  leftWing.position.set(-1.66, 0.905, -1.04);
  leftWing.rotation.y = 0.44;
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  const leftBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.72, 0.88, 1.4)), matGraphite);
  leftBase.position.set(-1.72, 0.42, -1.04);
  leftBase.rotation.y = 0.44;
  root.add(leftWing, leftBase);

  const rightWing = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.92, 0.13, 1.5)), matSlate);
  rightWing.position.set(1.66, 0.905, -1.04);
  rightWing.rotation.y = -0.44;
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  const rightBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.72, 0.88, 1.4)), matGraphite);
  rightBase.position.set(1.72, 0.42, -1.04);
  rightBase.rotation.y = -0.44;
  root.add(rightWing, rightBase);

  // Decorative chunky retro console keys (InstancedMesh)
  const keyGeo = trackG(new THREE.BoxGeometry(0.08, 0.04, 0.07));
  const keyMat = trackM(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 }));
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, 24);
  const keyColors = [0xe7e5df, 0xf26419, 0x2b6cb0, 0xeab308, 0x16a34a, 0xd63638];
  for (let i = 0; i < 24; i++) {
    const col = i % 8;
    const row = Math.floor(i / 8);
    dummy.position.set(-0.42 + col * 0.12, 1.03, -1.52 - row * 0.11);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    keys.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(keyColors[(col + row * 2) % keyColors.length]);
    keys.setColorAt(i, cTmp);
  }
  keys.instanceMatrix.needsUpdate = true;
  if (keys.instanceColor) keys.instanceColor.needsUpdate = true;
  keys.computeBoundingSphere();
  root.add(keys);

  // Diegetic Hull Integrity LED Bar along center console front edge
  const hullLedMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x16a34a,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );
  const ledGeo = trackG(new THREE.BoxGeometry(0.11, 0.022, 0.026));
  for (let i = 0; i < 5; i++) {
    const led = new THREE.Mesh(ledGeo, hullLedMat);
    led.position.set(-0.34 + i * 0.17, 1.015, -1.16);
    root.add(led);
  }

  // Overhead Diegetic Bulkhead Timer Display
  const display = createBulkheadDisplayCanvas();
  textures.push(display.texture);
  const dispHousing = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.52, 0.44, 0.12)), matGraphite);
  dispHousing.position.set(0, 2.46, -2.02);
  const dispScreen = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(1.38, 0.34)),
    trackM(new THREE.MeshBasicMaterial({ map: display.texture })),
  );
  dispScreen.position.set(0, 2.46, -1.955);
  root.add(dispHousing, dispScreen);

  // Twin alarm beacon point lights (dim during calm, pulse when faults trigger)
  const alarmLightL = new THREE.PointLight(0xf26419, 0, 6, 2);
  alarmLightL.position.set(-1.3, 2.35, -1.2);
  const alarmLightR = new THREE.PointLight(0xd63638, 0, 6, 2);
  alarmLightR.position.set(1.3, 2.35, -1.2);
  root.add(alarmLightL, alarmLightR);

  // Helper to mount crisp station nameplate
  const addLabel = (parent: THREE.Group, code: string, title: string, accent: string, y: number, z: number) => {
    const tex = trackT(createStationLabelTexture(code, title, accent, maxAniso));
    const mesh = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(0.62, 0.155)),
      trackM(new THREE.MeshBasicMaterial({ map: tex })),
    );
    mesh.position.set(0, y, z);
    parent.add(mesh);
  };

  // =========================================================================
  // STATION 1: FUGA DE CASCO (Upper-Left Hull Hatch — Duct Tape Seal)
  // =========================================================================
  const leakAnchor = new THREE.Group();
  leakAnchor.position.set(-1.82, 1.58, -1.72);
  leakAnchor.rotation.y = 0.56;

  const leakPlate = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.76, 0.72, 0.08)), matAluminum);
  leakPlate.castShadow = true;
  const leakTrim = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.84, 0.8, 0.04)), matGraphite);
  leakTrim.position.z = -0.03;

  // Crack seam revealed when leaking
  const crackGroup = new THREE.Group();
  const crackMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x09131e, emissive: 0x38bdf8, emissiveIntensity: 0.25, roughness: 0.9 }),
  );
  const crack1 = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.42, 0.035, 0.03)), crackMat);
  crack1.rotation.z = 0.42;
  const crack2 = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.03, 0.03)), crackMat);
  crack2.position.set(0.06, -0.07, 0);
  crack2.rotation.z = -0.35;
  crackGroup.add(crack1, crack2);
  crackGroup.position.z = 0.045;
  crackGroup.visible = false;

  // Tape patches applied progressively
  const patchMeshes: THREE.Mesh[] = [];
  const tapeMat = trackM(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.08 }));
  const patchConfigs: Array<[number, number, number]> = [
    [0, 0.05, -0.35],
    [0.02, -0.04, 0.3],
    [0, 0, 0.05],
  ];
  patchConfigs.forEach(([px, py, rz], idx) => {
    const p = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.48, 0.095, 0.015)), tapeMat);
    p.position.set(px, py, 0.062 + idx * 0.008);
    p.rotation.z = rz;
    p.visible = false;
    crackGroup.add(p);
    patchMeshes.push(p);
  });

  const leakBeaconMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0xeab308, emissiveIntensity: 0.2, roughness: 0.25 }),
  );
  const leakBeaconBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.04, 0.14)), matGraphite);
  leakBeaconBase.position.set(0, 0.4, 0.02);
  const leakBeacon = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.055, 0.068, 0.09, 14)), leakBeaconMat);
  leakBeacon.position.set(0, 0.45, 0.02);
  leakAnchor.add(leakBeaconBase);
  const leakHit = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.95, 0.95, 0.35)),
    trackM(new THREE.MeshBasicMaterial({ visible: false })),
  );
  leakHit.userData.station = 'leak' as FaultKind;

  leakAnchor.add(leakTrim, leakPlate, crackGroup, leakBeacon, leakHit);
  addLabel(leakAnchor, '1', 'FUGA CASCO', '#EAB308', -0.49, 0.05);
  root.add(leakAnchor);

  // =========================================================================
  // STATION 2: CAJA DE FUSIBLES (Mid-Left Wing Console)
  // =========================================================================
  const fuseAnchor = new THREE.Group();
  fuseAnchor.position.set(-1.46, 1.32, -0.94);
  fuseAnchor.rotation.set(-0.18, 0.92, 0);

  const fuseBox = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.68, 0.48, 0.22)), matSlate);
  const fuseBezel = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.74, 0.54, 0.08)), matGraphite);
  fuseBezel.position.z = -0.08;
  const fusePedestal = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.46, 0.34, 0.22)), matGraphite);
  fusePedestal.position.set(0, -0.34, -0.06);
  fuseAnchor.add(fusePedestal);
  const fuseSocketGlow = trackM(
    new THREE.MeshStandardMaterial({ color: 0x2b6cb0, emissive: 0x2b6cb0, emissiveIntensity: 0.35, roughness: 0.3 }),
  );
  const socketRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.085, 0.018, 10, 22)), fuseSocketGlow);
  socketRing.position.set(0, 0, 0.115);

  // Metal prongs
  const prongGeo = trackG(new THREE.BoxGeometry(0.03, 0.05, 0.05));
  const pTop = new THREE.Mesh(prongGeo, matCopper);
  pTop.position.set(0, 0.1, 0.11);
  const pBot = new THREE.Mesh(prongGeo, matCopper);
  pBot.position.set(0, -0.1, 0.11);

  // Seated fuse mesh
  const fuseSeatedMesh = new THREE.Group();
  const fCapGeo = trackG(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 14));
  const fCore = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.038, 0.038, 0.16, 14)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x2b6cb0, emissiveIntensity: 0.85, roughness: 0.2 })),
  );
  const fCap1 = new THREE.Mesh(fCapGeo, matCopper);
  fCap1.position.y = 0.095;
  const fCap2 = new THREE.Mesh(fCapGeo, matCopper);
  fCap2.position.y = -0.095;
  fuseSeatedMesh.add(fCore, fCap1, fCap2);
  fuseSeatedMesh.position.set(0, 0, 0.13);

  const fuseBeaconMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x2b6cb0, emissive: 0x2b6cb0, emissiveIntensity: 0.2, roughness: 0.25 }),
  );
  const fuseBeaconBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.072, 0.082, 0.036, 14)), matGraphite);
  fuseBeaconBase.position.set(0, 0.268, 0.01);
  const fuseBeacon = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.062, 0.085, 14)), fuseBeaconMat);
  fuseBeacon.position.set(0, 0.312, 0.01);
  fuseAnchor.add(fuseBeaconBase);
  const fuseHit = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.9, 0.72, 0.45)),
    trackM(new THREE.MeshBasicMaterial({ visible: false })),
  );
  fuseHit.userData.station = 'fuse' as FaultKind;

  fuseAnchor.add(fuseBezel, fuseBox, socketRing, pTop, pBot, fuseSeatedMesh, fuseBeacon, fuseHit);
  addLabel(fuseAnchor, '2', 'FUSIBLE', '#2B6CB0', -0.34, 0.12);
  root.add(fuseAnchor);

  // =========================================================================
  // STATION 3: VÁLVULA DE VAPOR (Upper-Right Piping Cluster)
  // =========================================================================
  const valveAnchor = new THREE.Group();
  valveAnchor.position.set(1.78, 1.56, -1.7);
  valveAnchor.rotation.y = -0.56;

  // Copper piping arch using TubeGeometry
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, -0.55, -0.02),
    new THREE.Vector3(-0.34, 0.1, -0.02),
    new THREE.Vector3(0.34, 0.1, -0.02),
    new THREE.Vector3(0.34, -0.55, -0.02),
  ]);
  const pipeMesh = new THREE.Mesh(trackG(new THREE.TubeGeometry(pipeCurve, 28, 0.065, 14, false)), matCopper);
  const collar = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 16)), matAluminum);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.1, 0.03);

  // 6-spoke Red Industrial Valve Wheel
  const valveWheel = new THREE.Group();
  valveWheel.position.set(0, 0.1, 0.16);
  const rim = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.24, 0.035, 12, 28)), matRed);
  const hub = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 14)), matAluminum);
  hub.rotation.x = Math.PI / 2;
  valveWheel.add(rim, hub);
  const spokeGeo = trackG(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8));
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, matRed);
    spoke.rotation.z = (i * Math.PI) / 3;
    valveWheel.add(spoke);
  }

  // Analog Pressure Gauge beside wheel
  const gaugeBody = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20)), matGraphite);
  gaugeBody.rotation.x = Math.PI / 2;
  gaugeBody.position.set(0, 0.45, 0.02);
  const gaugeFace = new THREE.Mesh(
    trackG(new THREE.CircleGeometry(0.125, 20)),
    trackM(new THREE.MeshBasicMaterial({ map: gaugeTex })),
  );
  gaugeFace.position.set(0, 0.45, 0.055);
  const valveNeedle = new THREE.Group();
  valveNeedle.position.set(0, 0.45, 0.062);
  const needleMesh = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.015, 0.095, 0.008)),
    matRed,
  );
  needleMesh.position.y = 0.036;
  valveNeedle.add(needleMesh);

  const valveBeaconMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xd63638, emissive: 0xd63638, emissiveIntensity: 0.2, roughness: 0.25 }),
  );
  const valveBeaconBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.074, 0.086, 0.04, 14)), matGraphite);
  valveBeaconBase.rotation.x = Math.PI / 2;
  valveBeaconBase.position.set(0.32, 0.45, -0.02);
  const valveBeacon = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.055, 0.068, 0.09, 14)), valveBeaconMat);
  valveBeacon.rotation.x = Math.PI / 2;
  valveBeacon.position.set(0.32, 0.45, 0.035);
  valveAnchor.add(valveBeaconBase);
  const valveHit = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.95, 0.95, 0.45)),
    trackM(new THREE.MeshBasicMaterial({ visible: false })),
  );
  valveHit.userData.station = 'valve' as FaultKind;

  valveAnchor.add(pipeMesh, collar, valveWheel, gaugeBody, gaugeFace, valveNeedle, valveBeacon, valveHit);
  addLabel(valveAnchor, '3', 'VÁLVULA', '#D63638', -0.32, 0.11);
  root.add(valveAnchor);

  // =========================================================================
  // STATION 4: DISYUNTOR DE ENERGÍA (Mid-Right Console Pedestal)
  // =========================================================================
  const breakerAnchor = new THREE.Group();
  breakerAnchor.position.set(1.46, 1.32, -0.94);
  breakerAnchor.rotation.set(-0.18, -0.92, 0);

  const brkPanel = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.68, 0.5, 0.18)), matIvorySolid);
  const brkFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.74, 0.56, 0.08)), matGraphite);
  brkFrame.position.z = -0.06;
  const brkPedestal = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.46, 0.34, 0.22)), matGraphite);
  brkPedestal.position.set(0, -0.34, -0.05);
  breakerAnchor.add(brkPedestal);

  // Hinged lever assembly
  const breakerLever = new THREE.Group();
  breakerLever.position.set(0, -0.02, 0.1);
  const leverArm = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.055, 0.22, 0.04)), matAluminum);
  leverArm.position.set(0, 0.09, 0.04);
  const leverHandle = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.042, 0.042, 0.26, 14)), matOrange);
  leverHandle.rotation.z = Math.PI / 2;
  leverHandle.position.set(0, 0.18, 0.05);
  breakerLever.add(leverArm, leverHandle);
  breakerLever.rotation.x = 0.72; // starts in ON (down/healthy) position

  // Hinged translucent polycarbonate safety cover
  const breakerCover = new THREE.Group();
  breakerCover.position.set(0, 0.18, 0.11);
  const coverMesh = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.34, 0.12)), matCoverGlass);
  coverMesh.position.set(0, -0.15, 0.05);
  const coverRim = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.34, 0.03, 0.14)), matYellow);
  coverRim.position.set(0, -0.31, 0.05);
  breakerCover.add(coverMesh, coverRim);
  breakerCover.rotation.x = 0; // closed

  const breakerLampMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x16a34a, emissiveIntensity: 0.9, roughness: 0.25 }),
  );
  const brkLamp = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.048, 14, 14)), breakerLampMat);
  brkLamp.position.set(-0.22, 0.14, 0.1);

  const breakerBeaconMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xf26419, emissive: 0xf26419, emissiveIntensity: 0.2, roughness: 0.25 }),
  );
  const breakerBeaconBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.072, 0.082, 0.036, 14)), matGraphite);
  breakerBeaconBase.position.set(0, 0.278, 0.01);
  const breakerBeacon = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.062, 0.085, 14)), breakerBeaconMat);
  breakerBeacon.position.set(0, 0.322, 0.01);
  breakerAnchor.add(breakerBeaconBase);

  const breakerHit = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.92, 0.76, 0.45)),
    trackM(new THREE.MeshBasicMaterial({ visible: false })),
  );
  breakerHit.userData.station = 'breaker' as FaultKind;

  breakerAnchor.add(brkFrame, brkPanel, breakerLever, breakerCover, brkLamp, breakerBeacon, breakerHit);
  addLabel(breakerAnchor, '4', 'DISYUNTOR', '#F26419', -0.34, 0.11);
  root.add(breakerAnchor);

  const stations: Record<FaultKind, StationVisuals> = {
    leak: {
      kind: 'leak',
      anchor: leakAnchor,
      hitbox: leakHit,
      beaconMat: leakBeaconMat,
      focusPoint: new THREE.Vector3(-1.72, 1.56, -1.58),
      cameraLookTarget: new THREE.Vector3(-1.82, 1.56, -1.72),
      crackGroup,
      patchMeshes,
    },
    fuse: {
      kind: 'fuse',
      anchor: fuseAnchor,
      hitbox: fuseHit,
      beaconMat: fuseBeaconMat,
      focusPoint: new THREE.Vector3(-1.34, 1.32, -0.84),
      cameraLookTarget: new THREE.Vector3(-1.46, 1.32, -0.94),
      fuseSocketGlow,
      fuseSeatedMesh,
    },
    valve: {
      kind: 'valve',
      anchor: valveAnchor,
      hitbox: valveHit,
      beaconMat: valveBeaconMat,
      focusPoint: new THREE.Vector3(1.66, 1.62, -1.56),
      cameraLookTarget: new THREE.Vector3(1.78, 1.62, -1.7),
      valveWheel,
      valveNeedle,
    },
    breaker: {
      kind: 'breaker',
      anchor: breakerAnchor,
      hitbox: breakerHit,
      beaconMat: breakerBeaconMat,
      focusPoint: new THREE.Vector3(1.34, 1.32, -0.84),
      cameraLookTarget: new THREE.Vector3(1.46, 1.32, -0.94),
      breakerCover,
      breakerLever,
      breakerLampMat,
    },
  };

  // =========================================================================
  // FLOATING & GRABBABLE ZERO-G PROPS (Comedy Physics!)
  // =========================================================================
  const props: FloatingProp[] = [];
  const registerProp = (
    id: string,
    label: string,
    group: THREE.Group,
    homePos: THREE.Vector3,
    homeRot: THREE.Euler,
    radius: number,
    opts?: { isFuse?: boolean; isTape?: boolean; grabbable?: boolean },
  ) => {
    group.position.copy(homePos);
    group.rotation.copy(homeRot);
    group.userData.propId = id;
    group.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.propId = id;
      }
    });
    root.add(group);
    props.push({
      id,
      label,
      group,
      homePos: homePos.clone(),
      homeRot: homeRot.clone(),
      velocity: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius,
      isFuse: opts?.isFuse,
      isTape: opts?.isTape,
      grabbable: opts?.grabbable ?? true,
      grabbed: false,
    });
  };

  // 1. Industrial Duct Tape Roll (key prop for fixing leaks!)
  const tapeGroup = new THREE.Group();
  const tapeOuter = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.11, 0.11, 0.085, 22, 1, false)), matYellow);
  const tapeCore = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.056, 0.056, 0.09, 18)), matIvorySolid);
  const tapeBand = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.11, 0.008, 8, 22)), matGraphite);
  tapeBand.rotation.x = Math.PI / 2;
  tapeGroup.add(tapeOuter, tapeCore, tapeBand);
  registerProp(
    'duct_tape',
    'Cinta industrial',
    tapeGroup,
    new THREE.Vector3(-0.78, 1.07, -1.32),
    new THREE.Euler(0, 0.3, 0),
    0.12,
    { isTape: true },
  );

  // 2. Spare Cobalt Fuse on console rack
  const makeFuseProp = () => {
    const fg = new THREE.Group();
    const core = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 16)),
      trackM(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x2b6cb0, emissiveIntensity: 0.65, roughness: 0.2 })),
    );
    const c1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.049, 0.049, 0.05, 16)), matCopper);
    c1.position.y = 0.098;
    const c2 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.049, 0.049, 0.05, 16)), matCopper);
    c2.position.y = -0.098;
    fg.add(core, c1, c2);
    return fg;
  };
  registerProp(
    'spare_fuse',
    'Fusible de repuesto',
    makeFuseProp(),
    new THREE.Vector3(-0.5, 1.07, -1.35),
    new THREE.Euler(0, 0, Math.PI / 2),
    0.11,
    { isFuse: true },
  );

  // 3. Space Coffee Mug (classic comedy zero-g prop!)
  const mugGroup = new THREE.Group();
  const mugBody = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.068, 0.062, 0.14, 18)), matIvorySolid);
  const mugRim = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.068, 0.008, 8, 18)), matCobalt);
  mugRim.rotation.x = Math.PI / 2;
  mugRim.position.y = 0.07;
  const mugHandle = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.042, 0.01, 8, 14, Math.PI)), matCobalt);
  mugHandle.position.set(0.062, 0, 0);
  mugHandle.rotation.z = -Math.PI / 2;
  const coffee = new THREE.Mesh(
    trackG(new THREE.CircleGeometry(0.058, 14)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.18 })),
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.055;
  mugGroup.add(mugBody, mugRim, mugHandle, coffee);
  registerProp('coffee_mug', 'Taza de café', mugGroup, new THREE.Vector3(0.56, 1.08, -1.34), new THREE.Euler(0, -0.4, 0), 0.09);

  // 4. Forged Wrench
  const wrenchGroup = new THREE.Group();
  const wShaft = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.042, 0.018, 0.28)), matAluminum);
  const wGrip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.048, 0.024, 0.11)), matOrange);
  wGrip.position.z = 0.08;
  const wJaw = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.045, 0.016, 8, 14, Math.PI * 1.45)), matAluminum);
  wJaw.rotation.x = Math.PI / 2;
  wJaw.rotation.z = Math.PI * 0.28;
  wJaw.position.z = -0.15;
  wrenchGroup.add(wShaft, wGrip, wJaw);
  registerProp('wrench', 'Llave inglesa', wrenchGroup, new THREE.Vector3(0.84, 1.04, -1.28), new THREE.Euler(0, 0.65, 0), 0.14);

  // 5. Retro Checklist Clipboard
  const boardGroup = new THREE.Group();
  const boardBack = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.24, 0.016, 0.3)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.78 })),
  );
  const paper = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(0.21, 0.26)),
    trackM(new THREE.MeshStandardMaterial({ map: clipboardTex, roughness: 0.85 })),
  );
  paper.rotation.x = -Math.PI / 2;
  paper.position.y = 0.009;
  const clip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.09, 0.028, 0.036)), matAluminum);
  clip.position.set(0, 0.016, -0.13);
  boardGroup.add(boardBack, paper, clip);
  registerProp('clipboard', 'Lista de turno', boardGroup, new THREE.Vector3(0.24, 1.03, -1.26), new THREE.Euler(0, -0.18, 0), 0.15);

  // 6. Three loose hexagonal bolts
  const nutGeo = trackG(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 6));
  [
    [-0.18, 1.03, -1.22],
    [0.06, 1.03, -1.18],
    [0.39, 1.03, -1.42],
  ].forEach(([nx, ny, nz], idx) => {
    const ng = new THREE.Group();
    const nm = new THREE.Mesh(nutGeo, idx % 2 === 0 ? matCopper : matAluminum);
    ng.add(nm);
    registerProp(`nut_${idx}`, 'Tuerca suelta', ng, new THREE.Vector3(nx, ny, nz), new THREE.Euler(0, idx * 0.8, 0), 0.045);
  });

  // =========================================================================
  // CUSTOM GLB INSPECTION MOUNT (Default retro orbital buoy / replaces cleanly)
  // =========================================================================
  const customGlbMount = new THREE.Group();
  customGlbMount.position.set(0, 1.56, -1.42);
  const defaultBuoy = new THREE.Group();
  const bBody = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.11, 1)), matIvorySolid);
  const bRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.145, 0.016, 10, 24)), matOrange);
  bRing.rotation.x = Math.PI / 2;
  const bEye = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.042, 14, 14)), matMintGlow);
  bEye.position.z = 0.098;
  const bAntenna = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8)), matGraphite);
  bAntenna.position.y = 0.15;
  defaultBuoy.add(bBody, bRing, bEye, bAntenna);
  customGlbMount.add(defaultBuoy);
  root.add(customGlbMount);

  // =========================================================================
  // 3D COCKPIT STICKER SLOTS (Equip unlocked stickers directly on console!)
  // =========================================================================
  const stickerGeo = trackG(new THREE.PlaneGeometry(0.32, 0.16));
  const stickerTransforms: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
    { pos: [-1.02, 1.16, -2.01], rot: [0, 0, 0.06] },
    { pos: [1.02, 1.16, -2.01], rot: [0, 0, -0.05] },
    { pos: [-0.94, 1.016, -1.27], rot: [-Math.PI / 2, 0, 0.14] },
    { pos: [0.94, 1.016, -1.27], rot: [-Math.PI / 2, 0, -0.11] },
  ];
  const stickerSlots: THREE.Mesh[] = stickerTransforms.map(({ pos, rot }) => {
    const mat = trackM(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const mesh = new THREE.Mesh(stickerGeo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  });

  // =========================================================================
  // DIEGETIC 3D STATION DIRECTIONAL WARNING CHEVRONS (Visible in VR & Desktop)
  // =========================================================================
  const arrowGeo = trackG(new THREE.ConeGeometry(0.085, 0.19, 4));
  arrowGeo.rotateX(Math.PI); // Point downward toward station
  const makeStationArrow = (hex: number, pos: THREE.Vector3) => {
    const mat = trackM(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      }),
    );
    const mesh = new THREE.Mesh(arrowGeo, mat);
    mesh.position.copy(pos);
    mesh.userData.baseY = pos.y;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  };
  const stationArrows: Record<FaultKind, THREE.Mesh> = {
    leak: makeStationArrow(0xeab308, new THREE.Vector3(-1.76, 2.24, -1.64)),
    fuse: makeStationArrow(0x38bdf8, new THREE.Vector3(-1.42, 1.84, -0.9)),
    valve: makeStationArrow(0xd63638, new THREE.Vector3(1.72, 2.24, -1.62)),
    breaker: makeStationArrow(0xf26419, new THREE.Vector3(1.42, 1.84, -0.9)),
  };

  // Unused var safeguard check
  void matRubber;

  return {
    root,
    planetGroup,
    satellite,
    stars,
    stations,
    props,
    customGlbMount,
    defaultBuoy,
    alarmLights: [alarmLightL, alarmLightR],
    lightStripMat,
    hullLedMat,
    stationArrows,
    stickerSlots,
    coffeeGlassStain,
    meteorStreaks,
    display,
    disposables: { geometries, materials, textures },
  };
}
