import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Volume2, VolumeX, ChevronDown, ChevronUp, Compass } from 'lucide-react';
import { createHonedStoneBump, createTerrazzoTexture, detectSoftwareWebGL, disposeObject3D } from './webglUtils';

interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  lookAt: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'room', label: 'Dining Room', position: [0.6, 2.7, 8.6], lookAt: [0, 1.8, -2.5] },
  { id: 'bar', label: 'Granite Bar', position: [-3.8, 2.1, 4.2], lookAt: [-4.6, 1.5, -2.2] },
  { id: 'windows', label: 'Arched Windows', position: [-1.4, 2.5, 4.6], lookAt: [5.4, 2.8, -1.6] },
  { id: 'table', label: 'Table Setting', position: [1.6, 1.65, 3.3], lookAt: [0.2, 0.9, 0.2] },
];

interface DiningRoomHero3DProps {
  scrollProgressRef: React.MutableRefObject<number>;
  fallbackImage: string;
}

export const DiningRoomHero3D: React.FC<DiningRoomHero3DProps> = ({
  scrollProgressRef,
  fallbackImage,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activePresetRef = useRef<CameraPreset>(CAMERA_PRESETS[0]);
  const pointerOffsetRef = useRef({ x: 0, y: 0 });
  const requestRenderRef = useRef<(() => void) | null>(null);

  const [presetId, setPresetId] = useState<string>('room');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(true);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const audioCtxRef = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);

  const toggleAmbientAudio = () => {
    try {
      if (!audioEnabled) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = 0.035;
        master.connect(ctx.destination);

        // Warm low dining room harmonic chord (F2 + C3 + A3) filtered softly
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        filter.connect(master);

        [87.31, 130.81, 220.0].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = freq;
          const oscGain = ctx.createGain();
          oscGain.gain.value = idx === 0 ? 0.5 : 0.22;
          osc.connect(oscGain);
          oscGain.connect(filter);
          osc.start();
        });

        audioCtxRef.current = { ctx, gain: master };
        setAudioEnabled(true);
      } else {
        audioCtxRef.current?.ctx.close();
        audioCtxRef.current = null;
        setAudioEnabled(false);
      }
    } catch {
      setAudioEnabled(false);
    }
  };

  useEffect(() => {
    return () => {
      audioCtxRef.current?.ctx.close();
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setWebglFailed(true);
      return;
    }

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;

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
    renderer.toneMappingExposure = 1.12;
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
    scene.background = new THREE.Color(0x0d0d0f);
    scene.fog = new THREE.FogExp2(0x0d0d0f, 0.032);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 60);
    camera.position.set(...activePresetRef.current.position);
    const currentLookAt = new THREE.Vector3(...activePresetRef.current.lookAt);
    camera.lookAt(currentLookAt);

    // 3-Point Warm/Cool Lighting
    const hemi = new THREE.HemisphereLight(0x4b6594, 0x261a11, 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffd6a0, 1.75);
    keyLight.position.set(-2.5, 9.5, 5.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -11;
      keyLight.shadow.camera.right = 11;
      keyLight.shadow.camera.top = 11;
      keyLight.shadow.camera.bottom = -11;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const barWarmLight = new THREE.PointLight(0xffb563, 6.5, 13, 2);
    barWarmLight.position.set(-4.6, 2.8, -1.2);
    scene.add(barWarmLight);

    const chandelierWarmLight = new THREE.PointLight(0xffc980, 7.0, 16, 2);
    chandelierWarmLight.position.set(0.4, 5.4, 0.2);
    scene.add(chandelierWarmLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const terrazzoTex = createTerrazzoTexture(maxAniso);
    const stoneBump = createHonedStoneBump(maxAniso);

    // Materials
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: terrazzoTex,
      bumpMap: stoneBump,
      bumpScale: 0.015,
      roughness: 0.34,
      metalness: 0.12,
    });
    const plasterMat = new THREE.MeshStandardMaterial({
      color: 0x1b1a1e,
      bumpMap: stoneBump,
      bumpScale: 0.02,
      roughness: 0.85,
      metalness: 0.04,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x2e1f17,
      roughness: 0.56,
      metalness: 0.05,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x5c3621,
      roughness: 0.62,
      metalness: 0.05,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a25d,
      roughness: 0.22,
      metalness: 0.92,
    });
    const graniteMat = new THREE.MeshStandardMaterial({
      color: 0x1f2126,
      bumpMap: stoneBump,
      bumpScale: 0.015,
      roughness: 0.2,
      metalness: 0.18,
    });
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffb866,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.0,
    });

    // Architectural Shell (16-foot Art Deco hall)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 22), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(18, 22), plasterMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 7.4;
    scene.add(ceiling);

    // Art Deco Coffered Ceiling Beams
    for (let z = -8; z <= 8; z += 4) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 0.45), plasterMat);
      beam.position.set(0, 7.22, z);
      scene.add(beam);

      const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.04, 0.48), brassMat);
      brassTrim.position.set(0, 7.03, z);
      scene.add(brassTrim);
    }

    // Left Bar Wall & Back Wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.4, 22), plasterMat);
    leftWall.position.set(-7.2, 3.7, 0);
    scene.add(leftWall);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 7.4, 0.4), plasterMat);
    backWall.position.set(0, 3.7, -9.5);
    scene.add(backWall);

    // Custom GLSL Manhattan Dusk Skyline Backdrop behind arched windows
    const skylineUniforms = { uTime: { value: 0 } };
    const skylineMat = new THREE.ShaderMaterial({
      uniforms: skylineUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main() {
          vec3 twilightBottom = vec3(0.09, 0.11, 0.19);
          vec3 twilightTop = vec3(0.02, 0.03, 0.07);
          vec3 col = mix(twilightBottom, twilightTop, smoothstep(0.0, 1.0, vUv.y));

          // Stylized Financial District skyscraper silhouettes
          float tower = step(0.18, fract(vUv.x * 7.0));
          float towerHeight = 0.25 + 0.52 * hash(vec2(floor(vUv.x * 7.0), 1.0));
          float inBuilding = step(vUv.y, towerHeight) * tower;
          col = mix(col, vec3(0.04, 0.05, 0.08), inBuilding);

          // Warm lit apartment/office windows
          vec2 grid = floor(vec2(vUv.x * 90.0, vUv.y * 65.0));
          float lit = step(0.76, hash(grid)) * inBuilding;
          float shimmer = 0.85 + 0.15 * sin(uTime * 1.4 + hash(grid) * 6.28);
          col += vec3(0.95, 0.72, 0.36) * lit * 0.65 * shimmer;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skylinePlane = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), skylineMat);
    skylinePlane.rotation.y = -Math.PI / 2;
    skylinePlane.position.set(7.8, 3.6, -0.5);
    scene.add(skylinePlane);

    // Monumental Art Deco Arched Window Piers on Right Wall
    for (let i = 0; i < 4; i++) {
      const zPos = -7.5 + i * 5.0;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.4, 1.15), plasterMat);
      pier.position.set(6.8, 3.7, zPos);
      scene.add(pier);

      const pierBrass = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 1.2), brassMat);
      pierBrass.position.set(6.8, 4.9, zPos);
      scene.add(pierBrass);
    }

    // Window Mullions & Arch Frame
    for (let i = 0; i < 3; i++) {
      const zCenter = -5.0 + i * 5.0;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 4.0), plasterMat);
      sill.position.set(6.8, 0.45, zCenter);
      scene.add(sill);

      const transom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 3.9), walnutMat);
      transom.position.set(6.75, 3.2, zCenter);
      scene.add(transom);

      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.2, 0.12), walnutMat);
      mullion.position.set(6.75, 3.5, zCenter);
      scene.add(mullion);
    }

    // Composite Art Deco Chandeliers (3-part+ THREE.Group each)
    const buildChandelier = (x: number, z: number) => {
      const group = new THREE.Group();
      group.position.set(x, 7.2, z);

      const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.16, 16), brassMat);
      rosette.position.y = -0.08;
      group.add(rosette);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.85, 12), brassMat);
      stem.position.y = -1.0;
      group.add(stem);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 10, 28), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -1.95;
      group.add(ring);

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.03), brassMat);
        arm.position.set(Math.cos(ang) * 0.38, -1.95, Math.sin(ang) * 0.38);
        arm.rotation.y = -ang;
        group.add(arm);

        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), globeMat);
        globe.position.set(Math.cos(ang) * 0.75, -1.8, Math.sin(ang) * 0.75);
        group.add(globe);
      }
      return group;
    };

    scene.add(buildChandelier(0.2, -3.5));
    scene.add(buildChandelier(0.2, 2.2));

    // Composite Granite & Fluted Brass Bar (Left Zone)
    const barGroup = new THREE.Group();
    barGroup.position.set(-4.6, 0, -1.6);

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.04, 7.4), walnutMat);
    barBase.position.y = 0.52;
    barBase.castShadow = !isSoftwareGl;
    barBase.receiveShadow = !isSoftwareGl;
    barGroup.add(barBase);

    const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 7.7), graniteMat);
    barTop.position.set(0.08, 1.09, 0);
    barTop.castShadow = !isSoftwareGl;
    barTop.receiveShadow = !isSoftwareGl;
    barGroup.add(barTop);

    const barFootRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 7.5, 12), brassMat);
    barFootRail.rotation.x = Math.PI / 2;
    barFootRail.position.set(0.78, 0.2, 0);
    barGroup.add(barFootRail);

    // Back-lit liquor shelf & InstancedMesh bottles
    const backBarCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.4, 7.0), walnutMat);
    backBarCabinet.position.set(-2.0, 1.7, 0);
    barGroup.add(backBarCabinet);

    const backBarGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 2.1),
      new THREE.MeshStandardMaterial({
        color: 0xffd194,
        emissive: 0xd99442,
        emissiveIntensity: 0.75,
        roughness: 0.4,
      })
    );
    backBarGlow.rotation.y = Math.PI / 2;
    backBarGlow.position.set(-1.71, 2.1, 0);
    barGroup.add(backBarGlow);

    const bottleGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.28, 10);
    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0xc28a45,
      roughness: 0.15,
      metalness: 0.25,
    });
    const bottleCount = 36;
    const bottles = new THREE.InstancedMesh(bottleGeo, bottleMat, bottleCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < bottleCount; i++) {
      const shelf = Math.floor(i / 18);
      const colIdx = i % 18;
      dummy.position.set(-1.62, 1.45 + shelf * 0.75, -2.8 + colIdx * 0.33);
      const scaleY = 0.88 + (i % 3) * 0.12;
      dummy.scale.set(1, scaleY, 1);
      dummy.updateMatrix();
      bottles.setMatrixAt(i, dummy.matrix);
      tint.setHex(i % 4 === 0 ? 0x3b6e52 : i % 3 === 0 ? 0xd49b4b : 0x8f4b27);
      bottles.setColorAt(i, tint);
    }
    bottles.computeBoundingSphere();
    barGroup.add(bottles);
    scene.add(barGroup);

    // Composite Dining Tables with Leather Banquettes & Candlelit Table Settings
    const buildTableVignette = (x: number, z: number) => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.72, 16), brassMat);
      pedestal.position.y = 0.36;
      pedestal.castShadow = !isSoftwareGl;
      group.add(pedestal);

      const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.95), walnutMat);
      tabletop.position.y = 0.75;
      tabletop.castShadow = !isSoftwareGl;
      tabletop.receiveShadow = !isSoftwareGl;
      group.add(tabletop);

      // Brass table lamp
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 14), brassMat);
      lampBase.position.set(-0.38, 0.8, -0.2);
      group.add(lampBase);

      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 8), brassMat);
      lampStem.position.set(-0.38, 0.94, -0.2);
      group.add(lampStem);

      const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.12, 16), globeMat);
      lampShade.position.set(-0.38, 1.08, -0.2);
      group.add(lampShade);

      // Stoneware plates & wine goblets
      for (const px of [-0.12, 0.3]) {
        const plate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.13, 0.025, 20),
          new THREE.MeshStandardMaterial({ color: 0x26262b, roughness: 0.45 })
        );
        plate.position.set(px, 0.79, 0.14);
        group.add(plate);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), brassMat);
        stem.position.set(px + 0.16, 0.84, -0.05);
        group.add(stem);

        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.025, 0.1, 14),
          new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            roughness: 0.08,
            metalness: 0.0,
            transparent: true,
            opacity: 0.42,
            clearcoat: 1.0,
          })
        );
        bowl.position.set(px + 0.16, 0.94, -0.05);
        group.add(bowl);
      }

      // Banquette bench behind table
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.46, 0.58), leatherMat);
      seat.position.set(0, 0.23, -0.78);
      seat.castShadow = !isSoftwareGl;
      seat.receiveShadow = !isSoftwareGl;
      group.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.68, 0.18), leatherMat);
      back.position.set(0, 0.72, -1.0);
      back.castShadow = !isSoftwareGl;
      group.add(back);

      return group;
    };

    scene.add(buildTableVignette(0.3, 0.3));
    scene.add(buildTableVignette(3.5, 0.3));
    scene.add(buildTableVignette(0.3, -3.5));
    scene.add(buildTableVignette(3.5, -3.5));

    // Warm Floating Candlelight Motes (60 subtle particles)
    const moteCount = 60;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 11;
      motePositions[i * 3 + 1] = 0.6 + Math.random() * 5.2;
      motePositions[i * 3 + 2] = -6 + Math.random() * 11;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe6be78,
      size: 0.045,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Reusable scratch vectors (zero GC in loop)
    const targetCamPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();
    const startTime = performance.now();
    let lastTime = startTime;
    let frameId = 0;
    let disposed = false;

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

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      skylineUniforms.uTime.value = elapsed;

      // Subtle rising motes
      if (!prefersReducedMotion) {
        const posAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < moteCount; i++) {
          let y = posAttr.getY(i) + dt * 0.14;
          if (y > 6.2) y = 0.6;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }

      // Smooth damped camera transition combining preset + scroll + pointer parallax
      const preset = activePresetRef.current;
      const scrollDrift = scrollProgressRef.current * 2.1;
      const px = pointerOffsetRef.current.x * 0.45;
      const py = pointerOffsetRef.current.y * 0.22;

      targetCamPos.set(
        preset.position[0] + px,
        preset.position[1] + py - scrollDrift * 0.2,
        preset.position[2] - scrollDrift
      );
      targetLook.set(preset.lookAt[0] + px * 0.3, preset.lookAt[1], preset.lookAt[2] - scrollDrift * 0.5);

      const dampFactor = prefersReducedMotion ? 1 : 1 - Math.exp(-4.2 * dt);
      camera.position.lerp(targetCamPos, dampFactor);
      currentLookAt.lerp(targetLook, dampFactor);
      camera.lookAt(currentLookAt);

      renderer.render(scene, camera);

      if (prefersReducedMotion) {
        return; // static render for reduced motion
      }
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    requestRenderRef.current = () => {
      if (prefersReducedMotion) {
        tick();
      }
    };

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      if (prefersReducedMotion) tick();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerOffsetRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerOffsetRef.current.y = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
        pointerOffsetRef.current.x = THREE.MathUtils.clamp(e.gamma / 30, -1, 1);
        pointerOffsetRef.current.y = THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1);
      }
    };

    window.addEventListener('resize', handleResize);
    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('deviceorientation', handleOrientation);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('deviceorientation', handleOrientation);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposeObject3D(scene);
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  const handleSelectPreset = (preset: CameraPreset) => {
    activePresetRef.current = preset;
    setPresetId(preset.id);
    requestRenderRef.current?.();
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0D0D0F]" data-testid="hero-3d-stage">
      {webglFailed ? (
        <img
          src={fallbackImage}
          alt="Editorial visualization of Crown Shy inside 70 Pine Street"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-80"
        />
      ) : (
        <div ref={mountRef} className="w-full h-full" aria-label="Interactive 3D architectural view of Crown Shy at 70 Pine Street" />
      )}

      {/* Subtle architectural vignette scrim so foreground typography holds >= 4.5:1 contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D0D0F]/90 via-[#0D0D0F]/50 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0D0D0F] via-[#0D0D0F]/60 to-transparent"
      />

      {/* Unified Collapsible Bottom Control Dock (solid/rgba only, no backdrop-filter over WebGL) */}
      {!webglFailed && (
        <div className="no-print absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            aria-expanded={!dockCollapsed}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#E0BE7D] bg-[#151519]/95 border border-[#C9A25D]/30 rounded-md hover:border-[#C9A25D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{dockCollapsed ? '3D Camera Controls' : 'Hide Controls'}</span>
            {dockCollapsed ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {!dockCollapsed && (
            <div className="mt-2 flex flex-nowrap overflow-x-auto items-center gap-1.5 px-3 py-2 bg-[#151519]/95 border border-[#C9A25D]/25 rounded-lg shadow-xl max-w-[94vw]">
              {CAMERA_PRESETS.map((preset) => {
                const active = presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#C9A25D] text-[#0D0D0F]'
                        : 'text-[#B3ACA0] hover:text-[#F4EFE6] hover:bg-[#1C1C22]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}

              <span className="hidden sm:inline-block h-4 w-px bg-[#C9A25D]/25 mx-1" aria-hidden="true" />

              <button
                type="button"
                onClick={toggleAmbientAudio}
                aria-label={audioEnabled ? 'Mute ambient room resonance' : 'Play ambient room resonance'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  audioEnabled
                    ? 'bg-[#1C1C22] text-[#E0BE7D] border border-[#C9A25D]/40'
                    : 'text-[#B3ACA0] hover:text-[#F4EFE6] hover:bg-[#1C1C22]'
                }`}
              >
                {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{audioEnabled ? 'Ambience On' : 'Ambience'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
