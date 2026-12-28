import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw, Eye } from 'lucide-react';
import { createHonedStoneBump, detectSoftwareWebGL, disposeObject3D } from './webglUtils';

interface DishShowcase3DProps {
  modelType: string;
  dishName: string;
  fallbackImage?: string;
}

type AnglePreset = 'studio' | 'top' | 'detail';

const ANGLE_POSITIONS: Record<AnglePreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  studio: { pos: [2.3, 1.75, 2.5], target: [0, 0.32, 0] },
  top: { pos: [0.05, 3.1, 0.65], target: [0, 0.22, 0] },
  detail: { pos: [1.35, 1.05, 1.45], target: [0, 0.36, 0] },
};

function buildDishModel(modelType: string, stoneBump: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();

  // Shared materials with varied roughness/metalness
  const stonewareMat = new THREE.MeshStandardMaterial({
    color: 0x222227,
    bumpMap: stoneBump,
    bumpScale: 0.015,
    roughness: 0.65,
    metalness: 0.08,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: 0xeae4d7,
    roughness: 0.25,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a25d,
    roughness: 0.22,
    metalness: 0.9,
  });

  if (modelType === 'cocktail') {
    // Coaster & granite plinth
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.05, 32), brassMat);
    coaster.position.y = 0.025;
    group.add(coaster);

    // Faceted crystal rocks glass
    const glassProfile = [
      new THREE.Vector2(0.0, 0.05),
      new THREE.Vector2(0.42, 0.05),
      new THREE.Vector2(0.46, 0.14),
      new THREE.Vector2(0.51, 0.95),
      new THREE.Vector2(0.47, 0.95),
      new THREE.Vector2(0.42, 0.17),
      new THREE.Vector2(0.0, 0.17),
    ];
    const glassGeo = new THREE.LatheGeometry(glassProfile, 12);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.renderOrder = 3;
    group.add(glass);

    // Clarified amber liquid
    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xd99b43,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.85,
    });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.41, 0.58, 24), liquidMat);
    liquid.position.y = 0.46;
    liquid.renderOrder = 1;
    group.add(liquid);

    // Hand-carved crystal ice block
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xedf6ff,
      roughness: 0.15,
      metalness: 0.0,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.55,
    });
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), iceMat);
    ice.position.set(0.02, 0.52, -0.02);
    ice.rotation.y = 0.35;
    ice.renderOrder = 2;
    group.add(ice);

    // Botanical lavender sprig garnish
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.36, 0.98, 0.08),
      new THREE.Vector3(0.05, 1.04, 0.02),
      new THREE.Vector3(0.44, 1.12, -0.06),
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(stemCurve, 14, 0.014, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x5c7045, roughness: 0.75 })
    );
    group.add(stem);

    const budMat = new THREE.MeshStandardMaterial({ color: 0x8d72a6, roughness: 0.8 });
    for (let i = 0; i < 6; i++) {
      const t = 0.55 + i * 0.08;
      const pt = stemCurve.getPoint(t);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), budMat);
      bud.position.copy(pt);
      bud.position.y += 0.025;
      group.add(bud);
    }
    return group;
  }

  if (modelType === 'bread') {
    // Cast-iron cocotte pan
    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x1b1b1e,
      bumpMap: stoneBump,
      bumpScale: 0.025,
      roughness: 0.58,
      metalness: 0.48,
    });
    const panProfile = [
      new THREE.Vector2(0, 0.01),
      new THREE.Vector2(0.76, 0.01),
      new THREE.Vector2(0.84, 0.24),
      new THREE.Vector2(0.79, 0.24),
      new THREE.Vector2(0.72, 0.06),
      new THREE.Vector2(0, 0.06),
    ];
    const pan = new THREE.Mesh(new THREE.LatheGeometry(panProfile, 32), castIronMat);
    group.add(pan);

    for (const side of [-1, 1]) {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 16, Math.PI), castIronMat);
      handle.rotation.x = Math.PI / 2;
      handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      handle.position.set(side * 0.82, 0.21, 0);
      group.add(handle);
    }

    // 7 glazed golden brioche pull-apart rolls
    const briocheMat = new THREE.MeshPhysicalMaterial({
      color: 0xc97b32,
      roughness: 0.35,
      clearcoat: 0.55,
      clearcoatRoughness: 0.3,
    });
    const centerRoll = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), briocheMat);
    centerRoll.scale.set(1, 0.82, 1);
    centerRoll.position.set(0, 0.27, 0);
    group.add(centerRoll);

    const crumbMat = new THREE.MeshStandardMaterial({ color: 0x6f8c42, roughness: 0.78 });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const roll = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), briocheMat);
      roll.scale.set(1.05, 0.78, 0.95);
      roll.position.set(Math.cos(ang) * 0.42, 0.25, Math.sin(ang) * 0.42);
      group.add(roll);

      // Pistachio garnish
      const crumb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035), crumbMat);
      crumb.position.set(Math.cos(ang) * 0.42, 0.44, Math.sin(ang) * 0.42);
      group.add(crumb);
    }

    // Side butter ramekin
    const ramekin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.14, 20), porcelainMat);
    ramekin.position.set(1.06, 0.07, 0.38);
    group.add(ramekin);

    const butter = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xf6e6b4, roughness: 0.42 })
    );
    butter.scale.set(1, 0.45, 1);
    butter.position.set(1.06, 0.14, 0.38);
    group.add(butter);

    return group;
  }

  if (modelType === 'fritters') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.07, 32), stonewareMat);
    plate.position.y = 0.035;
    group.add(plate);

    const fritterMat = new THREE.MeshStandardMaterial({
      color: 0xd18a32,
      bumpMap: stoneBump,
      bumpScale: 0.04,
      roughness: 0.62,
    });
    const zestMat = new THREE.MeshStandardMaterial({ color: 0x67a832, roughness: 0.75 });
    const chiliMat = new THREE.MeshStandardMaterial({ color: 0xc22b23, roughness: 0.55 });

    const offsets: Array<[number, number, number]> = [
      [-0.24, 0.23, 0.14],
      [0.24, 0.22, 0.12],
      [0.0, 0.25, -0.25],
    ];
    offsets.forEach(([ox, oy, oz], idx) => {
      const fritter = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 2), fritterMat);
      fritter.scale.set(1.08, 0.88, 1.0);
      fritter.rotation.set(idx * 0.4, idx * 1.1, 0);
      fritter.position.set(ox, oy, oz);
      group.add(fritter);

      const zest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.025), zestMat);
      zest.position.set(ox + 0.04, oy + 0.21, oz);
      zest.rotation.y = idx;
      group.add(zest);

      const chili = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 6, 12, Math.PI * 1.2), chiliMat);
      chili.position.set(ox - 0.02, oy + 0.23, oz + 0.02);
      chili.rotation.x = Math.PI / 3;
      group.add(chili);
    });
    return group;
  }

  if (modelType === 'chicken') {
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.85, 0.07, 32), stonewareMat);
    platter.scale.set(1.12, 1, 0.88);
    platter.position.y = 0.035;
    group.add(platter);

    const jus = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.78, 0.012, 28),
      new THREE.MeshPhysicalMaterial({ color: 0x5c3012, roughness: 0.12, clearcoat: 1.0 })
    );
    jus.position.y = 0.075;
    group.add(jus);

    const skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xa8551f,
      roughness: 0.3,
      clearcoat: 0.72,
      clearcoatRoughness: 0.2,
    });
    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), skinMat);
    breast.scale.set(1.3, 0.65, 0.92);
    breast.position.set(-0.1, 0.28, -0.05);
    group.add(breast);

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 8, 14), skinMat);
    leg.rotation.z = Math.PI / 2.4;
    leg.rotation.y = 0.45;
    leg.position.set(0.28, 0.24, 0.22);
    group.add(leg);

    const lemon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.1, 18),
      new THREE.MeshStandardMaterial({ color: 0xd9a82b, roughness: 0.48 })
    );
    lemon.rotation.z = 0.25;
    lemon.position.set(0.55, 0.13, -0.22);
    group.add(lemon);

    return group;
  }

  if (modelType === 'shortrib') {
    const slate = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.07, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x18191c, bumpMap: stoneBump, bumpScale: 0.03, roughness: 0.72 })
    );
    slate.position.y = 0.035;
    group.add(slate);

    const ribMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b1b12,
      roughness: 0.26,
      clearcoat: 0.8,
      clearcoatRoughness: 0.18,
    });
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.46), ribMat);
    rib.position.set(-0.36, 0.26, 0.02);
    group.add(rib);

    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.22, 12), porcelainMat);
    bone.rotation.z = Math.PI / 2;
    bone.position.set(-0.74, 0.21, 0.02);
    group.add(bone);

    // Golden puff-pastry meat pie
    const pastryMat = new THREE.MeshStandardMaterial({ color: 0xc88a36, roughness: 0.52 });
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.22, 22), pastryMat);
    pie.position.set(0.45, 0.18, -0.18);
    group.add(pie);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), pastryMat);
    dome.scale.set(1, 0.52, 1);
    dome.position.set(0.45, 0.29, -0.18);
    group.add(dome);

    // 3 condiment bowls
    const condColors = [0xebe5d5, 0xa8762d, 0x8f2940];
    condColors.forEach((hex, idx) => {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.09, 16), stonewareMat);
      bowl.position.set(0.08 + idx * 0.34, 0.11, 0.38);
      group.add(bowl);

      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.03, 14),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45 })
      );
      fill.position.set(0.08 + idx * 0.34, 0.15, 0.38);
      group.add(fill);
    });

    return group;
  }

  // Default architectural stoneware plating (Sticky Toffee / Pasta / Seafood)
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.07, 32), stonewareMat);
  plate.position.y = 0.035;
  group.add(plate);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.025, 10, 32), brassMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.065;
  group.add(rim);

  const baseColor = modelType === 'dessert' ? 0x6b3e1b : 0xd6a449;
  const hero = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.22, 24),
    new THREE.MeshPhysicalMaterial({ color: baseColor, roughness: 0.32, clearcoat: 0.6 })
  );
  hero.position.y = 0.18;
  group.add(hero);

  const quenelle = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xf2ebd9, roughness: 0.38 })
  );
  quenelle.scale.set(1.45, 0.65, 0.75);
  quenelle.position.set(0.05, 0.34, 0.02);
  group.add(quenelle);

  return group;
}

export const DishShowcase3D: React.FC<DishShowcase3DProps> = ({
  modelType,
  dishName,
  fallbackImage,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const cameraTargetRef = useRef<{ pos: [number, number, number]; target: [number, number, number] } | null>(null);
  const autoRotateRef = useRef<boolean>(false);

  const [activeAngle, setActiveAngle] = useState<AnglePreset>('studio');
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setWebglFailed(true);
      return;
    }

    let width = container.clientWidth || 540;
    let height = container.clientHeight || 420;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131317);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 30);
    camera.position.set(...ANGLE_POSITIONS.studio.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...ANGLE_POSITIONS.studio.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.3;
    controls.maxDistance = 5.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.6;
    controls.update();

    // 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight(0x889ec4, 0x261d14, 0.65);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe1b8, 2.0);
    key.position.set(3, 5, 3);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0005;
    }
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xc9a25d, 0.9);
    rim.position.set(-3, 2.5, -3);
    scene.add(rim);

    const stoneBump = createHonedStoneBump(renderer.capabilities.getMaxAnisotropy());

    // Honed stone turntable pedestal & contact shadow
    const tableDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.55, 0.1, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1a1a20,
        bumpMap: stoneBump,
        bumpScale: 0.02,
        roughness: 0.42,
        metalness: 0.15,
      })
    );
    tableDisc.position.y = -0.05;
    tableDisc.receiveShadow = !isSoftwareGl;
    scene.add(tableDisc);

    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 32),
      new THREE.MeshBasicMaterial({
        color: 0x050507,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.004;
    scene.add(contactShadow);

    const dishGroup = buildDishModel(modelType, stoneBump);
    dishGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = !isSoftwareGl;
        child.receiveShadow = !isSoftwareGl;
      }
    });
    scene.add(dishGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const goalPos = new THREE.Vector3();
    const goalTarget = new THREE.Vector3();
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        let needsMore = false;
        if (cameraTargetRef.current) {
          goalPos.set(...cameraTargetRef.current.pos);
          goalTarget.set(...cameraTargetRef.current.target);
          const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-6 * dt);
          camera.position.lerp(goalPos, alpha);
          controls.target.lerp(goalTarget, alpha);
          if (camera.position.distanceTo(goalPos) < 0.02) {
            camera.position.copy(goalPos);
            controls.target.copy(goalTarget);
            cameraTargetRef.current = null;
          } else {
            needsMore = true;
          }
        }

        if (autoRotateRef.current && !isSoftwareGl) {
          dishGroup.rotation.y += dt * 0.45;
          needsMore = true;
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    requestRenderRef.current = requestRender;

    const onControlStart = () => {
      cameraTargetRef.current = null;
      autoRotateRef.current = false;
      setAutoOrbit(false);
    };

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', requestRender);
    requestRender();

    const handleResize = () => {
      if (!container || disposed) return;
      width = container.clientWidth || 540;
      height = container.clientHeight || 420;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposeObject3D(scene);
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelType]);

  const selectAngle = (preset: AnglePreset) => {
    setActiveAngle(preset);
    cameraTargetRef.current = ANGLE_POSITIONS[preset];
    requestRenderRef.current?.();
  };

  const toggleAutoOrbit = () => {
    const next = !autoOrbit;
    autoRotateRef.current = next;
    setAutoOrbit(next);
    if (next) requestRenderRef.current?.();
  };

  return (
    <div
      className="relative w-full h-[360px] sm:h-[440px] rounded-xl overflow-hidden border border-[#C9A25D]/20 bg-[#131317]"
      data-testid="dish-3d-viewer"
    >
      {webglFailed ? (
        fallbackImage ? (
          <img
            src={fallbackImage}
            alt={`Editorial visualization of ${dishName}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#151519]">
            <Eye className="w-8 h-8 text-[#C9A25D] mb-3" />
            <p className="font-display text-2xl text-[#F4EFE6]">{dishName}</p>
            <p className="text-xs text-[#B3ACA0] mt-1">3D interactive viewer requires WebGL support.</p>
          </div>
        )
      ) : (
        <div ref={mountRef} className="w-full h-full" aria-label={`Interactive 360-degree 3D study of ${dishName}`} />
      )}

      {!webglFailed && (
        <div className="no-print absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0D0D0F]/92 border border-[#C9A25D]/25 rounded-lg max-w-[92%]">
          {(
            [
              ['studio', '3/4 Studio'],
              ['top', 'Overhead'],
              ['detail', 'Close-Up'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => selectAngle(key)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeAngle === key
                  ? 'bg-[#C9A25D] text-[#0D0D0F]'
                  : 'text-[#B3ACA0] hover:text-[#F4EFE6]'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={toggleAutoOrbit}
            aria-label="Toggle 360-degree orbit"
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoOrbit ? 'bg-[#1C1C22] text-[#E0BE7D]' : 'text-[#B3ACA0] hover:text-[#F4EFE6]'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>360°</span>
          </button>
        </div>
      )}
    </div>
  );
};
