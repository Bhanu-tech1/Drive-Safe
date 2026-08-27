import React from "react";
import { DriverMetrics } from "../types";
import { Sliders, EyeOff, RotateCcw, AlertTriangle, Eye, Skull, Compass, Zap, PhoneMissed, Sparkles, Megaphone, Wine } from "lucide-react";

interface SimulationControlsProps {
  isSimulating: boolean;
  onSelectPreset: (presetName: string, metrics: DriverMetrics | null) => void;
  onTriggerAccident: () => void;
  onResetNormal: () => void;
  onTriggerEmergencyAssist?: () => void;
  onTestHornAndVoice?: () => void;
  currentPreset: string | null;
}

export const SimulationControls: React.FC<SimulationControlsProps> = ({
  isSimulating,
  onSelectPreset,
  onTriggerAccident,
  onResetNormal,
  onTriggerEmergencyAssist,
  onTestHornAndVoice,
  currentPreset,
}) => {

  const triggerDrinkAndDrive = () => {
    onSelectPreset("DRINK_AND_DRIVE", {
      faceDetected: true,
      leftEar: 0.18,
      rightEar: 0.17,
      avgEar: 0.175,
      eyesClosed: false,
      eyeClosureDurationMs: 0,
      maxEyeClosureThresholdMs: 1200,
      criticalEyeClosureThresholdMs: 2500,
      headPitch: -12,
      headYaw: 14,
      headRoll: 18, // Significant head wobble / tilt from intoxication
      headDirection: "DOWN_DROWSY",
      mouthAspectRatio: 0.35,
      isYawning: false,
      attentivenessScore: 18,
      alertSeverity: "CRITICAL",
      alertReason: "🚨 RED HAZARD: Drink & Drive / Erratic Swerving Detected! Pull over immediately!",
    });
  };

  const triggerEyesClosedDrowsy = () => {
    onSelectPreset("EYES_CLOSED_DROWSY", {
      faceDetected: true,
      leftEar: 0.1,
      rightEar: 0.09,
      avgEar: 0.095,
      eyesClosed: true,
      eyeClosureDurationMs: 1400, // > 0.9s
      maxEyeClosureThresholdMs: 900,
      criticalEyeClosureThresholdMs: 1800,
      headPitch: -6,
      headYaw: 0,
      headRoll: 0,
      headDirection: "FORWARD",
      mouthAspectRatio: 0.22,
      isYawning: false,
      attentivenessScore: 35,
      alertSeverity: "WARNING",
      alertReason: "Drowsiness Alert: Eyes closed for 1.4s! Wake up!",
    });
  };

  const triggerCriticalSleep = () => {
    onSelectPreset("CRITICAL_SLEEP", {
      faceDetected: true,
      leftEar: 0.06,
      rightEar: 0.05,
      avgEar: 0.055,
      eyesClosed: true,
      eyeClosureDurationMs: 2800, // > 1.8s
      maxEyeClosureThresholdMs: 900,
      criticalEyeClosureThresholdMs: 1800,
      headPitch: -26,
      headYaw: 0,
      headRoll: -5,
      headDirection: "DOWN_DROWSY",
      mouthAspectRatio: 0.2,
      isYawning: false,
      attentivenessScore: 10,
      alertSeverity: "CRITICAL",
      alertReason: "CRITICAL SLEEP WARNING: Eyes closed! WAKE UP!",
    });
  };

  const triggerHeadDownNodding = () => {
    onSelectPreset("HEAD_DOWN", {
      faceDetected: true,
      leftEar: 0.24,
      rightEar: 0.23,
      avgEar: 0.235,
      eyesClosed: false,
      eyeClosureDurationMs: 0,
      maxEyeClosureThresholdMs: 900,
      criticalEyeClosureThresholdMs: 1800,
      headPitch: -28, // Head down
      headYaw: -4,
      headRoll: -8,
      headDirection: "DOWN_DROWSY",
      mouthAspectRatio: 0.25,
      isYawning: false,
      attentivenessScore: 30,
      alertSeverity: "CRITICAL",
      alertReason: "Head nodding down! Driver falling asleep. Wake up!",
    });
  };

  const triggerHeadLeftDistraction = () => {
    onSelectPreset("HEAD_LEFT", {
      faceDetected: true,
      leftEar: 0.28,
      rightEar: 0.27,
      avgEar: 0.275,
      eyesClosed: false,
      eyeClosureDurationMs: 0,
      maxEyeClosureThresholdMs: 1500,
      criticalEyeClosureThresholdMs: 3000,
      headPitch: 0,
      headYaw: -35, // Looking left
      headRoll: 0,
      headDirection: "LEFT_DISTRACTED",
      mouthAspectRatio: 0.22,
      isYawning: false,
      attentivenessScore: 48,
      alertSeverity: "WARNING",
      alertReason: "Distraction Alert: Looking left away from road",
    });
  };

  const triggerHeadRightDistraction = () => {
    onSelectPreset("HEAD_RIGHT", {
      faceDetected: true,
      leftEar: 0.27,
      rightEar: 0.28,
      avgEar: 0.275,
      eyesClosed: false,
      eyeClosureDurationMs: 0,
      maxEyeClosureThresholdMs: 1500,
      criticalEyeClosureThresholdMs: 3000,
      headPitch: -10,
      headYaw: 38, // Looking right / at phone
      headRoll: 0,
      headDirection: "RIGHT_DISTRACTED",
      mouthAspectRatio: 0.24,
      isYawning: false,
      attentivenessScore: 45,
      alertSeverity: "WARNING",
      alertReason: "Distraction Alert: Looking right away from road",
    });
  };

  const triggerYawning = () => {
    onSelectPreset("YAWNING", {
      faceDetected: true,
      leftEar: 0.24,
      rightEar: 0.23,
      avgEar: 0.235,
      eyesClosed: false,
      eyeClosureDurationMs: 0,
      maxEyeClosureThresholdMs: 1500,
      criticalEyeClosureThresholdMs: 3000,
      headPitch: 2,
      headYaw: 0,
      headRoll: 0,
      headDirection: "FORWARD",
      mouthAspectRatio: 0.72, // Large mouth opening
      isYawning: true,
      attentivenessScore: 60,
      alertSeverity: "WARNING",
      alertReason: "Frequent yawning detected. Fatigue advisory.",
    });
  };

  const triggerFaceLost = () => {
    onSelectPreset("FACE_LOST", {
      faceDetected: false,
      leftEar: 0,
      rightEar: 0,
      avgEar: 0,
      eyesClosed: false,
      eyeClosureDurationMs: 0,
      maxEyeClosureThresholdMs: 1500,
      criticalEyeClosureThresholdMs: 3000,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      headDirection: "FORWARD",
      mouthAspectRatio: 0,
      isYawning: false,
      attentivenessScore: 20,
      alertSeverity: "WARNING",
      alertReason: "Driver face not visible! Please adjust camera.",
    });
  };

  return (
    <div className="bg-zinc-950/90 border border-amber-500/30 rounded-2xl p-3.5 sm:p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg btn-shine-gold text-black shadow-md">
            <Sliders className="w-4 h-4 text-black" />
          </div>
          <div>
            <h3 className="font-telemetry font-black text-xs sm:text-sm text-shine-gold tracking-wider uppercase">
              Interactive Scenario Simulator
            </h3>
            <p className="text-[11px] text-zinc-300">
              Instantly test driver impairment, drink & drive, fatigue, distraction, and emergency alert rules
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onTestHornAndVoice && (
            <button
              id="btn-sim-test-horn-voice"
              onClick={onTestHornAndVoice}
              className="btn-shine-gold px-3.5 py-1.5 rounded-xl text-black text-xs font-black flex items-center gap-1.5 transition-all shadow-md active:scale-95"
              title="Test 5-Second Car Horn Audio & Voice Alert"
            >
              <Megaphone className="w-3.5 h-3.5 text-black" />
              <span className="text-shine-black-emboss">Test 5s Horn & Voice</span>
            </button>
          )}

          {onTriggerEmergencyAssist && (
            <button
              id="btn-quick-emergency-assist"
              onClick={onTriggerEmergencyAssist}
              className="btn-shine-gold px-3.5 py-1.5 rounded-xl text-black text-xs font-black flex items-center gap-1.5 transition-all shadow-md active:scale-95"
            >
              <Zap className="w-3.5 h-3.5 fill-current text-black" />
              <span className="text-shine-black-emboss">Simulate Maneuver (Emergency Assist)</span>
            </button>
          )}

          {isSimulating && (
            <button
              id="btn-reset-simulation-normal"
              onClick={onResetNormal}
              className="btn-shine-gold-outline px-3 py-1.5 rounded-xl text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Reset to Live Camera</span>
            </button>
          )}
        </div>
      </div>

      {/* Preset Action Buttons Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2">
        
        {/* 0. Drink & Drive (Erratic Weaving / Swerve) */}
        <button
          id="btn-sim-drink-drive"
          onClick={triggerDrinkAndDrive}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "DRINK_AND_DRIVE"
              ? "btn-shine-gold text-black shadow-xl ring-2 ring-amber-400 font-black"
              : "btn-shine-gold-outline text-amber-200 shadow-md"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <Wine className={`w-3.5 h-3.5 ${currentPreset === "DRINK_AND_DRIVE" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono font-black px-1 py-0.5 rounded shadow-sm ${currentPreset === "DRINK_AND_DRIVE" ? "bg-black text-amber-300" : "bg-amber-500/30 text-amber-300"}`}>RED HAZARD</span>
          </div>
          <span className={`text-[11px] font-black leading-tight ${currentPreset === "DRINK_AND_DRIVE" ? "text-shine-black-emboss" : ""}`}>Drink & Drive (DUI)</span>
        </button>

        {/* 1. Drowsy (2.1s Eyes Closed) */}
        <button
          id="btn-sim-drowsy"
          onClick={triggerEyesClosedDrowsy}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "EYES_CLOSED_DROWSY"
              ? "btn-shine-gold text-black font-black shadow-md ring-2 ring-amber-400"
              : "btn-shine-gold-outline text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <EyeOff className={`w-3.5 h-3.5 ${currentPreset === "EYES_CLOSED_DROWSY" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono font-bold ${currentPreset === "EYES_CLOSED_DROWSY" ? "text-black" : "text-amber-300"}`}>2.1s</span>
          </div>
          <span className={`text-[11px] font-bold leading-tight ${currentPreset === "EYES_CLOSED_DROWSY" ? "text-shine-black-emboss" : ""}`}>Drowsy Eyes (1.5s+)</span>
        </button>

        {/* 2. Critical Sleep (3.8s) */}
        <button
          id="btn-sim-sleep"
          onClick={triggerCriticalSleep}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "CRITICAL_SLEEP"
              ? "btn-shine-gold text-black font-black shadow-xl ring-2 ring-amber-400"
              : "btn-shine-gold-outline text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <Skull className={`w-3.5 h-3.5 ${currentPreset === "CRITICAL_SLEEP" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono font-black ${currentPreset === "CRITICAL_SLEEP" ? "text-black" : "text-amber-300"}`}>3.8s</span>
          </div>
          <span className={`text-[11px] font-bold leading-tight ${currentPreset === "CRITICAL_SLEEP" ? "text-shine-black-emboss" : ""}`}>Critical Sleep</span>
        </button>

        {/* 3. Head Nodding Down */}
        <button
          id="btn-sim-head-down"
          onClick={triggerHeadDownNodding}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "HEAD_DOWN"
              ? "btn-shine-gold text-black font-black shadow-xl ring-2 ring-amber-400"
              : "btn-shine-gold-outline text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <Compass className={`w-3.5 h-3.5 -rotate-90 ${currentPreset === "HEAD_DOWN" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono font-bold ${currentPreset === "HEAD_DOWN" ? "text-black" : "text-amber-300"}`}>-28°</span>
          </div>
          <span className={`text-[11px] font-bold leading-tight ${currentPreset === "HEAD_DOWN" ? "text-shine-black-emboss" : ""}`}>Head Nodding Down</span>
        </button>

        {/* 4. Head Turned Left */}
        <button
          id="btn-sim-head-left"
          onClick={triggerHeadLeftDistraction}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "HEAD_LEFT"
              ? "btn-shine-gold text-black font-black shadow-md ring-2 ring-amber-400"
              : "btn-shine-gold-outline text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <Compass className={`w-3.5 h-3.5 -rotate-180 ${currentPreset === "HEAD_LEFT" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono font-bold ${currentPreset === "HEAD_LEFT" ? "text-black" : "text-amber-300"}`}>Left</span>
          </div>
          <span className={`text-[11px] font-bold leading-tight ${currentPreset === "HEAD_LEFT" ? "text-shine-black-emboss" : ""}`}>Distracted Left</span>
        </button>

        {/* 5. Head Turned Right */}
        <button
          id="btn-sim-head-right"
          onClick={triggerHeadRightDistraction}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "HEAD_RIGHT"
              ? "btn-shine-gold text-black font-black shadow-md ring-2 ring-amber-400"
              : "btn-shine-gold-outline text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <Compass className={`w-3.5 h-3.5 ${currentPreset === "HEAD_RIGHT" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono font-bold ${currentPreset === "HEAD_RIGHT" ? "text-black" : "text-amber-300"}`}>Right</span>
          </div>
          <span className={`text-[11px] font-bold leading-tight ${currentPreset === "HEAD_RIGHT" ? "text-shine-black-emboss" : ""}`}>Phone / Right Turn</span>
        </button>

        {/* 6. Yawning */}
        <button
          id="btn-sim-yawn"
          onClick={triggerYawning}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "YAWNING"
              ? "btn-shine-gold text-black font-black shadow-md ring-2 ring-amber-400"
              : "btn-shine-gold-outline text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <Sparkles className={`w-3.5 h-3.5 ${currentPreset === "YAWNING" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono font-bold ${currentPreset === "YAWNING" ? "text-black" : "text-amber-300"}`}>MAR 0.72</span>
          </div>
          <span className={`text-[11px] font-bold leading-tight ${currentPreset === "YAWNING" ? "text-shine-black-emboss" : ""}`}>Yawning Fatigue</span>
        </button>

        {/* 7. Face Obstructed */}
        <button
          id="btn-sim-face-lost"
          onClick={triggerFaceLost}
          className={`p-2 rounded-xl text-left flex flex-col justify-between transition-all ${
            currentPreset === "FACE_LOST"
              ? "btn-shine-gold text-black font-black shadow-md ring-2 ring-amber-400"
              : "btn-shine-gold-outline text-amber-200"
          }`}
        >
          <div className="flex items-center justify-between w-full mb-1">
            <PhoneMissed className={`w-3.5 h-3.5 ${currentPreset === "FACE_LOST" ? "text-black" : "text-amber-400"}`} />
            <span className={`text-[9px] font-mono ${currentPreset === "FACE_LOST" ? "text-black font-bold" : "text-amber-300"}`}>Lost</span>
          </div>
          <span className={`text-[11px] font-bold leading-tight ${currentPreset === "FACE_LOST" ? "text-shine-black-emboss" : ""}`}>Face Blocked</span>
        </button>

        {/* 8. Crash / SOS */}
        <button
          id="btn-sim-accident-sos"
          onClick={onTriggerAccident}
          className="p-2 rounded-xl btn-shine-gold text-black text-left flex flex-col justify-between transition-all active:scale-95 shadow-xl font-black"
        >
          <div className="flex items-center justify-between w-full mb-1">
            <AlertTriangle className="w-3.5 h-3.5 text-black animate-bounce" />
            <span className="text-[9px] font-mono font-black text-amber-900 bg-amber-300/80 px-1 py-0.5 rounded uppercase">G-Spike</span>
          </div>
          <span className="text-[11px] font-black leading-tight text-shine-black-emboss">Crash Impact (SOS)</span>
        </button>

      </div>
    </div>
  );
};
