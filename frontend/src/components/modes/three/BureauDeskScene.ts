import * as THREE from 'three';
import type { BureauBoardChallenge } from '../../../engine/modeActions';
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

function wrapCardCanvas(
  title: string,
  body: string,
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f5efe2';
    ctx.fillRect(0, 0, 384, 256);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 376, 248);

    // Top tag banner
    ctx.fillStyle = accent;
    ctx.fillRect(20, 20, 150, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText(title, 32, 48);

    // Wrapped text
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 21px "Manrope", sans-serif';
    const words = body.split(' ');
    let line = '';
    let y = 104;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 340) {
        ctx.fillText(line, 22, y);
        line = w;
        y += 30;
        if (y > 224) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 228) ctx.fillText(line, 22, y);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function mountBureauDeskScene(
  stage: ThreeStageContext,
  board: BureauBoardChallenge,
  onSelectNode: (nodeId: string) => void,
): BureauDeskHandle {
  const { scene, camera, setOnFrame, setOnPointerMove, setOnPointerClick, setCursor } = stage;

  scene.background = new THREE.Color('#130f0c');
  scene.fog = new THREE.Fog('#130f0c', 5, 13);

  camera.fov = 38;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.55, 3.05);
  camera.lookAt(0, 0.72, -0.35);

  // Warm Noir Detective Lighting
  scene.add(new THREE.AmbientLight('#d6c2a5', 0.52));

  const lampSpot = new THREE.SpotLight('#fde68a', 6.5, 9, Math.PI * 0.34, 0.45);
  lampSpot.position.set(-1.3, 2.2, 0.75);
  lampSpot.target.position.set(0, 0.6, -0.5);
  lampSpot.castShadow = true;
  scene.add(lampSpot);
  scene.add(lampSpot.target);

  const rimLight = new THREE.PointLight('#6366f1', 0.85, 7);
  rimLight.position.set(2.2, 1.8, 1.2);
  scene.add(rimLight);

  // Walnut desk
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(7, 0.16, 4),
    new THREE.MeshStandardMaterial({ color: '#2b1c14', roughness: 0.65, metalness: 0.1 }),
  );
  desk.position.set(0, -0.08, 0.45);
  desk.receiveShadow = true;
  scene.add(desk);

  // Banker's green lamp on left
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-1.75, 0, 0.35);
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: '#b45309', metalness: 0.8, roughness: 0.28 }),
  );
  lampBase.position.y = 0.03;
  const lampStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.68, 10),
    new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.85, roughness: 0.25 }),
  );
  lampStem.position.y = 0.36;
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 0.16, 12),
    new THREE.MeshStandardMaterial({
      color: '#059669',
      emissive: '#065f46',
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
  );
  lampShade.position.set(0.08, 0.68, 0.04);
  lampShade.rotation.z = -0.25;
  lampGroup.add(lampBase, lampStem, lampShade);
  scene.add(lampGroup);

  // Corkboard mounted behind desk, tilted slightly toward camera
  const boardGroup = new THREE.Group();
  boardGroup.position.set(0, 0.92, -0.68);
  boardGroup.rotation.x = 0.14;
  scene.add(boardGroup);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(3.48, 1.56, 0.08),
    new THREE.MeshStandardMaterial({ color: '#452716', roughness: 0.7 }),
  );
  boardGroup.add(frame);

  const cork = new THREE.Mesh(
    new THREE.BoxGeometry(3.32, 1.4, 0.04),
    new THREE.MeshStandardMaterial({ color: '#9c7148', roughness: 0.92 }),
  );
  cork.position.z = 0.035;
  cork.receiveShadow = true;
  boardGroup.add(cork);

  // Central Evidence Card lying on foreground desk
  const evTex = wrapCardCanvas(board.evidenceCode, 'Зіставте з суперечливим алібі', '#b91c1c');
  const evCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.02, 0.56),
    new THREE.MeshStandardMaterial({ map: evTex, roughness: 0.7 }),
  );
  evCard.position.set(0, 0.01, 0.56);
  evCard.rotation.y = -0.05;
  scene.add(evCard);

  const deskPinPos = new THREE.Vector3(0, 0.045, 0.44);
  const deskPin = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 12, 12),
    new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', emissiveIntensity: 0.3 }),
  );
  deskPin.position.copy(deskPinPos);
  scene.add(deskPin);

  // 3 Dossier Cards on Corkboard
  const cardEntries: BoardCardEntry[] = [];
  const hitMeshes: THREE.Object3D[] = [];

  board.nodes.forEach((node, i) => {
    const x = (i - 1) * 1.06;
    const y = 0.04;
    const baseZ = 0.08;
    const cardGrp = new THREE.Group();
    cardGrp.position.set(x, y, baseZ);
    boardGroup.add(cardGrp);

    const tex = wrapCardCanvas(node.tag, node.label, '#1e293b');
    const cardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.64, 0.025),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }),
    );
    cardMesh.castShadow = true;
    cardGrp.add(cardMesh);

    const pinHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.3 }),
    );
    pinHead.position.set(0, 0.25, 0.032);
    cardGrp.add(pinHead);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.7, 0.14),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.userData = { nodeId: node.id };
    cardGrp.add(hitMesh);
    hitMeshes.push(hitMesh);

    // World position of the pin head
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
    mid.y -= 0.06;
    const curve = new THREE.CatmullRomCurve3([deskPinPos, mid, targetWorld]);
    yarnMesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 20, 0.015, 8, false),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.4,
      }),
    );
    scene.add(yarnMesh);
  };

  setOnPointerMove(({ raycaster }) => {
    if (pinnedNodeId) {
      setCursor('default');
      return;
    }
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length > 0) {
      const id = (hits[0].object.userData as { nodeId?: string }).nodeId ?? null;
      hoveredNodeId = id;
      setCursor('pointer');
    } else {
      hoveredNodeId = null;
      setCursor('default');
    }
  });

  setOnPointerClick(({ raycaster }) => {
    if (pinnedNodeId) return;
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return;
    const id = (hits[0].object.userData as { nodeId?: string }).nodeId;
    if (id) onSelectNode(id);
  });

  setOnFrame((dt) => {
    for (const entry of cardEntries) {
      const active =
        entry.nodeId === pinnedNodeId || (!pinnedNodeId && entry.nodeId === hoveredNodeId);
      const goalZ = active ? entry.baseZ + 0.075 : entry.baseZ;
      entry.group.position.z = THREE.MathUtils.lerp(entry.group.position.z, goalZ, dt * 12);
    }

    if (pinnedNodeId && yarnProgress < 1) {
      yarnProgress = Math.min(1, yarnProgress + dt * 4);
      const currentTip = deskPinPos.clone().lerp(yarnTargetPos, yarnProgress);
      const color = (yarnMesh?.material as THREE.MeshStandardMaterial | undefined)?.color.getStyle() ?? '#ef4444';
      buildYarn(currentTip, color);
    }
  });

  return {
    pinNode: (nodeId, correct) => {
      if (pinnedNodeId) return;
      pinnedNodeId = nodeId;
      const entry = cardEntries.find((c) => c.nodeId === nodeId);
      if (!entry) return;

      const pinMat = entry.pinHead.material as THREE.MeshStandardMaterial;
      pinMat.color.set(correct ? '#34d399' : '#ef4444');
      pinMat.emissive.set(correct ? '#10b981' : '#b91c1c');
      pinMat.emissiveIntensity = 0.8;

      yarnTargetPos = entry.pinPos.clone();
      yarnProgress = 0.05;
      buildYarn(deskPinPos.clone().lerp(yarnTargetPos, 0.05), correct ? '#34d399' : '#ef4444');
    },
    setHoveredNode: (nodeId) => {
      if (!pinnedNodeId) hoveredNodeId = nodeId;
    },
  };
}
