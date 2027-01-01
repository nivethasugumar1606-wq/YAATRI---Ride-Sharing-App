import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252F38';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 6},${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear streaks
  ctx.fillStyle = 'rgba(15, 22, 28, 0.22)';
  [90, 150, 215, 295, 360, 420].forEach((x) => {
    ctx.fillRect(x, 0, 18, 512);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  return tex;
}

function createBuildingFacadeTexture(baseHex: string, windowHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = windowHex;
  for (let y = 16; y < 496; y += 22) {
    for (let x = 14; x < 242; x += 26) {
      ctx.fillRect(x, y, 16, 13);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export const CarShowcase3D: React.FC<{ className?: string }> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    // Scene & Soft Daylight Atmospheric Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdcf2f4);
    scene.fog = new THREE.FogExp2(0xdcf2f4, 0.0085);

    // Camera (Preserved Front Three-Quarter View)
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 220);
    camera.position.set(2.8, 1.75, 5.2);

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Studio & Daylight Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();

    // Realistic Daylight Sky Dome
    const skyGeo = new THREE.SphereGeometry(180, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0xb8e4e8) },
        horizonColor: { value: new THREE.Color(0xf2fafb) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.4, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.7)), 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xf5fbfc, 0x26323b, 1.05);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffdf8, 2.5);
    dirLight.position.set(14, 22, 12);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 65;
    const d = 16;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const aquaRimLight = new THREE.DirectionalLight(0x80d8de, 1.1);
    aquaRimLight.position.set(-10, 6, -8);
    scene.add(aquaRimLight);

    // Wide Terrain & Roadside Grass Shoulders
    const terrainGeo = new THREE.PlaneGeometry(260, 260);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0x6f8e83, // Muted natural sage-teal greenery
      roughness: 0.95,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.02;
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Wide Multi-Lane Highway Surface (4 lanes)
    const asphaltTex = createAsphaltTexture();
    asphaltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const roadGeo = new THREE.PlaneGeometry(17.6, 220);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.58,
      metalness: 0.18,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    scene.add(road);

    // Highway Outer Shoulder Markings
    const shoulderGeo = new THREE.PlaneGeometry(0.18, 220);
    const shoulderMat = new THREE.MeshBasicMaterial({ color: 0xe6f7f8 });
    [-8.3, 8.3].forEach((x) => {
      const line = new THREE.Mesh(shoulderGeo, shoulderMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.006, 0);
      scene.add(line);
    });

    // Animated Multi-Lane Dashed Markings
    const dashGeo = new THREE.PlaneGeometry(0.14, 3.2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    const dashes: THREE.Mesh[] = [];
    const laneDividers = [-4.15, 0, 4.15];
    for (let z = -105; z <= 105; z += 9) {
      for (const lx of laneDividers) {
        const dash = new THREE.Mesh(dashGeo, dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.008, z);
        scene.add(dash);
        dashes.push(dash);
      }
    }

    // Highway Barriers / Guardrails
    const railGeo = new THREE.BoxGeometry(0.22, 0.55, 220);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd0d8dc,
      roughness: 0.45,
      metalness: 0.5,
    });
    [-9.1, 9.1].forEach((x) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, 0.35, 0);
      rail.castShadow = true;
      rail.receiveShadow = true;
      scene.add(rail);
    });

    // Scrolling Roadside Scenery: Streetlights, Trees, and Modern City Buildings
    const scrollingItems: THREE.Object3D[] = [];

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4752, metalness: 0.65, roughness: 0.35 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xf2fbfc });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4b3f, roughness: 0.9 });
    const foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x4f7868, roughness: 0.85 });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x5d8a78, roughness: 0.85 });

    const facadeLight = createBuildingFacadeTexture('#dce6e8', '#7ba7b0');
    const facadeCharcoal = createBuildingFacadeTexture('#34424d', '#99e0e4');
    const facadeAqua = createBuildingFacadeTexture('#c7dfe2', '#2b4c54');
    const buildingMats = [
      new THREE.MeshStandardMaterial({ map: facadeLight, roughness: 0.5, metalness: 0.25 }),
      new THREE.MeshStandardMaterial({ map: facadeCharcoal, roughness: 0.4, metalness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: facadeAqua, roughness: 0.45, metalness: 0.3 }),
    ];

    for (let z = -100; z <= 100; z += 20) {
      // Streetlights on both sides
      [-9.6, 9.6].forEach((sideX) => {
        const lightGroup = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8), poleMat);
        pole.position.y = 3.1;
        pole.castShadow = true;
        lightGroup.add(pole);

        const armDir = sideX < 0 ? 1 : -1;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), poleMat);
        arm.position.set(armDir * 0.9, 6.1, 0);
        lightGroup.add(arm);

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.22), lampMat);
        head.position.set(armDir * 1.65, 6.04, 0);
        lightGroup.add(head);

        lightGroup.position.set(sideX, 0, z);
        scene.add(lightGroup);
        scrollingItems.push(lightGroup);
      });

      // Roadside Trees
      [-12.2, 12.2].forEach((treeX, idx) => {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.0, 7), trunkMat);
        trunk.position.y = 1.0;
        trunk.castShadow = true;
        tree.add(trunk);

        const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.2, 8), idx === 0 ? foliageMat1 : foliageMat2);
        crown1.position.y = 3.1;
        crown1.castShadow = true;
        tree.add(crown1);

        const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.4, 8), foliageMat2);
        crown2.position.y = 4.4;
        crown2.castShadow = true;
        tree.add(crown2);

        tree.position.set(treeX + (idx === 0 ? -0.8 : 0.8), 0, z + 8);
        scene.add(tree);
        scrollingItems.push(tree);
      });

      // Modern City Skyline Buildings
      [-26, 26, -38, 38].forEach((bx, bIdx) => {
        const w = 7 + ((Math.abs(z) + bIdx * 3) % 5);
        const dLen = 8 + ((Math.abs(z) + bIdx * 5) % 6);
        const h = 14 + ((Math.abs(z) * 3 + bIdx * 7) % 24);
        const bMesh = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, dLen),
          buildingMats[(Math.abs(z) + bIdx) % buildingMats.length]
        );
        bMesh.position.set(bx, h / 2 - 0.02, z + (bIdx % 2) * 9);
        bMesh.castShadow = true;
        bMesh.receiveShadow = true;
        scene.add(bMesh);
        scrollingItems.push(bMesh);
      });
    }

    // Distant Moving Traffic Vehicles (subtle independent speeds)
    const trafficCars: { group: THREE.Group; relativeSpeedOffset: number }[] = [];
    const trafficSpecs = [
      { laneX: -6.1, z: 32, color: 0x3b4854, offset: -16 },
      { laneX: 6.1, z: 54, color: 0xd9e4e6, offset: -19 },
      { laneX: -2.1, z: 75, color: 0x52606d, offset: -14 },
      { laneX: 2.1, z: -38, color: 0xe6f0f2, offset: -12 },
    ];
    trafficSpecs.forEach((spec) => {
      const tg = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.72, 4.1),
        new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.5, roughness: 0.3 })
      );
      body.position.y = 0.55;
      body.castShadow = true;
      tg.add(body);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.52, 2.1),
        new THREE.MeshStandardMaterial({ color: 0x18222b, metalness: 0.2, roughness: 0.1 })
      );
      cabin.position.set(0, 1.12, -0.15);
      tg.add(cabin);

      const tailMat = new THREE.MeshBasicMaterial({ color: 0xd9483b });
      [-0.6, 0.6].forEach((tx) => {
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.05), tailMat);
        tail.position.set(tx, 0.62, -2.06);
        tg.add(tail);
      });

      tg.position.set(spec.laneX, 0, spec.z);
      scene.add(tg);
      trafficCars.push({ group: tg, relativeSpeedOffset: spec.offset });
    });

    // Subtle Speed Lines around the highway
    const speedLineGroup = new THREE.Group();
    const speedLineGeo = new THREE.BoxGeometry(0.028, 0.028, 6.2);
    const speedLineMat = new THREE.MeshBasicMaterial({
      color: 0x99e0e4,
      transparent: true,
      opacity: 0.6,
    });
    const speedLines: { mesh: THREE.Mesh; speedFactor: number }[] = [];
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(speedLineGeo, speedLineMat);
      const side = i % 2 === 0 ? 1 : -1;
      mesh.position.set(
        side * (4.6 + (i % 4) * 1.1),
        0.2 + (i % 3) * 0.35,
        -60 + i * 5.5
      );
      speedLineGroup.add(mesh);
      speedLines.push({ mesh, speedFactor: 1.15 + (i % 3) * 0.2 });
    }
    scene.add(speedLineGroup);

    // Preserved Hero Car Container
    const carRig = new THREE.Group();
    scene.add(carRig);

    const wheels: THREE.Object3D[] = [];

    // Metallic Pearl Silver-White Paint
    const bodyPaint = new THREE.MeshPhysicalMaterial({
      color: 0xf0f6f7,
      metalness: 0.72,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      metalness: 0.1,
      roughness: 0.05,
      transmission: 0.35,
      transparent: true,
      opacity: 0.82,
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1f2933,
      metalness: 0.4,
      roughness: 0.45,
    });

    // Load Existing GLB Car Model (Orientation & Animation Preserved)
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    let carModel: THREE.Object3D | null = null;
    loader.load(
      '/models/car.glb',
      (gltf) => {
        carModel = gltf.scene;
        carModel.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const matName = (mesh.material as THREE.Material)?.name?.toLowerCase() || '';
            const objName = mesh.name.toLowerCase();

            if (matName.includes('body') || objName.includes('body')) {
              mesh.material = bodyPaint;
            } else if (matName.includes('glass') || objName.includes('glass')) {
              mesh.material = glassMat;
            } else if (matName.includes('trim') || matName.includes('carbon')) {
              mesh.material = trimMat;
            }
          }
        });

        ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].forEach((name) => {
          const w = carModel?.getObjectByName(name);
          if (w) wheels.push(w);
        });

        carModel.rotation.y = Math.PI;
        carRig.add(carModel);
        setLoaded(true);
      },
      undefined,
      (err) => {
        console.warn('[3D Showcase] Failed to load GLB model:', err);
      }
    );

    // Animation Loop
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      // Preserved high-speed forward driving
      const speed = 58 + Math.sin(t * 0.75) * 14;
      const accelDerivative = Math.cos(t * 0.75);

      // Scroll road asphalt texture & lane markings
      asphaltTex.offset.y += (speed * dt) / 12.2;
      for (const dash of dashes) {
        dash.position.z -= speed * dt;
        if (dash.position.z < -105) dash.position.z += 210;
      }

      // Scroll streetlights, trees, and city buildings
      for (const item of scrollingItems) {
        item.position.z -= speed * dt;
        if (item.position.z < -110) item.position.z += 220;
      }

      // Move distant traffic vehicles independently
      for (const tc of trafficCars) {
        tc.group.position.z += tc.relativeSpeedOffset * dt;
        if (tc.group.position.z < -95) tc.group.position.z += 195;
        if (tc.group.position.z > 105) tc.group.position.z -= 195;
      }

      // Speed lines
      for (const sl of speedLines) {
        sl.mesh.position.z -= speed * sl.speedFactor * dt;
        if (sl.mesh.position.z < -65) sl.mesh.position.z += 130;
      }

      // Preserved wheel rotation
      const wheelAngularVel = speed / 0.34;
      for (const w of wheels) {
        w.rotation.x -= wheelAngularVel * dt;
      }

      // Preserved car lane weaving, yaw, roll & suspension
      const laneX = Math.sin(t * 0.72) * 1.45;
      const laneVelX = Math.cos(t * 0.72) * 1.45 * 0.72;
      const targetYaw = Math.atan2(laneVelX, 8.5);

      carRig.position.x = laneX;
      carRig.position.y = Math.sin(t * 7.5) * 0.008 + Math.sin(t * 2.1) * 0.01;
      carRig.rotation.y = THREE.MathUtils.lerp(carRig.rotation.y, targetYaw, 0.08);
      carRig.rotation.z = THREE.MathUtils.lerp(carRig.rotation.z, laneVelX * 0.045, 0.08);
      carRig.rotation.x = THREE.MathUtils.lerp(carRig.rotation.x, -accelDerivative * 0.012, 0.06);

      // Preserved Front Three-Quarter Camera
      const camX = laneX * 0.4 + 2.4 + Math.sin(t * 0.26) * 1.4;
      const camZ = 5.1 + Math.cos(t * 0.22) * 0.85;
      const camY = 1.65 + Math.sin(t * 0.35) * 0.18;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, camX, 0.04);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, camY, 0.04);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, camZ, 0.04);
      camera.lookAt(laneX * 0.65, 0.58, 0.4);

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      asphaltTex.dispose();
      facadeLight.dispose();
      facadeCharcoal.dispose();
      facadeAqua.dispose();
      dracoLoader.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={`relative w-full h-[360px] sm:h-[430px] lg:h-[460px] rounded-3xl overflow-hidden border border-[#CCF0F2] bg-[#E6F7F8] shadow-sm ${className}`}>
      <div ref={containerRef} className="w-full h-full" />
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#E6F7F8]/90 text-xs font-semibold text-[#0D5C63]">
          Loading 3D Ride Circle Vehicle...
        </div>
      )}
    </div>
  );
};
