import * as THREE from 'three';
import type { BureauBoardChallenge } from '../../../engine/modeActions';
import {
  createCorkTextures,
  createRoundedBoxGeometry,
  createWalnutWoodTextures,
} from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface BureauDeskHandle {
  pinNode: (nodeId: string, correct: boolean) => void;
  setHoveredNode: (nodeId: string | null) => void;
}

interface BoardCardEntry {
  nodeId: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  pinHead: THREE.Mesh;
  pinPos: THREE.Vector3;
  baseZ: number;
}

function wrapCardCanvas(title: string, body: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Aged cream cardstock paper
    ctx.fillStyle = '#f6f0e3';
    ctx.fillRect(0, 0, 512, 340);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 332);

    // Subtle lined paper rules
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.5;
    for (let ry = 104; ry <= 300; ry += 38) {
      ctx.beginPath();
      ctx.moveTo(26, ry);
      ctx.lineTo(486, ry);
      ctx.stroke();
    }

    // Stamped tag badge
    ctx.fillStyle = accent;
    ctx.fillRect(24, 24, 210, 50);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(title, 38, 58);

    // Clear dark ink text
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px "Manrope", sans-serif';
    const words = body.split(' ');
    let line = '';
    let y = 128;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 456 && line) {
        ctx.fillText(line, 28, y);
        line = word;
        y += 38;
        if (y > 312) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 316) {
      ctx.fillText(line, 28, y);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function mountBureauDeskScene(
  stage: ThreeStageContext,
  board: BureauBoardChallenge,
  onSelectNode: (nodeId: string) => void,
): BureauDeskHandle {
  const { scene, camera, setOnFrame, setOnPointerMove, setOnPointerClick, setCursor } = stage;

  scene.background = new THREE.Color('#0c0907');
  scene.fog = new THREE.Fog('#0c0907', 5.5, 13);

  camera.fov = 39;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.52, 3.05);
  camera.lookAt(0, 0.72, -0.32);

  scene.add(new THREE.AmbientLight('#fef3c7', 0.45));

  // Warm overhead fill
  const fillLight = new THREE.DirectionalLight('#fde68a', 0.72);
  fillLight.position.set(2, 4, 3);
  scene.add(fillLight);

  // Glowing emerald banker's desk lamp
  const lampLight = new THREE.PointLight('#fbbf24', 3.4, 7.5);
  lampLight.position.set(-1.32, 1.36, 0.34);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  scene.add(lampLight);

  // Polished oiled walnut detective desk
  const walnut = createWalnutWoodTextures(2.4, 1.8);
  const deskMat = new THREE.MeshStandardMaterial({
    map: walnut.map,
    bumpMap: walnut.bumpMap,
    bumpScale: 0.015,
    roughnessMap: walnut.roughnessMap,
    roughness: 0.5,
    metalness: 0.05,
  });
  const desk = new THREE.Mesh(createRoundedBoxGeometry(6.4, 0.24, 3.6, 0.04, 2), deskMat);
  desk.position.set(0, -0.12, 0.35);
  desk.receiveShadow = true;
  scene.add(desk);

  // Emerald glass banker's lamp on left desk corner
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d97706',
    roughness: 0.24,
    metalness: 0.9,
  });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 24), brassMat);
  lampBase.position.set(-1.55, 0.025, 0.48);
  lampBase.castShadow = true;
  scene.add(lampBase);

  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.84, 14), brassMat);
  lampStem.position.set(-1.55, 0.44, 0.48);
  lampStem.castShadow = true;
  scene.add(lampStem);

  const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 12), brassMat);
  lampArm.rotation.z = -Math.PI / 3;
  lampArm.position.set(-1.42, 0.86, 0.44);
  scene.add(lampArm);

  const emeraldShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.46, 20, 1, false, 0, Math.PI),
    new THREE.MeshPhysicalMaterial({
      color: '#059669',
      emissive: '#065f46',
      emissiveIntensity: 0.72,
      roughness: 0.14,
      transmission: 0.55,
      thickness: 0.15,
      clearcoat: 1,
      side: THREE.DoubleSide,
    }),
  );
  emeraldShade.rotation.z = Math.PI / 2;
  emeraldShade.rotation.y = 0.25;
  emeraldShade.position.set(-1.3, 0.88, 0.4);
  emeraldShade.castShadow = true;
  scene.add(emeraldShade);

  // Warm corkboard pinned on wooden stand
  const boardGroup = new THREE.Group();
  boardGroup.position.set(0, 0.88, -0.58);
  boardGroup.rotation.x = -0.11;
  scene.add(boardGroup);

  const cork = createCorkTextures();
  const corkMat = new THREE.MeshStandardMaterial({
    map: cork.map,
    bumpMap: cork.bumpMap,
    bumpScale: 0.022,
    roughnessMap: cork.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
  });
  const corkMesh = new THREE.Mesh(new THREE.BoxGeometry(3.48, 1.38, 0.08), corkMat);
  corkMesh.receiveShadow = true;
  boardGroup.add(corkMesh);

  const frameMesh = new THREE.Mesh(
    createRoundedBoxGeometry(3.68, 1.56, 0.075, 0.03, 2),
    deskMat,
  );
  frameMesh.position.z = -0.025;
  frameMesh.castShadow = true;
  boardGroup.add(frameMesh);

  // Manila Case File Folder & Red Desk Pushpin
  const dossierMat = new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.78 });
  const deskFolder = new THREE.Mesh(createRoundedBoxGeometry(1.12, 0.03, 0.78, 0.015, 2), dossierMat);
  deskFolder.position.set(0, 0.015, 0.46);
  deskFolder.rotation.y = 0.05;
  deskFolder.castShadow = true;
  deskFolder.receiveShadow = true;
  scene.add(deskFolder);

  const deskPinPos = new THREE.Vector3(0, 0.048, 0.46);
  const deskPin = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 16, 16),
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#991b1b',
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
  );
  deskPin.position.copy(deskPinPos);
  scene.add(deskPin);

  // 3 Crisp Evidence Cards Pinned on the Corkboard
  const cardEntries: BoardCardEntry[] = [];
  const hitMeshes: THREE.Object3D[] = [];

  board.nodes.forEach((node, i) => {
    const x = (i - 1) * 1.08;
    const y = 0.04;
    const baseZ = 0.068;
    const cardGrp = new THREE.Group();
    cardGrp.position.set(x, y, baseZ);
    cardGrp.rotation.z = (i - 1) * -0.022;
    boardGroup.add(cardGrp);

    const tex = wrapCardCanvas(node.tag, node.label, '#1e293b');
    const cardMesh = new THREE.Mesh(
      createRoundedBoxGeometry(0.94, 0.65, 0.022, 0.01, 2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }),
    );
    cardMesh.castShadow = true;
    cardGrp.add(cardMesh);

    const pinHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 14, 14),
      brassMat.clone(),
    );
    pinHead.position.set(0, 0.255, 0.032);
    cardGrp.add(pinHead);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.72, 0.16),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.userData = { nodeId: node.id };
    cardGrp.add(hitMesh);
    hitMeshes.push(hitMesh);

    boardGroup.updateMatrixWorld(true);
    const pinWorld = new THREE.Vector3();
    pinHead.getWorldPosition(pinWorld);

    cardEntries.push({
      nodeId: node.id,
      group: cardGrp,
      hitMesh,
      pinHead,
      pinPos: pinWorld,
      baseZ,
    });
  });

  let hoveredNodeId: string | null = null;
  let pinnedNodeId: string | null = null;
  let yarnProgress = 0;
  let yarnMesh: THREE.Mesh | null = null;
  let yarnTargetPos = new THREE.Vector3();

  const buildYarn = (targetWorld: THREE.Vector3, colorHex: string) => {
    if (yarnMesh) {
      scene.remove(yarnMesh);
      yarnMesh.geometry.dispose();
      (yarnMesh.material as THREE.Material).dispose();
    }
    const mid = deskPinPos.clone().lerp(targetWorld, 0.5);
    mid.y -= 0.09;
    const curve = new THREE.QuadraticBezierCurve3(deskPinPos, mid, targetWorld);
    yarnMesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.015, 8, false),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.85,
        emissive: colorHex,
        emissiveIntensity: 0.35,
      }),
    );
    yarnMesh.castShadow = true;
    scene.add(yarnMesh);
  };

  setOnPointerMove(({ raycaster }) => {
    if (pinnedNodeId) {
      setCursor('default');
      return;
    }
    const hits = raycaster.intersectObjects(hitMeshes, false);
    const id = hits[0] ? ((hits[0].object.userData as { nodeId?: string }).nodeId ?? null) : null;
    hoveredNodeId = id;
    setCursor(id ? 'pointer' : 'default');
  });

  setOnPointerClick(({ raycaster }) => {
    if (pinnedNodeId) return;
    const hits = raycaster.intersectObjects(hitMeshes, false);
    const id = hits[0] ? (hits[0].object.userData as { nodeId?: string }).nodeId : null;
    if (id) onSelectNode(id);
  });

  setOnFrame((dt, elapsed) => {
    lampLight.intensity = 3.25 + Math.sin(elapsed * 2.5) * 0.14;

    for (const c of cardEntries) {
      const lifted = !pinnedNodeId && hoveredNodeId === c.nodeId;
      const goalZ = pinnedNodeId === c.nodeId ? c.baseZ + 0.075 : lifted ? c.baseZ + 0.055 : c.baseZ;
      c.group.position.z = THREE.MathUtils.lerp(c.group.position.z, goalZ, dt * 12);
    }

    if (yarnMesh && yarnProgress < 1) {
      yarnProgress = Math.min(1, yarnProgress + dt * 4);
      const currEnd = deskPinPos.clone().lerp(yarnTargetPos, yarnProgress);
      const mat = yarnMesh.material as THREE.MeshStandardMaterial;
      buildYarn(currEnd, `#${mat.color.getHexString()}`);
    }
  });

  return {
    pinNode: (nodeId: string, correct: boolean) => {
      pinnedNodeId = nodeId;
      const entry = cardEntries.find((e) => e.nodeId === nodeId);
      if (!entry) return;
      const colorHex = correct ? '#10b981' : '#ef4444';
      (entry.pinHead.material as THREE.MeshStandardMaterial).color.set(colorHex);
      (entry.pinHead.material as THREE.MeshStandardMaterial).emissive.set(colorHex);
      (entry.pinHead.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4;
      yarnTargetPos = entry.pinPos.clone();
      yarnProgress = 0.06;
      buildYarn(deskPinPos.clone().lerp(yarnTargetPos, yarnProgress), colorHex);
    },
    setHoveredNode: (nodeId: string | null) => {
      hoveredNodeId = nodeId;
    },
  };
}
