import React, { useState, useEffect } from "react";
import { AlertSeverity, DriverMetrics, DrivingBehaviorMode } from "../types";
import { 
  Radio, 
  AlertOctagon, 
  Car, 
  ExternalLink, 
  X, 
  Zap, 
  ShieldAlert, 
  Sliders, 
  Layers, 
  Maximize2, 
  Volume2, 
  VolumeX, 
  RotateCcw,
  Sparkles,
  ArrowLeftRight,
  SunMedium
} from "lucide-react";

interface SeparatedRedSideLightViewProps {
  severity: AlertSeverity;
  isBeaconActive: boolean;
  beaconRemainingMs?: number;
  onTriggerBurst?: (durationMs?: number) => void;
  alertReason: string;
  driverMetrics?: DriverMetrics;
  drivingMode?: DrivingBehaviorMode;
  onBackToDashboard?: () => void;
  onTestHornAndVoice?: () => void;
}

export const SeparatedRedSideLightView: React.FC<SeparatedRedSideLightViewProps> = ({
  severity,
  isBeaconActive,
  beaconRemainingMs = 0,
  onTriggerBurst,
  alertReason,
  driverMetrics,
  drivingMode = "NORMAL",
  onBackToDashboard,
  onTestHornAndVoice,
}) => {
  // Strobe Control States
  const [localTestRemainingMs, setLocalTestRemainingMs] = useState<number>(0);
  const [strobeRateHz, setStrobeRateHz] = useState<number>(2.5); // 1 to 6 Hz
  const [strobePattern, setStrobePattern] = useState<"DUAL_SYNC" | "ALTERNATING_WIGWAG" | "PULSE_SWEEP" | "MORSE_SOS">("DUAL_SYNC");
  const [leftLightEnabled, setLeftLightEnabled] = useState<boolean>(true);
  const [rightLightEnabled, setRightLightEnabled] = useState<boolean>(true);
  const [fullscreenSide, setFullscreenSide] = useState<"ALL" | "LEFT" | "RIGHT" | null>(null);
  const [soundSync, setSoundSync] = useState<boolean>(true);

  // Local test countdown timer
  useEffect(() => {
    if (localTestRemainingMs <= 0) return;
    const interval = setInterval(() => {
      setLocalTestRemainingMs((prev) => Math.max(0, prev - 100));
    }, 100);
    return () => clearInterval(interval);
  }, [localTestRemainingMs]);

  const handleTriggerTestStrobe = () => {
    if (onTriggerBurst) {
      onTriggerBurst(3000);
    }
    setLocalTestRemainingMs(3000);
  };

  // Active state determination (Active during 3s burst timer, then turns OFF)
  const isBurstActive = isBeaconActive || beaconRemainingMs > 0 || localTestRemainingMs > 0;
  const isActuallyActive = isBurstActive;
  const effectiveRemainingSec = beaconRemainingMs > 0 
    ? (beaconRemainingMs / 1000).toFixed(1) 
    : localTestRemainingMs > 0 
    ? (localTestRemainingMs / 1000).toFixed(1) 
    : "3.0";

  // Clock tick for software strobe synchronization
  const [strobePhase, setStrobePhase] = useState<boolean>(false);
  const [wigWagState, setWigWagState] = useState<"LEFT" | "RIGHT">("LEFT");

  useEffect(() => {
    if (!isActuallyActive) {
      setStrobePhase(false);
      return;
    }

    const intervalMs = Math.round(1000 / (strobeRateHz * 2));
    const timer = setInterval(() => {
      setStrobePhase((prev) => !prev);
      setWigWagState((prev) => (prev === "LEFT" ? "RIGHT" : "LEFT"));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isActuallyActive, strobeRateHz]);

  // Compute Left & Right flashing status based on pattern
  const isLeftLit = isActuallyActive && leftLightEnabled && (
    strobePattern === "DUAL_SYNC" ? strobePhase :
    strobePattern === "ALTERNATING_WIGWAG" ? wigWagState === "LEFT" :
    strobePattern === "PULSE_SWEEP" ? strobePhase :
    strobePhase
  );

  const isRightLit = isActuallyActive && rightLightEnabled && (
    strobePattern === "DUAL_SYNC" ? strobePhase :
    strobePattern === "ALTERNATING_WIGWAG" ? wigWagState === "RIGHT" :
    strobePattern === "PULSE_SWEEP" ? !strobePhase :
    strobePhase
  );

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 animate-in fade-in duration-300">
      
      {/* 3-Second Auto-Off Rule Status Notice */}
      <div className="p-3 sm:p-4 rounded-2xl bg-zinc-900/90 border border-amber-500/40 flex items-center justify-between gap-3 text-xs flex-wrap">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </span>
          <span className="text-zinc-200">
            <strong>3-Second Auto-Off Rule:</strong> When the driver drinks or is not driving properly, the red light blinks for <strong>3 seconds</strong> and then turns <strong>OFF</strong> automatically.
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono">
          <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${
            isActuallyActive 
              ? "bg-red-600 text-white border-red-400 animate-pulse" 
              : "bg-zinc-800 text-zinc-400 border-zinc-700"
          }`}>
            {isActuallyActive ? `BLINKING: ${effectiveRemainingSec}s ➔ AUTO OFF` : "STANDBY / ARMED (3s TIMED)"}
          </span>
        </div>
      </div>

      {/* Top Banner: Separated Exterior Red Side Light System Overview */}
      <div className={`p-4 sm:p-6 rounded-3xl border transition-all ${
        isActuallyActive 
          ? "bg-red-950/60 border-red-500/80 shadow-2xl shadow-red-950/80 ring-2 ring-red-500/40" 
          : "bg-zinc-900/90 border-amber-500/30 shadow-xl"
      }`}>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          
          <div className="flex items-center gap-3.5">
            <div className={`p-3 rounded-2xl border ${
              isActuallyActive 
                ? "bg-red-600 text-white border-red-300 shadow-[0_0_30px_#ef4444] animate-pulse" 
                : "bg-zinc-800 border-zinc-700 text-amber-300"
            }`}>
              <Radio className="w-7 h-7" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono font-bold tracking-widest text-amber-300 uppercase px-2 py-0.5 rounded bg-black/40 border border-amber-500/30">
                  SEPARATED EXTERIOR SAFETY MODULE
                </span>
                <span className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${
                  isActuallyActive
                    ? "bg-red-500/30 border-red-400 text-red-200 animate-pulse"
                    : "bg-zinc-800 border-zinc-700 text-zinc-400"
                }`}>
                  {isActuallyActive ? `🔴 3s BURST ACTIVE (${effectiveRemainingSec}s) ➔ AUTO OFF` : "⚪ STANDBY (AUTO 3s BURST ON HAZARD)"}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white tracking-wide mt-1 flex items-center gap-2">
                <span>Exterior Red Side Warning Light System</span>
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300 font-medium">
                {isActuallyActive 
                  ? `Active Hazard Alert (${effectiveRemainingSec}s remaining): ${alertReason || "High-intensity side flashers alerting surrounding vehicles"}`
                  : "Standalone exterior beacon designed to mount on car side windows to warn neighboring traffic."}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
            <button
              id="btn-toggle-beacon-master"
              onClick={handleTriggerTestStrobe}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-md active:scale-95 ${
                isActuallyActive
                  ? "btn-shine-gold text-black shadow-lg"
                  : "btn-shine-gold-outline text-amber-200"
              }`}
            >
              <Zap className={`w-4 h-4 ${isActuallyActive ? "text-black fill-current animate-spin" : "text-amber-400"}`} />
              <span className={isActuallyActive ? "text-shine-black-emboss" : ""}>
                {isActuallyActive ? `3s STROBE RUNNING (${effectiveRemainingSec}s)` : "TEST 3s RED STROBE"}
              </span>
            </button>

            {onBackToDashboard && (
              <button
                onClick={onBackToDashboard}
                className="btn-shine-gold-outline px-4 py-2.5 rounded-xl text-amber-200 text-xs font-black transition-all"
              >
                Return to Dashboard
              </button>
            )}
          </div>

        </div>
      </div>

      {/* Main Dual-Side Split Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* LEFT COLUMN: SEPARATED LEFT SIDE RED WARNING LIGHT (Driver Side Window Flasher) */}
        <div className={`lg:col-span-4 p-5 rounded-3xl border flex flex-col justify-between transition-all ${
          isLeftLit 
            ? "bg-red-950/80 border-red-400 shadow-[0_0_35px_rgba(239,68,68,0.5)] ring-2 ring-red-400" 
            : "bg-zinc-900/90 border-zinc-800"
        }`}>
          
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-black text-amber-300 bg-black/60 px-2 py-1 rounded border border-amber-500/40">
                  PORT / DRIVER SIDE
                </span>
              </div>
              <button
                onClick={() => setLeftLightEnabled(!leftLightEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                  leftLightEnabled ? "btn-shine-gold text-black" : "bg-zinc-800 text-zinc-500 border-zinc-700"
                }`}
              >
                <span className={leftLightEnabled ? "text-shine-black-emboss" : ""}>
                  {leftLightEnabled ? "ARMED" : "DISABLED"}
                </span>
              </button>
            </div>

            <h3 className="text-lg font-black text-white flex items-center justify-between">
              <span>Left Side Flasher Bank</span>
              <span className={`w-3.5 h-3.5 rounded-full ${isLeftLit ? "bg-red-500 shadow-[0_0_15px_#ef4444] animate-ping" : "bg-zinc-700"}`} />
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Mounted along the driver-side door window & mirror line to signal vehicles in adjacent left overtaking lanes.
            </p>

            {/* Giant Visual LED Matrix for Left Side */}
            <div className="my-6 p-4 rounded-2xl bg-black/80 border border-zinc-800 flex flex-col items-center justify-center min-h-[160px] relative overflow-hidden">
              {isLeftLit && (
                <div className="absolute inset-0 bg-red-600/30 blur-xl pointer-events-none animate-pulse" />
              )}
              
              <div className="grid grid-cols-4 gap-2.5 z-10">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-10 h-10 rounded-xl border-2 transition-all duration-75 flex items-center justify-center ${
                      isLeftLit
                        ? "bg-red-500 border-red-200 shadow-[0_0_20px_#ef4444] scale-105"
                        : "bg-zinc-900 border-zinc-800 opacity-60"
                    }`}
                  >
                    <span className={`text-[9px] font-black font-mono ${isLeftLit ? "text-white" : "text-zinc-600"}`}>
                      LED
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 text-center z-10">
                <span className={`text-xs font-mono font-bold ${isLeftLit ? "text-red-300" : "text-zinc-500"}`}>
                  {isLeftLit ? "FLASH EMITTING (100% LUMEN)" : "IDLE / STANDBY"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-zinc-800/80">
            <button
              id="btn-window-strobe-left"
              onClick={() => setFullscreenSide("LEFT")}
              className="w-full py-2.5 rounded-xl btn-shine-gold text-black text-xs font-black flex items-center justify-center gap-2 shadow-md active:scale-95"
            >
              <Maximize2 className="w-4 h-4 text-black" />
              <span className="text-shine-black-emboss">Open Left Window Strobe (Phone Mount)</span>
            </button>
          </div>

        </div>

        {/* CENTER COLUMN: VEHICLE SURROUND TOP-DOWN 360 RADAR & BEACON CONTROLS */}
        <div className="lg:col-span-4 p-5 rounded-3xl bg-zinc-900/90 border border-amber-500/30 shadow-xl flex flex-col justify-between space-y-4">
          
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold text-amber-300">V2V PERIMETER TELEMETRY</span>
              <span className="text-[11px] font-mono text-zinc-400">SYNC: 360° BEACON</span>
            </div>

            {/* Top-down Car Center Display */}
            <div className="relative bg-zinc-950 rounded-2xl p-4 border border-zinc-800 flex flex-col items-center justify-center overflow-hidden min-h-[220px]">
              
              {/* Pulsing Radiation Wave Rings */}
              {isActuallyActive && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-56 h-56 rounded-full border-2 border-red-500/20 animate-ping" />
                  <div className="w-40 h-40 rounded-full border border-red-500/40 animate-pulse" />
                  <div className="w-24 h-24 rounded-full bg-red-600/10 blur-md" />
                </div>
              )}

              {/* Central Vehicle Graphic */}
              <div className="relative w-32 h-44 bg-zinc-800/95 rounded-2xl border-2 border-zinc-600 flex flex-col items-center justify-between p-2.5 shadow-2xl z-10">
                
                {/* Windshield */}
                <div className="w-24 h-8 bg-zinc-900 rounded-lg border border-zinc-700 flex items-center justify-center">
                  <span className="text-[9px] font-mono font-bold text-zinc-400">WINDSHIELD</span>
                </div>

                {/* Cabin Center */}
                <div className="w-20 h-10 bg-zinc-950/80 rounded-md border border-zinc-800 flex items-center justify-center gap-1">
                  <Car className="w-5 h-5 text-amber-400" />
                  <span className="text-[9px] font-mono text-amber-300 font-bold">CABIN</span>
                </div>

                {/* Rear Window */}
                <div className="w-24 h-6 bg-zinc-900 rounded-md border border-zinc-700 flex items-center justify-center">
                  <span className="text-[8px] font-mono text-zinc-400">REAR BOOT</span>
                </div>

                {/* LEFT FLASHER BEACON */}
                <div 
                  className={`absolute -left-4 top-1/2 -translate-y-1/2 w-4 h-16 rounded-l-lg border-2 transition-all ${
                    isLeftLit 
                      ? "bg-red-500 border-white shadow-[0_0_25px_#ef4444] animate-beacon-strobe" 
                      : "bg-zinc-700/60 border-zinc-600"
                  }`}
                >
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-[7px] font-mono font-black text-white -rotate-90">LEFT</span>
                  </div>
                </div>

                {/* RIGHT FLASHER BEACON */}
                <div 
                  className={`absolute -right-4 top-1/2 -translate-y-1/2 w-4 h-16 rounded-r-lg border-2 transition-all ${
                    isRightLit 
                      ? "bg-red-500 border-white shadow-[0_0_25px_#ef4444] animate-beacon-strobe" 
                      : "bg-zinc-700/60 border-zinc-600"
                  }`}
                >
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-[7px] font-mono font-black text-white rotate-90">RIGHT</span>
                  </div>
                </div>

              </div>

              {/* Safety Perimeter Distance Callout */}
              <div className="mt-3 text-center z-10">
                <span className="text-xs font-bold text-amber-200 block">
                  360° Safety Warning Zone: 15m Radius
                </span>
                <span className="text-[10px] text-zinc-400 block">
                  Alerts adjacent traffic during emergency maneuvers, critical fatigue, or DUI swerve.
                </span>
              </div>

            </div>

            {/* Pattern Mode Selector */}
            <div className="mt-4 space-y-2">
              <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                <span>Strobe Flash Pattern</span>
              </span>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setStrobePattern("DUAL_SYNC")}
                  className={`p-2 rounded-xl text-xs font-bold transition-all ${
                    strobePattern === "DUAL_SYNC"
                      ? "btn-shine-gold text-black shadow-md"
                      : "btn-shine-gold-outline text-amber-200"
                  }`}
                >
                  <span className={strobePattern === "DUAL_SYNC" ? "text-shine-black-emboss" : ""}>
                    Dual Sync Flash
                  </span>
                </button>

                <button
                  onClick={() => setStrobePattern("ALTERNATING_WIGWAG")}
                  className={`p-2 rounded-xl text-xs font-bold transition-all ${
                    strobePattern === "ALTERNATING_WIGWAG"
                      ? "btn-shine-gold text-black shadow-md"
                      : "btn-shine-gold-outline text-amber-200"
                  }`}
                >
                  <span className={strobePattern === "ALTERNATING_WIGWAG" ? "text-shine-black-emboss" : ""}>
                    Wig-Wag Alternating
                  </span>
                </button>

                <button
                  onClick={() => setStrobePattern("PULSE_SWEEP")}
                  className={`p-2 rounded-xl text-xs font-bold transition-all ${
                    strobePattern === "PULSE_SWEEP"
                      ? "btn-shine-gold text-black shadow-md"
                      : "btn-shine-gold-outline text-amber-200"
                  }`}
                >
                  <span className={strobePattern === "PULSE_SWEEP" ? "text-shine-black-emboss" : ""}>
                    Pulse Wave Sweep
                  </span>
                </button>

                <button
                  onClick={() => setStrobePattern("MORSE_SOS")}
                  className={`p-2 rounded-xl text-xs font-bold transition-all ${
                    strobePattern === "MORSE_SOS"
                      ? "btn-shine-gold text-black shadow-md"
                      : "btn-shine-gold-outline text-amber-200"
                  }`}
                >
                  <span className={strobePattern === "MORSE_SOS" ? "text-shine-black-emboss" : ""}>
                    Emergency SOS (...)
                  </span>
                </button>
              </div>
            </div>

            {/* Flash Rate Frequency Slider */}
            <div className="mt-4 p-3 rounded-xl bg-zinc-950 border border-zinc-800">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-zinc-300 font-semibold">Strobe Frequency:</span>
                <span className="font-mono font-bold text-amber-300">{strobeRateHz} Hz ({Math.round(strobeRateHz * 60)} flashes/min)</span>
              </div>
              <input
                type="range"
                min="1.0"
                max="5.0"
                step="0.5"
                value={strobeRateHz}
                onChange={(e) => setStrobeRateHz(parseFloat(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-zinc-500 font-mono mt-1">
                <span>1 Hz (Slow)</span>
                <span>2.5 Hz (Standard)</span>
                <span>5 Hz (High-Intensity)</span>
              </div>
            </div>

          </div>

          <div className="pt-2 border-t border-zinc-800">
            <button
              id="btn-window-strobe-all"
              onClick={() => setFullscreenSide("ALL")}
              className="w-full py-2.5 rounded-xl btn-shine-gold text-black text-xs font-black flex items-center justify-center gap-2 shadow-md active:scale-95"
            >
              <Maximize2 className="w-4 h-4 text-black" />
              <span className="text-shine-black-emboss">360° Fullscreen Emergency Strobe</span>
            </button>
          </div>

        </div>

        {/* RIGHT COLUMN: SEPARATED RIGHT SIDE RED WARNING LIGHT (Passenger Side Window Flasher) */}
        <div className={`lg:col-span-4 p-5 rounded-3xl border flex flex-col justify-between transition-all ${
          isRightLit 
            ? "bg-red-950/80 border-red-400 shadow-[0_0_35px_rgba(239,68,68,0.5)] ring-2 ring-red-400" 
            : "bg-zinc-900/90 border-zinc-800"
        }`}>
          
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-black text-amber-300 bg-black/60 px-2 py-1 rounded border border-amber-500/40">
                  STARBOARD / PASSENGER SIDE
                </span>
              </div>
              <button
                onClick={() => setRightLightEnabled(!rightLightEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                  rightLightEnabled ? "btn-shine-gold text-black" : "bg-zinc-800 text-zinc-500 border-zinc-700"
                }`}
              >
                <span className={rightLightEnabled ? "text-shine-black-emboss" : ""}>
                  {rightLightEnabled ? "ARMED" : "DISABLED"}
                </span>
              </button>
            </div>

            <h3 className="text-lg font-black text-white flex items-center justify-between">
              <span>Right Side Flasher Bank</span>
              <span className={`w-3.5 h-3.5 rounded-full ${isRightLit ? "bg-red-500 shadow-[0_0_15px_#ef4444] animate-ping" : "bg-zinc-700"}`} />
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Mounted along passenger-side door window to warn vehicles on the right and prevent side-swipe blind-spot incidents.
            </p>

            {/* Giant Visual LED Matrix for Right Side */}
            <div className="my-6 p-4 rounded-2xl bg-black/80 border border-zinc-800 flex flex-col items-center justify-center min-h-[160px] relative overflow-hidden">
              {isRightLit && (
                <div className="absolute inset-0 bg-red-600/30 blur-xl pointer-events-none animate-pulse" />
              )}
              
              <div className="grid grid-cols-4 gap-2.5 z-10">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-10 h-10 rounded-xl border-2 transition-all duration-75 flex items-center justify-center ${
                      isRightLit
                        ? "bg-red-500 border-red-200 shadow-[0_0_20px_#ef4444] scale-105"
                        : "bg-zinc-900 border-zinc-800 opacity-60"
                    }`}
                  >
                    <span className={`text-[9px] font-black font-mono ${isRightLit ? "text-white" : "text-zinc-600"}`}>
                      LED
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 text-center z-10">
                <span className={`text-xs font-mono font-bold ${isRightLit ? "text-red-300" : "text-zinc-500"}`}>
                  {isRightLit ? "FLASH EMITTING (100% LUMEN)" : "IDLE / STANDBY"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-zinc-800/80">
            <button
              id="btn-window-strobe-right"
              onClick={() => setFullscreenSide("RIGHT")}
              className="w-full py-2.5 rounded-xl btn-shine-gold text-black text-xs font-black flex items-center justify-center gap-2 shadow-md active:scale-95"
            >
              <Maximize2 className="w-4 h-4 text-black" />
              <span className="text-shine-black-emboss">Open Right Window Strobe (Phone Mount)</span>
            </button>
          </div>

        </div>

      </div>

      {/* Driver Window High-Lumen Fullscreen Strobe Modal (Place phone on car window) */}
      {fullscreenSide && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-between p-6 select-none animate-in fade-in">
          
          <div className="w-full flex items-center justify-between text-white z-20">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-6 h-6 text-red-500" />
              <span className="font-telemetry font-black tracking-widest text-lg text-red-400">
                {fullscreenSide === "LEFT" ? "LEFT DRIVER WINDOW STROBE BEACON" :
                 fullscreenSide === "RIGHT" ? "RIGHT PASSENGER WINDOW STROBE BEACON" :
                 "360° HIGH-INTENSITY EXTERIOR STROBE"}
              </span>
            </div>

            <button
              id="btn-close-strobe-fullscreen"
              onClick={() => setFullscreenSide(null)}
              className="p-3 rounded-2xl bg-zinc-800 text-zinc-100 hover:bg-zinc-700 active:scale-95"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Fullscreen Flashing Luminescence Surface */}
          <div className="flex-1 w-full flex flex-col items-center justify-center text-center p-4 relative">
            
            {/* Massive flashing beacon center disc */}
            <div className={`w-80 h-80 sm:w-[450px] sm:h-[450px] rounded-full border-8 border-red-300 flex flex-col items-center justify-center p-8 text-white transition-all duration-75 ${
              strobePhase
                ? "bg-red-600 shadow-[0_0_160px_#ef4444] scale-105"
                : "bg-red-950/60 border-red-900/50 scale-95"
            }`}>
              <AlertOctagon className="w-24 h-24 text-white mb-2 animate-bounce" />
              <span className="font-telemetry font-black text-3xl tracking-widest uppercase text-white drop-shadow-md">
                HAZARD ALERT
              </span>
              <span className="text-base font-bold mt-2 text-red-100 tracking-wider">
                KEEP SAFE DISTANCE
              </span>
              <span className="text-xs font-mono text-red-200 mt-2 bg-black/40 px-3 py-1 rounded-full">
                {fullscreenSide} WINDOW BEACON ACTIVE
              </span>
            </div>

            <p className="text-sm text-zinc-300 mt-8 max-w-lg font-medium bg-black/60 p-3 rounded-2xl border border-zinc-800">
              💡 <strong>Mounting Instruction:</strong> Place this device screen directly facing outside through your vehicle's side window. The high-luminance red strobe alerts approaching drivers in adjacent lanes.
            </p>
          </div>

          <div className="w-full text-center text-xs text-zinc-500 font-mono z-20">
            DriveGuard AI Exterior Safety Protocol • Tap Top-Right X to Exit
          </div>

        </div>
      )}

    </div>
  );
};
