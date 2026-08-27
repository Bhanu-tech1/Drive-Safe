import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { 
  DrivingBehaviorMode, 
  Vehicle3dTelemetry, 
  AlertSeverity,
  DriverMetrics 
} from "../types";
import { 
  AlertTriangle, 
  ShieldAlert, 
  ShieldCheck, 
  Disc, 
  Eye, 
  Wine, 
  Navigation, 
  Camera as CameraIcon, 
  Zap,
  Activity,
  RotateCcw,
  Sparkles,
  Car
} from "lucide-react";

interface Vehicle3dRoadViewProps {
  currentSpeed: number;
  alertSeverity: AlertSeverity;
  driverMetrics: DriverMetrics;
  isExteriorBeaconActive?: boolean;
  onImpairmentTriggered?: (reason: string) => void;
  drivingMode?: DrivingBehaviorMode;
  onChangeDrivingMode?: (mode: DrivingBehaviorMode) => void;
  compact?: boolean;
}

export const Vehicle3dRoadView: React.FC<Vehicle3dRoadViewProps> = ({
  currentSpeed,
  alertSeverity,
  driverMetrics,
  isExteriorBeaconActive = false,
  onImpairmentTriggered,
  drivingMode = "NORMAL",
  onChangeDrivingMode,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  
  // Local telemetry state for UI overlay
  const [telemetry, setTelemetry] = useState<Vehicle3dTelemetry>({
    lanePositionX: 0,
    lateralOffsetMeters: 0,
    steeringAngleDeg: 0,
    swervingIntensity: 0,
    isDrunkDrivingDetected: false,
    isLaneDeparture: false,
    drivingStabilityScore: 98,
    redWarningLightActive: false,
    behaviorReason: "Vehicle securely centered in lane",
  });

  const [activeDrivingMode, setActiveDrivingMode] = useState<DrivingBehaviorMode>(drivingMode);
  const [cameraView, setCameraView] = useState<"CHASE" | "TOP_DOWN" | "COCKPIT">("CHASE");
  const [showTrajectory, setShowTrajectory] = useState<boolean>(true);

  // Sync prop changes
  useEffect(() => {
    setActiveDrivingMode(drivingMode);
  }, [drivingMode]);

  // Three.js References
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const carGroupRef = useRef<THREE.Group | null>(null);
  const wheelsRef = useRef<THREE.Mesh[]>([]);
  const roadStripesRef = useRef<THREE.InstancedMesh | null>(null);
  const leftRoadStripesRef = useRef<THREE.InstancedMesh | null>(null);
  const rightRoadStripesRef = useRef<THREE.InstancedMesh | null>(null);
  const guardrailsRef = useRef<THREE.Group | null>(null);
  const streetlightsRef = useRef<THREE.Group | null>(null);
  const taillightsRef = useRef<THREE.Mesh[]>([]);
  const redBeaconLightsRef = useRef<THREE.PointLight[]>([]);
  const headlightsRef = useRef<THREE.SpotLight[]>([]);
  const trajectoryLineRef = useRef<THREE.Line | null>(null);
  const skidParticlesRef = useRef<THREE.Points | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  // Physics & Simulation variables
  const simTimeRef = useRef<number>(0);
  const carLateralXRef = useRef<number>(0);
  const carYawRef = useRef<number>(0);
  const carRollRef = useRef<number>(0);
  const roadScrollOffsetRef = useRef<number>(0);

  // Initialize Three.js Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 320;

    // 1. Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0c10);
    scene.fog = new THREE.FogExp2(0x0a0c10, 0.015);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 300);
    camera.position.set(0, 4.5, -9.5);
    camera.lookAt(0, 1.2, 12);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0x334155, 1.2);
    scene.add(ambientLight);

    const moonLight = new THREE.DirectionalLight(0x94a3b8, 1.5);
    moonLight.position.set(20, 40, -20);
    moonLight.castShadow = true;
    scene.add(moonLight);

    // 5. Build Environment & Road
    buildRoadEnvironment(scene);

    // 6. Build 3D Car Model
    const { carGroup, wheels, taillights, redBeacons, headlights } = createCarModel();
    scene.add(carGroup);
    carGroupRef.current = carGroup;
    wheelsRef.current = wheels;
    taillightsRef.current = taillights;
    redBeaconLightsRef.current = redBeacons;
    headlightsRef.current = headlights;

    // 7. Trajectory Line
    const trajectoryLine = createTrajectoryLine();
    scene.add(trajectoryLine);
    trajectoryLineRef.current = trajectoryLine;

    // 8. Skid Particle System
    const skidParticles = createSkidParticles();
    scene.add(skidParticles);
    skidParticlesRef.current = skidParticles;

    // Resize Observer
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const entry = entries[0];
      const newWidth = entry.contentRect.width;
      const newHeight = entry.contentRect.height;
      if (newWidth > 0 && newHeight > 0 && cameraRef.current && rendererRef.current) {
        cameraRef.current.aspect = newWidth / newHeight;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(newWidth, newHeight);
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      renderer.dispose();
      container.innerHTML = "";
    };
  }, []);

  // Road Construction Helper
  function buildRoadEnvironment(scene: THREE.Scene) {
    const roadWidth = 14; // 3 lanes (each ~4.6m)
    const roadLength = 220;

    // Asphalt Main Plane
    const roadGeo = new THREE.PlaneGeometry(roadWidth, roadLength);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x181a20,
      roughness: 0.85,
      metalness: 0.15,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, 50);
    road.receiveShadow = true;
    scene.add(road);

    // Shoulder Grass / Terrain
    const grassGeo = new THREE.PlaneGeometry(80, roadLength);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x061109,
      roughness: 0.95,
      metalness: 0.05,
    });
    const leftGrass = new THREE.Mesh(grassGeo, grassMat);
    leftGrass.rotation.x = -Math.PI / 2;
    leftGrass.position.set(-roadWidth / 2 - 40, -0.05, 50);
    scene.add(leftGrass);

    const rightGrass = new THREE.Mesh(grassGeo, grassMat);
    rightGrass.rotation.x = -Math.PI / 2;
    rightGrass.position.set(roadWidth / 2 + 40, -0.05, 50);
    scene.add(rightGrass);

    // Rumble Strips / Curbs (Red & White alternating curbs)
    createCurbs(scene, -roadWidth / 2, roadLength);
    createCurbs(scene, roadWidth / 2, roadLength);

    // Dashed Lane Stripes (Instanced meshes for optimal 60fps rendering)
    const stripeGeo = new THREE.PlaneGeometry(0.24, 4);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });

    // Left dashed lane divider (x = -2.35)
    const count = 35;
    const leftStripes = new THREE.InstancedMesh(stripeGeo, stripeMat, count);
    leftStripes.rotation.x = -Math.PI / 2;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(-2.35, -30 + i * 7, 0.02);
      dummy.updateMatrix();
      leftStripes.setMatrixAt(i, dummy.matrix);
    }
    leftStripes.instanceMatrix.needsUpdate = true;
    scene.add(leftStripes);
    leftRoadStripesRef.current = leftStripes;

    // Right dashed lane divider (x = +2.35)
    const rightStripes = new THREE.InstancedMesh(stripeGeo, stripeMat, count);
    rightStripes.rotation.x = -Math.PI / 2;
    for (let i = 0; i < count; i++) {
      dummy.position.set(2.35, -30 + i * 7, 0.02);
      dummy.updateMatrix();
      rightStripes.setMatrixAt(i, dummy.matrix);
    }
    rightStripes.instanceMatrix.needsUpdate = true;
    scene.add(rightStripes);
    rightRoadStripesRef.current = rightStripes;

    // Center solid line (for two-way transition simulation)
    const centerStripeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const centerStripes = new THREE.InstancedMesh(stripeGeo, centerStripeMat, count);
    centerStripes.rotation.x = -Math.PI / 2;
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, -30 + i * 7, 0.02);
      dummy.updateMatrix();
      centerStripes.setMatrixAt(i, dummy.matrix);
    }
    centerStripes.instanceMatrix.needsUpdate = true;
    scene.add(centerStripes);
    roadStripesRef.current = centerStripes;

    // Outer Guardrails
    const guardrailGroup = new THREE.Group();
    const guardGeo = new THREE.BoxGeometry(0.2, 0.6, 220);
    const guardMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 });
    
    const leftGuard = new THREE.Mesh(guardGeo, guardMat);
    leftGuard.position.set(-roadWidth / 2 - 0.4, 0.4, 50);
    guardrailGroup.add(leftGuard);

    const rightGuard = new THREE.Mesh(guardGeo, guardMat);
    rightGuard.position.set(roadWidth / 2 + 0.4, 0.4, 50);
    guardrailGroup.add(rightGuard);

    scene.add(guardrailGroup);
    guardrailsRef.current = guardrailGroup;

    // Overhead Light Posts
    const lightGroup = new THREE.Group();
    for (let z = -20; z < 180; z += 35) {
      const poleGeo = new THREE.CylinderGeometry(0.1, 0.12, 7);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 });
      
      const leftPole = new THREE.Mesh(poleGeo, poleMat);
      leftPole.position.set(-roadWidth / 2 - 1.2, 3.5, z);
      lightGroup.add(leftPole);

      // Light fixture arm
      const armGeo = new THREE.BoxGeometry(2.5, 0.1, 0.1);
      const leftArm = new THREE.Mesh(armGeo, poleMat);
      leftArm.position.set(-roadWidth / 2 + 0.1, 6.9, z);
      lightGroup.add(leftArm);

      // Lamp glow
      const lampGlow = new THREE.PointLight(0xffedd5, 0.6, 25);
      lampGlow.position.set(-roadWidth / 2 + 1.2, 6.7, z);
      lightGroup.add(lampGlow);
    }
    scene.add(lightGroup);
    streetlightsRef.current = lightGroup;
  }

  function createCurbs(scene: THREE.Scene, xPos: number, length: number) {
    const curbGeo = new THREE.BoxGeometry(0.5, 0.15, length);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(xPos, 0.08, 50);
    scene.add(curb);
  }

  // 3D Car Model Constructor
  function createCarModel() {
    const carGroup = new THREE.Group();
    const wheels: THREE.Mesh[] = [];
    const taillights: THREE.Mesh[] = [];
    const redBeacons: THREE.PointLight[] = [];
    const headlights: THREE.SpotLight[] = [];

    // 1. Main Car Chassis (Lower body)
    const bodyGeo = new THREE.BoxGeometry(1.85, 0.65, 4.2);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7, // Sport Blue
      metalness: 0.85,
      roughness: 0.22,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.55;
    body.castShadow = true;
    body.receiveShadow = true;
    carGroup.add(body);

    // 2. Cabin / Roof (Upper Greenhouse)
    const cabinGeo = new THREE.BoxGeometry(1.5, 0.55, 2.2);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a, // Glass / Dark Carbon
      metalness: 0.9,
      roughness: 0.1,
    });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(0, 1.05, -0.2);
    cabin.castShadow = true;
    carGroup.add(cabin);

    // Front Windshield slope
    const windshieldGeo = new THREE.BufferGeometry();
    // Dark glass materials
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      metalness: 0.1,
      roughness: 0.1,
      transmission: 0.6,
      transparent: true,
      opacity: 0.85,
    });
    const frontWindshield = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.75), glassMat);
    frontWindshield.rotation.x = -Math.PI / 3.5;
    frontWindshield.position.set(0, 0.98, 0.95);
    carGroup.add(frontWindshield);

    const rearWindshield = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), glassMat);
    rearWindshield.rotation.x = Math.PI / 3.2;
    rearWindshield.position.set(0, 0.98, -1.35);
    carGroup.add(rearWindshield);

    // 3. Wheels & Rims
    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });

    const wheelPositions = [
      { x: -0.92, y: 0.34, z: 1.35 }, // Front Left
      { x: 0.92, y: 0.34, z: 1.35 },  // Front Right
      { x: -0.92, y: 0.34, z: -1.35 }, // Rear Left
      { x: 0.92, y: 0.34, z: -1.35 },  // Rear Right
    ];

    wheelPositions.forEach((pos) => {
      const wheelHub = new THREE.Mesh(wheelGeo, wheelMat);
      wheelHub.rotation.z = Math.PI / 2;
      wheelHub.position.set(pos.x, pos.y, pos.z);
      wheelHub.castShadow = true;

      // Rim
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 8), rimMat);
      rim.rotation.z = Math.PI / 2;
      wheelHub.add(rim);

      carGroup.add(wheelHub);
      wheels.push(wheelHub);
    });

    // 4. Front Headlights (Spotlights & Glowing Bulbs)
    const headGlowMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const leftHeadlight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.08), headGlowMat);
    leftHeadlight.position.set(-0.65, 0.58, 2.11);
    carGroup.add(leftHeadlight);

    const rightHeadlight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.08), headGlowMat);
    rightHeadlight.position.set(0.65, 0.58, 2.11);
    carGroup.add(rightHeadlight);

    // Front Spotlights illuminating the road ahead
    const leftSpot = new THREE.SpotLight(0xffffff, 2.5, 35, Math.PI / 5, 0.3, 1);
    leftSpot.position.set(-0.65, 0.6, 2.1);
    leftSpot.target.position.set(-0.65, 0, 18);
    carGroup.add(leftSpot);
    carGroup.add(leftSpot.target);
    headlights.push(leftSpot);

    const rightSpot = new THREE.SpotLight(0xffffff, 2.5, 35, Math.PI / 5, 0.3, 1);
    rightSpot.position.set(0.65, 0.6, 2.1);
    rightSpot.target.position.set(0.65, 0, 18);
    carGroup.add(rightSpot);
    carGroup.add(rightSpot.target);
    headlights.push(rightSpot);

    // 5. Rear LED Taillight Bar (Bright red emissive)
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const taillightBar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.08), tailMat);
    taillightBar.position.set(0, 0.65, -2.11);
    carGroup.add(taillightBar);
    taillights.push(taillightBar);

    // 6. Emergency Red Strobe Warning Beacons on Vehicle Roof
    const beaconGeo = new THREE.SphereGeometry(0.08, 12, 12);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });

    const leftRoofBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    leftRoofBeacon.position.set(-0.45, 1.38, -0.2);
    carGroup.add(leftRoofBeacon);

    const rightRoofBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    rightRoofBeacon.position.set(0.45, 1.38, -0.2);
    carGroup.add(rightRoofBeacon);

    const redBeaconLight = new THREE.PointLight(0xff0000, 0, 12);
    redBeaconLight.position.set(0, 1.5, -0.2);
    carGroup.add(redBeaconLight);
    redBeaconLightsRef.current.push(redBeaconLight);

    // Rear license plate / diffuser
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.15), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    diffuser.position.set(0, 0.28, -2.12);
    carGroup.add(diffuser);

    return { carGroup, wheels, taillights, redBeacons: [redBeaconLight], headlights };
  }

  // Trajectory Guide Ribbon
  function createTrajectoryLine() {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 30; i++) {
      points.push(new THREE.Vector3(0, 0.04, i * 2.5));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({ color: 0x10b981, linewidth: 3 });
    return new THREE.Line(geometry, material);
  }

  // Skid Particle System
  function createSkidParticles() {
    const particleCount = 60;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = 0;
      positions[i + 1] = 0.05;
      positions[i + 2] = -100;

      colors[i] = 0.8;
      colors[i + 1] = 0.8;
      colors[i + 2] = 0.8;
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.35,
      vertexColors: true,
      transparent: true,
      opacity: 0.4,
    });

    return new THREE.Points(geometry, material);
  }

  // Real-time Animation & Physics Loop (60 FPS)
  useEffect(() => {
    let lastTime = performance.now();

    const animate = (now: number) => {
      animFrameIdRef.current = requestAnimationFrame(animate);

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      simTimeRef.current += dt;
      const t = simTimeRef.current;

      const speedKmh = Math.max(0, currentSpeed);
      const speedFactor = speedKmh / 60; // Base normal speed multiplier
      const isMoving = speedKmh > 1;

      // 1. Determine Driving Impairment & Swerve Trajectory
      let targetX = 0;
      let targetYaw = 0;
      let targetRoll = 0;
      let swervePct = 0;
      let isDrunk = false;
      let isLaneDep = false;
      let stabilityScore = 98;
      let reason = "Vehicle securely centered in lane";

      // Detect from active mode or driver camera fatigue/distraction
      const isDriverAsleepOrDistracted =
        driverMetrics.eyesClosed ||
        driverMetrics.headDirection === "DOWN_DROWSY" ||
        driverMetrics.alertSeverity === "CRITICAL";

      if (activeDrivingMode === "DRINK_AND_DRIVE" || (isDriverAsleepOrDistracted && activeDrivingMode !== "NORMAL")) {
        isDrunk = true;
        // Violent, irregular multi-harmonic sine weaving mimicking impaired motor control
        const primarySwerve = Math.sin(t * 1.8) * 2.8;
        const secondaryOscillation = Math.sin(t * 3.7 + 1.2) * 1.1;
        const suddenJerk = Math.sin(t * 0.7) > 0.6 ? Math.sin(t * 5.2) * 1.4 : 0;
        
        targetX = primarySwerve + secondaryOscillation + suddenJerk;
        targetYaw = (Math.cos(t * 1.8) * 0.28) + (Math.cos(t * 3.7) * 0.15);
        targetRoll = -targetYaw * 0.65; // High chassis body roll

        swervePct = Math.min(100, Math.round(Math.abs(targetX / 3.8) * 100));
        isLaneDep = Math.abs(targetX) > 2.1;
        stabilityScore = Math.max(8, 100 - swervePct);
        reason = isLaneDep
          ? "CRITICAL: Severe Lane Departure & Drunk Driving Swerve Detected!"
          : "DUI HAZARD: Erratic Steering Oscillations & Inconsistent Trajectory!";

      } else if (activeDrivingMode === "LANE_DRIFT" || driverMetrics.alertSeverity === "WARNING") {
        // Slow drifting towards shoulder
        targetX = Math.sin(t * 0.8) * 2.4;
        targetYaw = Math.cos(t * 0.8) * 0.12;
        targetRoll = -targetYaw * 0.4;
        swervePct = 55;
        isLaneDep = Math.abs(targetX) > 2.0;
        stabilityScore = 62;
        reason = isLaneDep ? "Lane Boundary Exceeded: Inattentive Lateral Drift" : "Vigilance Warning: Minor Lane Wander";

      } else if (activeDrivingMode === "AGGRESSIVE_SWERVE") {
        // Rapid zig-zag
        targetX = Math.sin(t * 3.4) * 3.2;
        targetYaw = Math.cos(t * 3.4) * 0.35;
        targetRoll = -targetYaw * 0.8;
        swervePct = 88;
        isLaneDep = true;
        stabilityScore = 22;
        reason = "Aggressive Erratic Swerving & Hazard Avoidance";

      } else if (activeDrivingMode === "EMERGENCY_STOP" || currentSpeed === 0) {
        targetX = carLateralXRef.current * 0.98;
        targetYaw = 0;
        targetRoll = 0;
        swervePct = 0;
        stabilityScore = 95;
        reason = "Emergency Stop Completed";

      } else {
        // Normal smooth cruising with micro highway adjustments
        targetX = Math.sin(t * 0.3) * 0.35;
        targetYaw = Math.cos(t * 0.3) * 0.02;
        targetRoll = 0;
        swervePct = 4;
        stabilityScore = 98;
        reason = "All safety systems normal. Vehicle tracking lane center.";
      }

      // Smooth interpolation for car physics
      carLateralXRef.current += (targetX - carLateralXRef.current) * (dt * 5.0);
      carYawRef.current += (targetYaw - carYawRef.current) * (dt * 6.5);
      carRollRef.current += (targetRoll - carRollRef.current) * (dt * 6.0);

      // Update 3D Car Position & Rotation
      if (carGroupRef.current) {
        const car = carGroupRef.current;
        car.position.x = carLateralXRef.current;
        car.rotation.y = carYawRef.current;
        car.rotation.z = carRollRef.current;

        // Subtle road bump suspension bounce
        car.position.y = isMoving ? 0.05 + Math.sin(t * 18 * speedFactor) * 0.015 : 0;
      }

      // 2. Rotate Wheels
      if (isMoving) {
        const wheelRotationDelta = (speedKmh * 0.06) * dt;
        wheelsRef.current.forEach((w) => {
          w.rotation.x += wheelRotationDelta;
        });
      }

      // 3. Scroll Road Markings & Environment with Speed
      if (isMoving) {
        const scrollSpeed = (speedKmh * 0.45) * dt;
        roadScrollOffsetRef.current = (roadScrollOffsetRef.current + scrollSpeed) % 7;

        const updateStripes = (instancedMesh: THREE.InstancedMesh | null, xBase: number) => {
          if (!instancedMesh) return;
          const count = instancedMesh.count;
          const dummy = new THREE.Object3D();
          for (let i = 0; i < count; i++) {
            const zPos = -30 + i * 7 - roadScrollOffsetRef.current;
            dummy.position.set(xBase, zPos, 0.02);
            dummy.updateMatrix();
            instancedMesh.setMatrixAt(i, dummy.matrix);
          }
          instancedMesh.instanceMatrix.needsUpdate = true;
        };

        updateStripes(leftRoadStripesRef.current, -2.35);
        updateStripes(rightRoadStripesRef.current, 2.35);
        updateStripes(roadStripesRef.current, 0);
      }

      // 4. Red Emergency Beacon Strobe & Taillight Glow
      const isRedAlert = isDrunk || isLaneDep || alertSeverity === "CRITICAL" || isExteriorBeaconActive;
      const strobe = isRedAlert ? (Math.sin(t * 14) > 0 ? 3.5 : 0.2) : 0;

      redBeaconLightsRef.current.forEach((l) => {
        l.intensity = strobe;
      });

      taillightsRef.current.forEach((tl) => {
        const mat = tl.material as THREE.MeshStandardMaterial;
        if (mat) {
          if (isRedAlert || alertSeverity === "CRITICAL") {
            mat.emissiveIntensity = 4.0 + Math.sin(t * 12) * 2.0;
          } else if (currentSpeed < 40) {
            mat.emissiveIntensity = 2.5; // Brake light
          } else {
            mat.emissiveIntensity = 1.0; // Running light
          }
        }
      });

      // 5. Update 3D Trajectory Ribbon Line
      if (trajectoryLineRef.current && showTrajectory) {
        const lineGeo = trajectoryLineRef.current.geometry;
        const positions = lineGeo.attributes.position.array as Float32Array;
        
        for (let i = 0; i <= 30; i++) {
          const progress = i / 30;
          const futureZ = i * 2.5;
          // Calculate future trajectory curve
          let futureX = carLateralXRef.current;
          if (isDrunk) {
            futureX += Math.sin((t + progress * 1.5) * 1.8) * 2.8 * (1 - progress * 0.3);
          } else {
            futureX += Math.sin((t + progress * 1.5) * 0.3) * 0.35;
          }

          positions[i * 3] = futureX;
          positions[i * 3 + 1] = 0.05;
          positions[i * 3 + 2] = futureZ;
        }
        lineGeo.attributes.position.needsUpdate = true;

        const lineMat = trajectoryLineRef.current.material as THREE.LineBasicMaterial;
        if (lineMat) {
          lineMat.color.setHex(isRedAlert ? 0xef4444 : 0x10b981);
        }
      }

      // 6. Skid Mark Particles on hard swerves
      if (skidParticlesRef.current && isMoving && (Math.abs(carYawRef.current) > 0.18 || isDrunk)) {
        const pGeo = skidParticlesRef.current.geometry;
        const pPos = pGeo.attributes.position.array as Float32Array;
        // Shift particles back
        for (let i = pPos.length - 3; i >= 3; i -= 3) {
          pPos[i] = pPos[i - 3];
          pPos[i + 1] = pPos[i - 2];
          pPos[i + 2] = pPos[i - 1] - (speedKmh * 0.1) * dt;
        }
        // Emit new at rear wheels
        pPos[0] = carLateralXRef.current - 0.8;
        pPos[1] = 0.06;
        pPos[2] = -1.35;
        pGeo.attributes.position.needsUpdate = true;
      }

      // 7. Update Camera View Position
      if (cameraRef.current && carGroupRef.current) {
        const cam = cameraRef.current;
        const car = carGroupRef.current;

        if (cameraView === "CHASE") {
          const targetCamX = car.position.x * 0.65;
          cam.position.x += (targetCamX - cam.position.x) * 0.1;
          cam.position.y = 4.2;
          cam.position.z = -9.2;
          cam.lookAt(car.position.x * 0.8, 1.1, 14);
        } else if (cameraView === "TOP_DOWN") {
          cam.position.x = 0;
          cam.position.y = 22;
          cam.position.z = 8;
          cam.lookAt(0, 0, 12);
        } else if (cameraView === "COCKPIT") {
          cam.position.x = car.position.x;
          cam.position.y = 1.25;
          cam.position.z = 0.1;
          cam.lookAt(car.position.x + carYawRef.current * 4, 1.2, 28);
        }
      }

      // 8. Render
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }

      // 9. Update UI Telemetry State
      const lateralMeters = parseFloat((carLateralXRef.current * 1.1).toFixed(2));
      setTelemetry({
        lanePositionX: carLateralXRef.current / 3.5,
        lateralOffsetMeters: lateralMeters,
        steeringAngleDeg: Math.round(carYawRef.current * (180 / Math.PI)),
        swervingIntensity: swervePct,
        isDrunkDrivingDetected: isDrunk,
        isLaneDeparture: isLaneDep,
        drivingStabilityScore: stabilityScore,
        redWarningLightActive: isRedAlert,
        behaviorReason: reason,
      });
    };

    animFrameIdRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [currentSpeed, alertSeverity, driverMetrics, activeDrivingMode, cameraView, showTrajectory, isExteriorBeaconActive]);

  const handleSelectMode = (mode: DrivingBehaviorMode) => {
    setActiveDrivingMode(mode);
    if (onChangeDrivingMode) {
      onChangeDrivingMode(mode);
    }
  };

  const isCriticalRed = telemetry.redWarningLightActive || telemetry.isDrunkDrivingDetected || telemetry.isLaneDeparture;

  return (
    <div className={`w-full flex flex-col rounded-2xl overflow-hidden shadow-2xl relative border transition-all ${
      isCriticalRed 
        ? "border-red-500 shadow-red-950/50 bg-gradient-to-b from-red-950/40 via-zinc-950 to-black" 
        : "border-amber-500/30 shadow-black/60 bg-zinc-950"
    }`}>
      
      {/* 1. TOP HEADER & PROMINENT RED WARNING LIGHT INDICATOR */}
      <div className={`px-4 py-3 border-b flex items-center justify-between transition-colors ${
        isCriticalRed 
          ? "bg-red-950/90 border-red-500/80 text-white animate-pulse" 
          : "bg-gradient-to-r from-zinc-950 via-black to-zinc-900 border-amber-500/20 text-zinc-100"
      }`}>
        
        {/* Left: 3D Model Title & Status */}
        <div className="flex items-center gap-2.5">
          <div className={`p-1.5 rounded-xl border ${
            isCriticalRed 
              ? "btn-shine-red text-white animate-pulse shadow-md" 
              : "btn-shine-gold text-black shadow-md"
          }`}>
            <Car className={`w-4 h-4 ${isCriticalRed ? "text-white" : "text-black"}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-wide uppercase text-shine-gold font-telemetry">
                3D Road Trajectory & Vehicle Twin
              </span>
              {/* Prominent High-Visibility RED Indicator Light */}
              {isCriticalRed ? (
                <span className="btn-shine-red px-2.5 py-0.5 rounded-lg text-white font-black text-[10px] tracking-wider uppercase flex items-center gap-1.5 shadow-lg animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  RED HAZARD: IMPROPER DRIVING
                </span>
              ) : (
                <span className="btn-shine-gold-outline px-2 py-0.5 rounded-lg text-amber-300 font-black text-[10px] tracking-wider uppercase flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  LANE TRACKING ACTIVE
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-300 font-medium line-clamp-1">
              {telemetry.behaviorReason}
            </p>
          </div>
        </div>

        {/* Right: Camera View Angle Selector */}
        <div className="flex items-center gap-1 bg-zinc-950/80 p-1 rounded-xl border border-amber-500/30 text-xs">
          <button
            onClick={() => setCameraView("CHASE")}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
              cameraView === "CHASE" ? "btn-shine-gold text-black shadow" : "text-amber-200 hover:text-white"
            }`}
            title="Chase View (Behind Car)"
          >
            <span className={cameraView === "CHASE" ? "text-shine-black-emboss" : ""}>Chase</span>
          </button>
          <button
            onClick={() => setCameraView("TOP_DOWN")}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
              cameraView === "TOP_DOWN" ? "btn-shine-gold text-black shadow" : "text-amber-200 hover:text-white"
            }`}
            title="Top-Down Drone Lane View"
          >
            <span className={cameraView === "TOP_DOWN" ? "text-shine-black-emboss" : ""}>Drone</span>
          </button>
          <button
            onClick={() => setCameraView("COCKPIT")}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
              cameraView === "COCKPIT" ? "btn-shine-gold text-black shadow" : "text-amber-200 hover:text-white"
            }`}
            title="Driver Cockpit Perspective"
          >
            <span className={cameraView === "COCKPIT" ? "text-shine-black-emboss" : ""}>Cockpit</span>
          </button>
        </div>

      </div>

      {/* 2. THREE.JS 3D CANVAS VIEWPORT */}
      <div className="relative w-full h-64 sm:h-72 bg-zinc-950 overflow-hidden select-none">
        
        {/* The 3D WebGL Canvas Container */}
        <div ref={mountRef} className="w-full h-full" />

        {/* OVERLAY: HIGH-INTENSITY RED FLASHING BEACON BAR (When drink / swerving driving detected) */}
        {isCriticalRed && (
          <div className="absolute top-2 left-2 right-2 flex items-center justify-between px-3.5 py-2.5 rounded-xl btn-shine-red text-white shadow-2xl animate-pulse z-10">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-200 animate-bounce" />
              <div>
                <div className="text-xs font-black tracking-wider uppercase flex items-center gap-1.5 font-telemetry">
                  <span>🚨 RED WARNING: DRINK & DRIVE / ERRATIC SWERVING</span>
                </div>
                <div className="text-[11px] font-bold text-white/90">
                  Lateral Deviation: {telemetry.lateralOffsetMeters > 0 ? `+${telemetry.lateralOffsetMeters}m RIGHT` : `${telemetry.lateralOffsetMeters}m LEFT`} • Stability: {telemetry.drivingStabilityScore}%
                </div>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-lg bg-black/60 text-amber-300 font-mono font-black text-xs border border-amber-400/50 shadow-inner">
              SWERVE: {telemetry.swervingIntensity}%
            </span>
          </div>
        )}

        {/* OVERLAY: HUD Mini Telemetry at Bottom Left */}
        <div className="absolute bottom-2 left-2 bg-zinc-950/90 backdrop-blur-md border border-amber-500/30 rounded-xl p-2.5 text-xs text-zinc-200 space-y-1 z-10 font-mono shadow-xl">
          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className="text-zinc-400 font-bold">Lateral Offset:</span>
            <span className={`font-black ${Math.abs(telemetry.lateralOffsetMeters) > 1.8 ? "text-red-400" : "text-amber-300"}`}>
              {telemetry.lateralOffsetMeters > 0 ? `+${telemetry.lateralOffsetMeters}m R` : `${telemetry.lateralOffsetMeters}m L`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className="text-zinc-400 font-bold">Steering Yaw:</span>
            <span className="font-black text-zinc-100">
              {telemetry.steeringAngleDeg}°
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 text-[11px]">
            <span className="text-zinc-400 font-bold">Road Stability:</span>
            <span className={`font-black ${telemetry.drivingStabilityScore < 50 ? "text-red-400" : "text-amber-300"}`}>
              {telemetry.drivingStabilityScore}%
            </span>
          </div>
        </div>

        {/* OVERLAY: Road Lane Alignment Bar at Bottom Center */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-zinc-950/90 backdrop-blur-md border border-amber-500/30 rounded-xl px-3 py-1.5 flex flex-col items-center z-10 shadow-xl">
          <div className="text-[10px] text-amber-300 uppercase font-black mb-1 font-mono">
            Lane Alignment
          </div>
          {/* Visual Lane Bar */}
          <div className="w-28 h-3 rounded-full bg-zinc-900 border border-amber-500/40 relative overflow-hidden flex items-center justify-center">
            {/* Safe Center Marker */}
            <div className="absolute w-1 h-full bg-amber-400/60 z-0" />
            {/* Moving Vehicle Dot */}
            <div
              className={`w-3.5 h-3.5 rounded-full shadow-md transition-all duration-75 z-10 ${
                isCriticalRed ? "bg-red-500 shadow-red-500/80 scale-125" : "bg-amber-300 shadow-amber-300/80"
              }`}
              style={{
                transform: `translateX(${Math.max(-44, Math.min(44, telemetry.lateralOffsetMeters * 22))}px)`,
              }}
            />
          </div>
        </div>

      </div>

      {/* 3. DRIVING BEHAVIOR & SCENARIO QUICK TEST CONTROLS */}
      <div className="p-3 bg-zinc-950 border-t border-amber-500/20 flex items-center justify-between flex-wrap gap-2 text-xs">
        
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-amber-300 font-black mr-1 uppercase font-mono">
            Test Behavior:
          </span>

          {/* Normal Cruising */}
          <button
            id="btn-mode-normal"
            onClick={() => handleSelectMode("NORMAL")}
            className={`px-3 py-1.5 rounded-xl font-black transition-all flex items-center gap-1.5 ${
              activeDrivingMode === "NORMAL"
                ? "btn-shine-gold text-black shadow-md"
                : "btn-shine-gold-outline text-amber-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className={activeDrivingMode === "NORMAL" ? "text-shine-black-emboss" : ""}>Normal Road</span>
          </button>

          {/* Drink & Drive / Intoxicated Weaving */}
          <button
            id="btn-mode-drunk"
            onClick={() => handleSelectMode("DRINK_AND_DRIVE")}
            className={`px-3 py-1.5 rounded-xl font-black transition-all flex items-center gap-1.5 ${
              activeDrivingMode === "DRINK_AND_DRIVE"
                ? "btn-shine-red text-white shadow-xl animate-pulse ring-2 ring-red-400"
                : "bg-red-950/60 hover:bg-red-900 text-red-200 border border-red-500/60"
            }`}
          >
            <Wine className="w-3.5 h-3.5 text-white" />
            <span>Drink & Drive (Swerve)</span>
          </button>

          {/* Lane Drift / Inattentive */}
          <button
            id="btn-mode-drift"
            onClick={() => handleSelectMode("LANE_DRIFT")}
            className={`px-3 py-1.5 rounded-xl font-black transition-all flex items-center gap-1.5 ${
              activeDrivingMode === "LANE_DRIFT"
                ? "btn-shine-gold text-black shadow-md"
                : "btn-shine-gold-outline text-amber-200"
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span className={activeDrivingMode === "LANE_DRIFT" ? "text-shine-black-emboss" : ""}>Lane Drift</span>
          </button>

          {/* Aggressive Zig-Zag */}
          <button
            id="btn-mode-zigzag"
            onClick={() => handleSelectMode("AGGRESSIVE_SWERVE")}
            className={`px-3 py-1.5 rounded-xl font-black transition-all flex items-center gap-1.5 ${
              activeDrivingMode === "AGGRESSIVE_SWERVE"
                ? "btn-shine-red text-white shadow-md ring-1 ring-red-400"
                : "bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Zig-Zag</span>
          </button>
        </div>

        {/* Trajectory Guide Toggle */}
        <button
          onClick={() => setShowTrajectory(!showTrajectory)}
          className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
            showTrajectory 
              ? "btn-shine-gold-outline text-amber-200" 
              : "bg-zinc-900 border-zinc-800 text-zinc-400"
          }`}
        >
          {showTrajectory ? "✓ Trajectory Line On" : "Trajectory Line Off"}
        </button>

      </div>

    </div>
  );
};
