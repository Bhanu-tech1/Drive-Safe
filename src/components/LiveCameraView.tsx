import React, { useEffect, useRef, useState, useCallback } from "react";
import { DriverMetrics, AlertSeverity } from "../types";
import { DriverVigilanceDetector, LandmarkPoint } from "../utils/faceTracker";
import { 
  Camera, 
  RefreshCw, 
  Eye, 
  EyeOff, 
  Sparkles, 
  VideoOff, 
  Maximize2, 
  Minimize2, 
  Gauge, 
  Radio, 
  AlertTriangle, 
  ShieldAlert, 
  ShieldCheck, 
  Zap, 
  LayoutDashboard,
  Volume2,
  VolumeX,
  Megaphone
} from "lucide-react";

interface LiveCameraViewProps {
  onMetricsUpdate: (metrics: DriverMetrics) => void;
  isSimulating: boolean;
  simulationMetrics: DriverMetrics | null;
  debugLandmarks: boolean;
  isDriverOnlyMode?: boolean;
  currentSpeed?: number;
  speedLimit?: number;
  isOverSpeed?: boolean;
  severity?: AlertSeverity;
  alertReason?: string;
  isExteriorBeaconActive?: boolean;
  onToggleViewMode?: () => void;
  onTriggerSos?: () => void;
  onSelectPreset?: (presetName: string, metrics: DriverMetrics | null) => void;
  onResetNormal?: () => void;
  onTestHornAndVoice?: () => void;
  currentPreset?: string | null;
}

export const LiveCameraView: React.FC<LiveCameraViewProps> = ({
  onMetricsUpdate,
  isSimulating,
  simulationMetrics,
  debugLandmarks,
  isDriverOnlyMode = false,
  currentSpeed = 0,
  speedLimit = 80,
  isOverSpeed = false,
  severity = "NORMAL",
  alertReason = "All safety systems normal",
  isExteriorBeaconActive = false,
  onToggleViewMode,
  onTriggerSos,
  onSelectPreset,
  onResetNormal,
  onTestHornAndVoice,
  currentPreset,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const detectorRef = useRef<DriverVigilanceDetector>(new DriverVigilanceDetector());
  const animationFrameRef = useRef<number | null>(null);
  const faceMeshInstanceRef = useRef<any>(null);
  const isFaceMeshReadyRef = useRef<boolean>(false);
  const isProcessingFrameRef = useRef<boolean>(false);

  // Initialize MediaPipe FaceMesh with pinned CDN assets & robust promise initialization
  const initFaceMesh = useCallback(async () => {
    try {
      if (typeof window !== "undefined" && (window as any).FaceMesh) {
        const FaceMeshClass = (window as any).FaceMesh;
        const faceMesh = new FaceMeshClass({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${file}`,
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMesh.onResults((results: any) => {
          if (isSimulating && simulationMetrics) {
            onMetricsUpdate(simulationMetrics);
            return;
          }

          const canvas = canvasRef.current;
          const video = videoRef.current;
          if (!canvas || !video) return;

          const ctx = canvas.getContext("2d");
          if (!ctx) return;

          const width = canvas.width;
          const height = canvas.height;

          // Clear canvas
          ctx.clearRect(0, 0, width, height);

          if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
            const landmarks = results.multiFaceLandmarks[0] as LandmarkPoint[];
            const metrics = detectorRef.current.evaluateLandmarks(landmarks, width, height);
            onMetricsUpdate(metrics);

            // Draw HUD overlays
            drawHudOverlays(ctx, landmarks, metrics, width, height, debugLandmarks);
          } else {
            const metrics = detectorRef.current.evaluateLandmarks(null, width, height);
            onMetricsUpdate(metrics);
            drawNoFaceOverlay(ctx, width, height);
          }
        });

        if (typeof faceMesh.initialize === "function") {
          await faceMesh.initialize().catch((err: any) => {
            console.warn("FaceMesh initialize promise caught:", err);
          });
        }

        faceMeshInstanceRef.current = faceMesh;
        isFaceMeshReadyRef.current = true;
      }
    } catch (e) {
      console.warn("FaceMesh CDN init error, using fallback tracker:", e);
      isFaceMeshReadyRef.current = false;
    }
  }, [isSimulating, simulationMetrics, onMetricsUpdate, debugLandmarks]);

  // Start webcam
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
      }
    } catch (err: any) {
      console.warn("Camera stream failed:", err);
      setCameraError(err.name === "NotAllowedError" ? "Camera permission denied. Click below to allow or use simulation mode." : "Unable to access camera. Using simulation engine.");
      setCameraActive(false);
    }
  };

  useEffect(() => {
    initFaceMesh();
    startCamera();

    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [facingMode]);

  // Frame processing loop
  useEffect(() => {
    let isMounted = true;

    const processFrame = async () => {
      if (!isMounted) return;

      if (isSimulating && simulationMetrics) {
        onMetricsUpdate(simulationMetrics);
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            drawSimulationHud(ctx, simulationMetrics, canvas.width, canvas.height);
          }
        }
      } else if (
        cameraActive &&
        videoRef.current &&
        faceMeshInstanceRef.current &&
        isFaceMeshReadyRef.current &&
        !isProcessingFrameRef.current
      ) {
        const video = videoRef.current;
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          isProcessingFrameRef.current = true;
          try {
            await faceMeshInstanceRef.current.send({ image: video });
          } catch (e) {
            // Ignore frame send errors or transient unhandled rejections
          } finally {
            isProcessingFrameRef.current = false;
          }
        }
      }

      if (isMounted) {
        animationFrameRef.current = requestAnimationFrame(processFrame);
      }
    };

    animationFrameRef.current = requestAnimationFrame(processFrame);

    return () => {
      isMounted = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [cameraActive, isSimulating, simulationMetrics, onMetricsUpdate]);

  // Flip camera
  const toggleCameraFacing = () => {
    setFacingMode((prev) => (prev === "user" ? "environment" : "user"));
  };

  const containerClasses = isExpanded
    ? "fixed inset-2 sm:inset-4 z-50 shadow-2xl flex flex-col rounded-3xl overflow-hidden border-2 border-red-500 bg-black"
    : isDriverOnlyMode
    ? "w-full h-[78vh] min-h-[500px] max-h-[750px] relative rounded-3xl overflow-hidden border-2 border-amber-400/40 bg-black shadow-2xl flex flex-col"
    : "w-full aspect-[4/3] sm:aspect-video relative rounded-2xl overflow-hidden border border-amber-500/30 bg-zinc-950 flex flex-col shadow-xl";

  return (
    <div className={containerClasses}>
      
      {/* 1. Top HUD Overlay Bar */}
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between p-3 sm:p-4 bg-gradient-to-b from-black/95 via-black/60 to-transparent">
        
        {/* Left: Driver Camera Status & Attentiveness Badge */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 bg-gradient-to-r from-zinc-950 via-black to-zinc-900 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-500/30 shadow-md">
            <span className="flex h-2.5 w-2.5 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${cameraActive ? "bg-emerald-400" : isSimulating ? "bg-amber-400" : "bg-red-400"}`}></span>
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${cameraActive ? "bg-emerald-400" : isSimulating ? "bg-amber-400" : "bg-red-400"}`}></span>
            </span>
            <span className="text-xs font-telemetry font-black tracking-wider text-shine-gold">
              {isSimulating ? "AI SIMULATION VISION" : cameraActive ? "DRIVER EYE CAMERA" : "CAMERA STANDBY"}
            </span>
          </div>

          {/* Severity status badge */}
          {severity !== "NORMAL" && (
            <div className={`hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black shadow-lg ${
              severity === "CRITICAL" || severity === "ACCIDENT"
                ? "btn-shine-red text-white animate-pulse"
                : "btn-shine-gold text-black"
            }`}>
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className={severity === "WARNING" ? "text-shine-black-emboss" : ""}>
                {severity === "CRITICAL" ? "DROWSINESS ALARM" : "VIGILANCE WARNING"}
              </span>
            </div>
          )}
        </div>

        {/* Right: Driver HUD Telemetry Pills & Quick Controls */}
        <div className="flex items-center gap-2">
          
          {/* Driver Mode Speedometer Pill */}
          <div className={`flex items-center gap-2 px-3 py-1 rounded-xl border backdrop-blur-md font-mono ${
            isOverSpeed 
              ? "btn-shine-red text-white animate-pulse font-black" 
              : "bg-zinc-950/90 border-zinc-700/80 text-zinc-100 shadow-inner"
          }`}>
            <Gauge className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono-num font-black text-sm">{Math.round(currentSpeed)}</span>
            <span className="text-[10px] text-amber-300 uppercase font-bold">km/h</span>
            <span className="text-[9px] px-1 py-0.2 rounded bg-zinc-800 text-zinc-300 font-bold">
              MAX {speedLimit}
            </span>
          </div>

          {/* Exterior Side Red Light Beacon status */}
          <div className={`hidden xs:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-mono backdrop-blur-md ${
            isExteriorBeaconActive 
              ? "btn-shine-red text-white" 
              : "bg-zinc-950/80 border-zinc-800 text-zinc-400"
          }`}>
            <Radio className={`w-3.5 h-3.5 ${isExteriorBeaconActive ? "text-white animate-ping" : "text-zinc-500"}`} />
            <span className="text-[10px] font-bold">
              {isExteriorBeaconActive ? "SIDE LIGHT ON" : "SIDE LIGHT OFF"}
            </span>
          </div>

          {/* Flip Camera Button */}
          <button
            id="btn-switch-cam"
            onClick={toggleCameraFacing}
            className="p-2 rounded-xl btn-shine-gold-outline text-amber-300 hover:text-white transition-all"
            title="Flip Camera (Front/Rear)"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Expand / Minimize Fullscreen */}
          <button
            id="btn-expand-cam"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 rounded-xl btn-shine-gold-outline text-amber-300 hover:text-white transition-all"
            title={isExpanded ? "Collapse View" : "Fullscreen View"}
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Toggle View Mode (Switch back to Cockpit Dashboard) */}
          {onToggleViewMode && (
            <button
              id="btn-toggle-to-dashboard"
              onClick={onToggleViewMode}
              className="px-3 py-1.5 rounded-xl btn-shine-gold text-black text-xs font-extrabold flex items-center gap-1.5 backdrop-blur-md transition-all active:scale-95 shadow-md"
              title="Switch to Full Cockpit Dashboard"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-black" />
              <span className="text-shine-black-emboss hidden sm:inline">Dashboard</span>
            </button>
          )}

        </div>
      </div>

      {/* 2. Critical Alert Banner floating over camera when driver is drowsy or speeding */}
      {severity !== "NORMAL" && (
        <div className="absolute top-16 inset-x-4 z-30 flex justify-center pointer-events-none animate-bounce">
          <div className={`px-4 py-2.5 rounded-2xl border-2 shadow-2xl backdrop-blur-lg flex items-center gap-3 ${
            severity === "CRITICAL" || severity === "ACCIDENT"
              ? "btn-shine-red text-white shadow-red-950"
              : "btn-shine-gold text-black shadow-amber-950"
          }`}>
            <div className={`p-1.5 rounded-xl ${severity === "CRITICAL" ? "bg-red-950 text-white" : "bg-black text-amber-300"}`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider font-telemetry">
                {severity === "CRITICAL" ? "⚠️ CRITICAL DRIVER WARNING!" : "⚠️ VIGILANCE ALERT"}
              </div>
              <div className={`text-xs font-bold ${severity === "CRITICAL" ? "text-white" : "text-shine-black-emboss"}`}>{alertReason}</div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Main Video & Canvas View */}
      <div className="relative flex-1 w-full h-full bg-black flex items-center justify-center overflow-hidden">
        
        {/* Real Video Element */}
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`w-full h-full object-cover transform ${facingMode === "user" ? "-scale-x-100" : ""} ${cameraActive ? "opacity-100" : "opacity-0"}`}
        />

        {/* AI HUD Canvas Overlay */}
        <canvas
          ref={canvasRef}
          width={640}
          height={480}
          className={`absolute inset-0 w-full h-full object-cover z-10 pointer-events-none ${facingMode === "user" ? "-scale-x-100" : ""}`}
        />

        {/* Scanning grid line animation */}
        <div className="absolute inset-0 z-10 pointer-events-none opacity-15 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.4)_50%)] bg-[length:100%_4px]" />

        {/* Camera Permission / Error Fallback */}
        {!cameraActive && !isSimulating && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-zinc-950/95">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-zinc-800 to-black border border-amber-500/30 flex items-center justify-center text-amber-300 mb-3 shadow-xl">
              <Camera className="w-7 h-7" />
            </div>
            <h3 className="text-base font-black text-shine-gold mb-1 font-telemetry">Driver Safety Camera</h3>
            <p className="text-xs text-zinc-300 max-w-sm mb-4 font-medium">
              {cameraError || "Enable your camera to track eye closure, microsleeps, head nodding, and distraction in real time."}
            </p>
            <div className="flex items-center gap-3">
              <button
                id="btn-retry-camera"
                onClick={startCamera}
                className="btn-shine-gold px-4 py-2 rounded-xl text-black text-xs font-black tracking-wide flex items-center gap-2 shadow-lg transition-all active:scale-95"
              >
                <Camera className="w-4 h-4 text-black" />
                <span className="text-shine-black-emboss">Allow Camera</span>
              </button>
              {onSelectPreset && (
                <button
                  id="btn-simulate-camera-fallback"
                  onClick={() => onSelectPreset("DROWSY_SLEEP", null)}
                  className="btn-shine-gold-outline px-4 py-2 rounded-xl text-amber-200 text-xs font-black"
                >
                  Use Simulation Feed
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Bottom Floating Quick Controls (Simulation & SOS in Driver Mode) */}
      {isDriverOnlyMode && (
        <div className="absolute bottom-4 inset-x-4 z-30 flex items-center justify-between flex-wrap gap-2 pointer-events-auto">
          
          {/* Quick Simulation Presets */}
          <div className="flex items-center gap-1.5 bg-zinc-950/90 backdrop-blur-md p-1.5 rounded-2xl border border-amber-500/30 shadow-xl">
            <span className="text-[10px] font-mono text-amber-300 px-2 font-black uppercase hidden sm:inline">
              Simulate:
            </span>
            <button
              onClick={() => onSelectPreset && onSelectPreset("NORMAL_DRIVING", null)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
                currentPreset === "NORMAL_DRIVING"
                  ? "btn-shine-gold text-black shadow-md"
                  : "btn-shine-gold-outline text-amber-200"
              }`}
            >
              <span className={currentPreset === "NORMAL_DRIVING" ? "text-shine-black-emboss" : ""}>Normal</span>
            </button>
            <button
              onClick={() => onSelectPreset && onSelectPreset("DROWSY_SLEEP", null)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
                currentPreset === "DROWSY_SLEEP"
                  ? "btn-shine-gold text-black shadow-md"
                  : "btn-shine-gold-outline text-amber-200"
              }`}
            >
              <span className={currentPreset === "DROWSY_SLEEP" ? "text-shine-black-emboss" : ""}>Drowsy (Sleep)</span>
            </button>
            <button
              onClick={() => onSelectPreset && onSelectPreset("YAWNING", null)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
                currentPreset === "YAWNING"
                  ? "btn-shine-gold text-black shadow-md"
                  : "btn-shine-gold-outline text-amber-200"
              }`}
            >
              <span className={currentPreset === "YAWNING" ? "text-shine-black-emboss" : ""}>Yawn</span>
            </button>
            {isSimulating && (
              <button
                onClick={onResetNormal}
                className="btn-shine-gold-outline px-3 py-1.5 rounded-xl text-[11px] font-extrabold text-amber-200"
              >
                Reset
              </button>
            )}

            {onTestHornAndVoice && (
              <button
                id="btn-cam-test-horn"
                onClick={onTestHornAndVoice}
                className="btn-shine-gold px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                title="Test Car Horn Sound & Voice Alert"
              >
                <Megaphone className="w-3 h-3 text-black" />
                <span className="text-shine-black-emboss">Test Horn & Voice</span>
              </button>
            )}
          </div>

          {/* Quick SOS Trigger Button */}
          {onTriggerSos && (
            <button
              id="btn-driver-camera-sos"
              onClick={onTriggerSos}
              className="btn-shine-gold px-4 py-2.5 rounded-2xl text-black font-black text-xs tracking-wider flex items-center gap-2 transition-transform active:scale-95 shadow-xl"
            >
              <AlertTriangle className="w-4 h-4 text-black" />
              <span className="text-shine-black-emboss">EMERGENCY SOS</span>
            </button>
          )}

        </div>
      )}

    </div>
  );
};

// Helper to draw HUD overlays
function drawHudOverlays(
  ctx: CanvasRenderingContext2D,
  landmarks: LandmarkPoint[],
  metrics: DriverMetrics,
  w: number,
  h: number,
  debug = false
) {
  // Left eye landmarks
  const leftEyeIndices = [33, 160, 158, 133, 153, 144];
  const rightEyeIndices = [362, 385, 387, 263, 373, 380];

  // Draw eye bounding boxes
  drawFeatureBox(ctx, landmarks, leftEyeIndices, w, h, metrics.eyesClosed ? "#ef4444" : "#10b981", `L-EAR: ${metrics.leftEar}`);
  drawFeatureBox(ctx, landmarks, rightEyeIndices, w, h, metrics.eyesClosed ? "#ef4444" : "#10b981", `R-EAR: ${metrics.rightEar}`);

  // Draw Nose Orientation Ray (3D Direction pointer)
  const nose = landmarks[1];
  if (nose) {
    const nx = nose.x * w;
    const ny = nose.y * h;
    const targetX = nx + (metrics.headYaw * 1.5);
    const targetY = ny - (metrics.headPitch * 1.5);

    ctx.beginPath();
    ctx.moveTo(nx, ny);
    ctx.lineTo(targetX, targetY);
    ctx.strokeStyle = metrics.headDirection === "FORWARD" ? "#06b6d4" : "#f59e0b";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(targetX, targetY, 4, 0, 2 * Math.PI);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();
  }

  // Draw face bounding brackets
  const forehead = landmarks[10];
  const chin = landmarks[152];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];

  if (forehead && chin && leftCheek && rightCheek) {
    const minX = Math.min(leftCheek.x, rightCheek.x) * w - 15;
    const maxX = Math.max(leftCheek.x, rightCheek.x) * w + 15;
    const minY = forehead.y * h - 20;
    const maxY = chin.y * h + 20;

    ctx.strokeStyle = metrics.alertSeverity === "CRITICAL" ? "#ef4444" : metrics.alertSeverity === "WARNING" ? "#f59e0b" : "#3b82f6";
    ctx.lineWidth = 2;
    drawCornerBrackets(ctx, minX, minY, maxX - minX, maxY - minY, 18);
  }

  // Debug landmarks wireframe
  if (debug) {
    ctx.fillStyle = "rgba(59, 130, 246, 0.6)";
    for (let i = 0; i < landmarks.length; i += 8) {
      const pt = landmarks[i];
      ctx.fillRect(pt.x * w - 1, pt.y * h - 1, 2, 2);
    }
  }
}

function drawFeatureBox(
  ctx: CanvasRenderingContext2D,
  landmarks: LandmarkPoint[],
  indices: number[],
  w: number,
  h: number,
  color: string,
  label: string
) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  indices.forEach((idx) => {
    const pt = landmarks[idx];
    if (pt) {
      const x = pt.x * w;
      const y = pt.y * h;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  });

  const pad = 6;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2);

  // Label
  ctx.font = "10px monospace";
  ctx.fillStyle = color;
  ctx.fillText(label, minX - pad, minY - pad - 3);
}

function drawCornerBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, len: number) {
  // Top-left
  ctx.beginPath();
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  ctx.stroke();

  // Top-right
  ctx.beginPath();
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  ctx.stroke();

  // Bottom-left
  ctx.beginPath();
  ctx.moveTo(x, y + h - len);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + len, y + h);
  ctx.stroke();

  // Bottom-right
  ctx.beginPath();
  ctx.moveTo(x + w - len, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - len);
  ctx.stroke();
}

function drawNoFaceOverlay(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "rgba(239, 68, 68, 0.15)";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 2;
  ctx.strokeRect(w * 0.25, h * 0.2, w * 0.5, h * 0.6);

  ctx.font = "bold 13px sans-serif";
  ctx.fillStyle = "#ef4444";
  ctx.textAlign = "center";
  ctx.fillText("⚠️ DRIVER FACE NOT DETECTED", w / 2, h / 2);
  ctx.font = "11px monospace";
  ctx.fillText("Ensure face is visible to camera", w / 2, h / 2 + 20);
}

function drawSimulationHud(ctx: CanvasRenderingContext2D, metrics: DriverMetrics, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);

  // Background visualizer for simulation
  const centerX = w / 2;
  const centerY = h / 2;

  // Face Oval
  ctx.strokeStyle = metrics.alertSeverity === "CRITICAL" ? "#ef4444" : metrics.alertSeverity === "WARNING" ? "#f59e0b" : "#10b981";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 80, 110, 0, 0, 2 * Math.PI);
  ctx.stroke();

  // Eyes
  const eyeColor = metrics.eyesClosed ? "#ef4444" : "#10b981";
  ctx.strokeStyle = eyeColor;
  ctx.fillStyle = metrics.eyesClosed ? "rgba(239,68,68,0.3)" : "rgba(16,185,129,0.3)";
  
  if (metrics.eyesClosed) {
    // Closed eye line
    ctx.beginPath();
    ctx.moveTo(centerX - 45, centerY - 25);
    ctx.lineTo(centerX - 15, centerY - 25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerX + 15, centerY - 25);
    ctx.lineTo(centerX + 45, centerY - 25);
    ctx.stroke();
  } else {
    // Open eyes
    ctx.beginPath();
    ctx.arc(centerX - 30, centerY - 25, 12, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX + 30, centerY - 25, 12, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fill();
  }

  // Head pose vector
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  ctx.lineTo(centerX + metrics.headYaw * 1.8, centerY - metrics.headPitch * 1.8);
  ctx.strokeStyle = "#06b6d4";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Status HUD tag
  ctx.fillStyle = "rgba(0,0,0,0.75)";
  ctx.fillRect(centerX - 100, centerY + 130, 200, 30);
  ctx.strokeStyle = ctx.strokeStyle;
  ctx.strokeRect(centerX - 100, centerY + 130, 200, 30);

  ctx.font = "bold 12px monospace";
  ctx.fillStyle = eyeColor;
  ctx.textAlign = "center";
  ctx.fillText(
    metrics.eyesClosed ? `EYES CLOSED: ${(metrics.eyeClosureDurationMs / 1000).toFixed(1)}s` : `EYES OPEN (EAR ${metrics.avgEar})`,
    centerX,
    centerY + 150
  );
}
