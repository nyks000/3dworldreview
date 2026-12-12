import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

export function createCar3DLayer(map) {
  const WHEEL_RADIUS = 0.34;

  const carState = {
    lon: 32.4745,
    lat: 37.9627,
    heading: 0,
    currentSteerRad: 0,
    wheelSpinRad: 0,
    isPlaying: false
  };

  let renderer = null;
  let mapInstance = map;
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();

  // Lighting
  const sun = new THREE.DirectionalLight(0xfff6e8, 1.35);
  sun.position.set(25, 60, -35);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.9));

  // Root car assembly (+Y Up, -Z Forward, +X Right)
  const carRoot = new THREE.Group();
  scene.add(carRoot);

  // Soft ground shadow disc + high-contrast locator ring & forward chevron
  const shadowGeo = new THREE.CircleGeometry(2.3, 32);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x05070c,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.02;
  carRoot.add(shadowMesh);

  const ringGeo = new THREE.RingGeometry(2.35, 2.75, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.04;
  carRoot.add(ringMesh);

  const chevronGeo = new THREE.ConeGeometry(0.65, 1.15, 3);
  chevronGeo.rotateX(-Math.PI / 2);
  const chevronMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.95,
    depthWrite: false
  });
  const chevronMesh = new THREE.Mesh(chevronGeo, chevronMat);
  chevronMesh.scale.set(1.0, 0.05, 1.0);
  chevronMesh.position.set(0, 0.05, -3.25);
  carRoot.add(chevronMesh);

  // Body group (rotates gently on Z for corner roll)
  const bodyGroup = new THREE.Group();
  carRoot.add(bodyGroup);

  const paintMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.55 });
  const roofSignMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.1 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.9 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.55 });

  // Lower chassis
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.66, 4.18), paintMat);
  lowerBody.position.set(0, 0.66, 0);
  bodyGroup.add(lowerBody);

  // Front & rear dark bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.26, 0.22), trimMat);
  frontBumper.position.set(0, 0.42, -2.04);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.28, 0.22), trimMat);
  rearBumper.position.set(0, 0.43, 2.04);
  bodyGroup.add(rearBumper);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 2.15), paintMat);
  cabin.position.set(0, 1.24, 0.2);
  bodyGroup.add(cabin);

  // Windshield (sloped) & rear window
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.5, 0.12), glassMat);
  windshield.position.set(0, 1.21, -0.88);
  windshield.rotation.x = 0.48;
  bodyGroup.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.46, 0.12), glassMat);
  rearGlass.position.set(0, 1.21, 1.26);
  rearGlass.rotation.x = -0.45;
  bodyGroup.add(rearGlass);

  // Side glass strip
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.36, 1.85), glassMat);
  sideGlass.position.set(0, 1.24, 0.2);
  bodyGroup.add(sideGlass);

  // Side mirrors
  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.15), trimMat);
    mirror.position.set(side * 0.98, 1.02, -0.78);
    bodyGroup.add(mirror);
  });

  // Compact driving-school roof plate
  const roofPlateBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.28), paintMat);
  roofPlateBase.position.set(0, 1.54, 0.05);
  bodyGroup.add(roofPlateBase);

  const roofPlateTop = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.18), roofSignMat);
  roofPlateTop.position.set(0, 1.62, 0.05);
  bodyGroup.add(roofPlateTop);

  // Headlights & Taillights
  [-0.64, 0.64].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headMat);
    hl.position.set(x, 0.72, -2.09);
    bodyGroup.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.08), tailMat);
    tl.position.set(x, 0.76, 2.09);
    bodyGroup.add(tl);
  });

  // Subtle forward headlight beam cone on road
  const beamGeo = new THREE.PlaneGeometry(2.6, 4.4);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.12,
    depthWrite: false
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 0.06, -4.3);
  carRoot.add(beam);

  // 4 Animated Wheels
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.75 });
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.6 });

  const tireGeo = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.24, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(WHEEL_RADIUS * 0.58, WHEEL_RADIUS * 0.58, 0.255, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.265, WHEEL_RADIUS * 1.05, 0.07);

  function makeWheel() {
    const pivot = new THREE.Group();
    const spinGroup = new THREE.Group();
    spinGroup.add(new THREE.Mesh(tireGeo, tireMat));
    spinGroup.add(new THREE.Mesh(rimGeo, rimMat));
    spinGroup.add(new THREE.Mesh(spokeGeo, spokeMat));
    pivot.add(spinGroup);
    return { pivot, spinGroup };
  }

  const fl = makeWheel();
  fl.pivot.position.set(-0.92, WHEEL_RADIUS, -1.32);
  const fr = makeWheel();
  fr.pivot.position.set(0.92, WHEEL_RADIUS, -1.32);
  const rl = makeWheel();
  rl.pivot.position.set(-0.92, WHEEL_RADIUS, 1.32);
  const rr = makeWheel();
  rr.pivot.position.set(0.92, WHEEL_RADIUS, 1.32);

  carRoot.add(fl.pivot, fr.pivot, rl.pivot, rr.pivot);

  const wheels = [fl, fr, rl, rr];
  const mProj = new THREE.Matrix4();
  const mModel = new THREE.Matrix4();
  const rotXMat = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const rotYMat = new THREE.Matrix4();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const scaleVec = new THREE.Vector3();

  const layer = {
    id: 'car-3d',
    type: 'custom',
    renderingMode: '3d',
    onAdd(mapInst, gl) {
      mapInstance = mapInst;
      renderer = new THREE.WebGLRenderer({
        canvas: mapInst.getCanvas(),
        context: gl,
        antialias: !window.RotaCore.IS_MOBILE
      });
      renderer.autoClear = false;
    },
    render(gl, args) {
      if (!renderer) return;
      const matrix = (args && args.defaultProjectionData && args.defaultProjectionData.mainMatrix) || args;
      if (!matrix) return;

      const alt = mapInstance.getTerrain()
        ? (mapInstance.queryTerrainElevation([carState.lon, carState.lat]) || 0)
        : 0;
      const merc = maplibregl.MercatorCoordinate.fromLngLat([carState.lon, carState.lat], alt);
      const meterScale = merc.meterInMercatorCoordinateUnits();
      const z = mapInstance.getZoom();
      const zoomFactor = Math.pow(2, Math.max(-1.2, Math.min(4.2, 17.5 - z)) * 0.88);
      const s = meterScale * 2.6 * zoomFactor;
      const zLift = meterScale * 0.35;

      mProj.fromArray(matrix);
      rotYMat.makeRotationAxis(yAxis, (-carState.heading * Math.PI) / 180);
      scaleVec.set(s, -s, s);
      mModel
        .makeTranslation(merc.x, merc.y, merc.z + zLift)
        .scale(scaleVec)
        .multiply(rotXMat)
        .multiply(rotYMat);

      camera.projectionMatrix.multiplyMatrices(mProj, mModel);

      renderer.resetState();
      renderer.render(scene, camera);
    }
  };

  function update({ lon, lat, heading, targetSteerRad = 0, deltaDist = 0, isPlaying = false, dt = 0.016 }) {
    const clampedSteer = Math.max(-0.48, Math.min(0.48, targetSteerRad));
    const kSteer = 1 - Math.exp(-8 * Math.min(0.1, dt));
    const nextSteer = carState.currentSteerRad + (clampedSteer - carState.currentSteerRad) * kSteer;

    const changed =
      Math.abs(lon - carState.lon) > 1e-8 ||
      Math.abs(lat - carState.lat) > 1e-8 ||
      Math.abs(heading - carState.heading) > 0.02 ||
      Math.abs(nextSteer - carState.currentSteerRad) > 0.002 ||
      Math.abs(deltaDist) > 0.005 ||
      isPlaying !== carState.isPlaying;

    carState.lon = lon;
    carState.lat = lat;
    carState.heading = heading;
    carState.currentSteerRad = nextSteer;
    carState.isPlaying = isPlaying;

    if (deltaDist !== 0) {
      carState.wheelSpinRad -= deltaDist / WHEEL_RADIUS;
    }

    fl.pivot.rotation.y = -carState.currentSteerRad;
    fr.pivot.rotation.y = -carState.currentSteerRad;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].spinGroup.rotation.x = carState.wheelSpinRad;
    }

    // Subtle body roll on cornering & brighter taillights when paused
    bodyGroup.rotation.z = carState.currentSteerRad * 0.14;
    tailMat.emissiveIntensity = isPlaying ? 0.55 : 1.3;

    if (changed && mapInstance) {
      mapInstance.triggerRepaint();
    }
  }

  return { layer, update };
}
