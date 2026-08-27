import React, { useState } from "react";
import { AutomaticBrakeStatus, AebState } from "../types";
import { 
  Disc, 
  AlertTriangle, 
  ShieldAlert, 
  Zap, 
  Radar, 
  Gauge, 
  Sliders, 
  CheckCircle2, 
  Activity,
  Play,
  RotateCcw,
  Sparkles,
  Octagon,
  Flame
} from "lucide-react";

interface AutomaticBrakeSystemProps {
  aebStatus: AutomaticBrakeStatus;
  currentSpeed: number;
  onApplyManualBrake: (forcePercent: number) => void;
  onReleaseBrake: () => void;
  onTriggerObstacleSimulation: () => void;
  onTriggerSleepBrakeSimulation: () => void;
  onResetCruisingSpeed: () => void;
  onToggleAebEnabled: () => void;
  onToggleSleepBrake: () => void;
  autoBrakeEnabled: boolean;
  autoBrakeOnSleep: boolean;
}

export const AutomaticBrakeSystem: React.FC<AutomaticBrakeSystemProps> = ({
  aebStatus,
  currentSpeed,
  onApplyManualBrake,
  onReleaseBrake,
  onTriggerObstacleSimulation,
  onTriggerSleepBrakeSimulation,
  onResetCruisingSpeed,
  onToggleAebEnabled,
  onToggleSleepBrake,
  autoBrakeEnabled,
  autoBrakeOnSleep,
}) => {
  const [isPedalPressed, setIsPedalPressed] = useState<boolean>(false);

  // Calculate theoretical dry asphalt stopping distance: d = v^2 / (2 * mu * g) + reaction distance
  const speedMs = (currentSpeed * 1000) / 3600;
  const brakingDistanceOnly = (speedMs * speedMs) / (2 * 0.8 * 9.81);
  const reactionDistance = speedMs * 0.8; // 0.8s system reaction
  const totalStoppingDistance = Math.round(brakingDistanceOnly + reactionDistance);

  // Brake Force Color & State
  const isBraking = aebStatus.brakeForcePercent > 0 || currentSpeed === 0 && aebStatus.state === "EMERGENCY_STOP";
  const aebStateColor = {
    STANDBY: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    COLLISION_WARNING: "text-amber-400 bg-amber-500/10 border-amber-500/40 animate-pulse",
    BRAKE_PREFILL: "text-orange-400 bg-orange-500/20 border-orange-500/50 animate-pulse",
    AUTO_BRAKING: "text-red-400 bg-red-500/20 border-red-500 shadow-lg shadow-red-950/60 animate-pulse",
    EMERGENCY_STOP: "text-red-400 bg-red-950/60 border-red-500",
  }[aebStatus.state];

  const handlePedalMouseDown = () => {
    setIsPedalPressed(true);
    onApplyManualBrake(100);
  };

  const handlePedalMouseUp = () => {
    setIsPedalPressed(false);
    onReleaseBrake();
  };

  return (
    <div className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 ${
      aebStatus.state === "AUTO_BRAKING" || aebStatus.state === "COLLISION_WARNING"
        ? "bg-red-950/40 border-red-500 shadow-2xl shadow-red-950/50"
        : "bg-zinc-900/80 border-zinc-800/80"
    }`}>
      
      {/* Header with Title & Live AEB Badge */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className={`p-2.5 rounded-xl border transition-colors ${
            isBraking ? "bg-red-500/20 border-red-500 text-red-400 animate-pulse" : "bg-zinc-800 border-zinc-700 text-amber-400"
          }`}>
            <Disc className={`w-5 h-5 ${isBraking ? "animate-spin" : ""}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-telemetry tracking-wider text-zinc-400 block font-bold">
                AEB • AUTONOMOUS EMERGENCY BRAKING
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border ${aebStateColor}`}>
                {aebStatus.state.replace("_", " ")}
              </span>
            </div>
            <span className="text-sm font-black text-zinc-100 tracking-tight">
              AUTOMATIC BRAKE SYSTEM
            </span>
          </div>
        </div>

        {/* Feature Toggles */}
        <div className="flex items-center gap-2">
          <button
            id="btn-toggle-aeb-system"
            onClick={onToggleAebEnabled}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
              autoBrakeEnabled
                ? "btn-shine-gold text-black shadow-md"
                : "btn-shine-gold-outline text-amber-200"
            }`}
            title="Toggle Automatic Emergency Braking (AEB)"
          >
            <span className={autoBrakeEnabled ? "text-shine-black-emboss" : ""}>AEB: {autoBrakeEnabled ? "ACTIVE" : "DISABLED"}</span>
          </button>

          <button
            id="btn-toggle-sleep-brake"
            onClick={onToggleSleepBrake}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
              autoBrakeOnSleep
                ? "btn-shine-gold text-black shadow-md"
                : "btn-shine-gold-outline text-amber-200"
            }`}
            title="Auto-brake vehicle if driver falls asleep"
          >
            <span className={autoBrakeOnSleep ? "text-shine-black-emboss" : ""}>SLEEP-GUARD: {autoBrakeOnSleep ? "ON" : "OFF"}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Brake Pressure Gauge & Radar Distance Scanner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-3.5">
        
        {/* Left Card: Hydraulic Brake Pressure & ABS Status */}
        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400 font-semibold flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-red-400" />
              Hydraulic Brake Caliper Force
            </span>
            <span className="font-mono font-bold text-zinc-200">
              {Math.round(aebStatus.hydraulicPressureBar)} BAR ({Math.round(aebStatus.brakeForcePercent)}%)
            </span>
          </div>

          {/* Dynamic Brake Bar */}
          <div className="relative w-full h-4 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
            <div
              className={`h-full transition-all duration-150 rounded-full ${
                aebStatus.brakeForcePercent > 70
                  ? "bg-gradient-to-r from-amber-500 via-red-500 to-red-600 shadow-md shadow-red-500/50"
                  : aebStatus.brakeForcePercent > 30
                  ? "bg-gradient-to-r from-yellow-500 to-orange-500"
                  : "bg-gradient-to-r from-cyan-500 to-emerald-500"
              }`}
              style={{ width: `${Math.max(4, aebStatus.brakeForcePercent)}%` }}
            />
          </div>

          {/* ABS & Brake Telemetry Readout */}
          <div className="grid grid-cols-3 gap-2 text-center pt-1 border-t border-zinc-800/60">
            <div className="p-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] text-zinc-400 block font-mono">ABS STATUS</span>
              <span className={`text-xs font-bold font-mono ${aebStatus.absActive ? "text-amber-400 animate-pulse" : "text-zinc-300"}`}>
                {aebStatus.absActive ? "PULSING" : "READY"}
              </span>
            </div>

            <div className="p-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] text-zinc-400 block font-mono">STOP DISTANCE</span>
              <span className="text-xs font-bold font-mono text-zinc-200">
                {currentSpeed > 0 ? `${totalStoppingDistance}m` : "0m (Stop)"}
              </span>
            </div>

            <div className="p-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] text-zinc-400 block font-mono">BRAKE DISCS</span>
              <span className={`text-xs font-bold font-mono ${isBraking ? "text-red-400" : "text-emerald-400"}`}>
                {isBraking ? "CLAMPED" : "OPEN"}
              </span>
            </div>
          </div>
        </div>

        {/* Right Card: Forward Radar Proximity & Time-To-Collision (TTC) */}
        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400 font-semibold flex items-center gap-1.5">
              <Radar className={`w-3.5 h-3.5 ${aebStatus.obstacleDistanceMeters < 30 ? "text-red-400 animate-spin" : "text-cyan-400"}`} />
              Forward Radar Distance Sensor
            </span>
            <span className="font-mono font-bold text-zinc-200">
              {aebStatus.obstacleDistanceMeters.toFixed(1)} METERS
            </span>
          </div>

          {/* Distance Proximity Bar */}
          <div className="relative w-full h-4 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
            <div
              className={`h-full transition-all duration-150 rounded-full ${
                aebStatus.obstacleDistanceMeters < 15
                  ? "bg-red-500 animate-pulse"
                  : aebStatus.obstacleDistanceMeters < 35
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }`}
              style={{ width: `${Math.min(100, (aebStatus.obstacleDistanceMeters / 80) * 100)}%` }}
            />
          </div>

          {/* Collision Warning & TTC Readout */}
          <div className="grid grid-cols-2 gap-2 text-center pt-1 border-t border-zinc-800/60">
            <div className="p-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] text-zinc-400 block font-mono">TIME TO COLLISION</span>
              <span className={`text-xs font-bold font-mono ${
                aebStatus.timeToCollisionSec !== null && aebStatus.timeToCollisionSec < 2.0
                  ? "text-red-400 animate-pulse"
                  : "text-zinc-200"
              }`}>
                {aebStatus.timeToCollisionSec !== null ? `${aebStatus.timeToCollisionSec.toFixed(1)}s` : "CLEAR"}
              </span>
            </div>

            <div className="p-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-[10px] text-zinc-400 block font-mono">HAZARD STATUS</span>
              <span className={`text-xs font-bold font-mono ${
                aebStatus.state === "AUTO_BRAKING"
                  ? "text-red-400 animate-pulse"
                  : aebStatus.state === "COLLISION_WARNING"
                  ? "text-amber-400"
                  : "text-emerald-400"
              }`}>
                {aebStatus.triggerReason || "ROAD CLEAR"}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* Interactive Brake Controls & Simulation Presets */}
      <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="font-semibold flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-zinc-400" />
            Automatic & Manual Brake Interventions:
          </span>
          <span className="text-[11px] font-mono text-zinc-400">
            Speed: {Math.round(currentSpeed)} km/h
          </span>
        </div>

        {/* Action Buttons Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          
          {/* Button 1: Hold Manual Brake Pedal */}
          <button
            id="btn-manual-brake-pedal"
            onMouseDown={handlePedalMouseDown}
            onMouseUp={handlePedalMouseUp}
            onTouchStart={handlePedalMouseDown}
            onTouchEnd={handlePedalMouseUp}
            className={`p-2.5 rounded-xl border text-xs font-black flex flex-col items-center justify-center gap-1 transition-all active:scale-95 select-none ${
              isPedalPressed || aebStatus.brakeForcePercent > 50
                ? "btn-shine-gold text-black shadow-xl"
                : "btn-shine-gold-outline text-amber-200"
            }`}
          >
            <Disc className={`w-4 h-4 ${isPedalPressed ? "animate-spin text-black" : "text-amber-400"}`} />
            <span className={isPedalPressed ? "text-shine-black-emboss" : ""}>{isPedalPressed ? "BRAKING (100%)" : "PRESS BRAKE PEDAL"}</span>
            <span className={`text-[10px] font-normal ${isPedalPressed ? "text-black font-bold" : "text-zinc-400"}`}>Hold to decelerate</span>
          </button>

          {/* Button 2: Simulate Sudden Obstacle (Triggers AEB Auto-Stop) */}
          <button
            id="btn-simulate-obstacle-aeb"
            onClick={onTriggerObstacleSimulation}
            className="p-2.5 rounded-xl btn-shine-gold text-black text-xs font-black flex flex-col items-center justify-center gap-1 transition-all shadow-md active:scale-95"
            title="Simulates forward vehicle cutting in; triggers FCW chime and Autonomous Emergency Braking (AEB)"
          >
            <AlertTriangle className="w-4 h-4 text-black animate-bounce" />
            <span className="text-shine-black-emboss">SIMULATE OBSTACLE</span>
            <span className="text-[10px] text-black font-bold">Trigger AEB Auto-Stop</span>
          </button>

          {/* Button 3: Simulate Sleep Fatigue Auto-Braking */}
          <button
            id="btn-simulate-sleep-brake"
            onClick={onTriggerSleepBrakeSimulation}
            className="p-2.5 rounded-xl btn-shine-gold-outline text-amber-200 text-xs font-black flex flex-col items-center justify-center gap-1 transition-all shadow-sm active:scale-95"
            title="Simulates driver falling asleep with automatic wake-up brake pulse and controlled deceleration"
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>SLEEP AUTO-BRAKE</span>
            <span className="text-[10px] text-amber-300 font-normal">Wake pulse & halt</span>
          </button>

          {/* Button 4: Reset Cruising Speed / Release Brakes */}
          <button
            id="btn-release-brakes-accelerate"
            onClick={onResetCruisingSpeed}
            className="p-2.5 rounded-xl btn-shine-gold text-black text-xs font-black flex flex-col items-center justify-center gap-1 transition-all shadow-md active:scale-95"
            title="Release emergency brakes and resume cruising speed (65 km/h)"
          >
            <RotateCcw className="w-4 h-4 text-black" />
            <span className="text-shine-black-emboss">ACCELERATE / RESET</span>
            <span className="text-[10px] text-black font-bold">Resume 65 km/h</span>
          </button>

        </div>
      </div>

    </div>
  );
};
