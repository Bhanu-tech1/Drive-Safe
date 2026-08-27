import React, { useState } from "react";
import { AlertSeverity } from "../types";
import { Radio, AlertOctagon, Car, ExternalLink, X, Zap } from "lucide-react";

interface ExteriorHazardBeaconProps {
  severity: AlertSeverity;
  isBeaconActive: boolean;
  beaconRemainingMs?: number;
  onTriggerBurst?: (durationMs?: number) => void;
  alertReason: string;
  onManualToggle?: () => void;
}

export const ExteriorHazardBeacon: React.FC<ExteriorHazardBeaconProps> = ({
  severity,
  isBeaconActive,
  beaconRemainingMs = 0,
  onTriggerBurst,
  alertReason,
}) => {
  const [fullscreenBeacon, setFullscreenBeacon] = useState<boolean>(false);
  const [localTestRemainingMs, setLocalTestRemainingMs] = useState<number>(0);

  // Local test timer (3 seconds)
  useEffect(() => {
    if (localTestRemainingMs <= 0) return;
    const interval = setInterval(() => {
      setLocalTestRemainingMs((prev) => Math.max(0, prev - 100));
    }, 100);
    return () => clearInterval(interval);
  }, [localTestRemainingMs]);

  const handleTestBurst = () => {
    if (onTriggerBurst) {
      onTriggerBurst(3000);
    }
    setLocalTestRemainingMs(3000);
  };

  const isActuallyActive = isBeaconActive || beaconRemainingMs > 0 || localTestRemainingMs > 0;
  const remainingSec = beaconRemainingMs > 0 
    ? (beaconRemainingMs / 1000).toFixed(1) 
    : localTestRemainingMs > 0 
    ? (localTestRemainingMs / 1000).toFixed(1) 
    : "3.0";

  return (
    <>
      <div className={`p-4 rounded-2xl border transition-all ${
        isActuallyActive 
          ? "bg-red-950/40 border-red-500/80 shadow-2xl shadow-red-950/40 ring-1 ring-red-500/50" 
          : "bg-zinc-900/80 border-zinc-800/80"
      }`}>
        
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`p-2 rounded-xl border ${
              isActuallyActive 
                ? "bg-red-500 text-white border-red-400 animate-pulse" 
                : "bg-zinc-800 border-zinc-700 text-zinc-400"
            }`}>
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[11px] font-telemetry tracking-wider text-zinc-400 block">EXTERIOR HAZARD WARNING</span>
              <span className={`text-sm font-bold flex items-center gap-1.5 ${isActuallyActive ? "text-red-400" : "text-zinc-300"}`}>
                {isActuallyActive ? `RED LIGHT BLINKING (${remainingSec}s)` : "EXTERIOR BEACON STANDBY"}
                {isActuallyActive && <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Fullscreen HUD Mode for car window placement */}
            <button
              id="btn-fullscreen-beacon"
              onClick={() => setFullscreenBeacon(true)}
              className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-300 flex items-center gap-1 transition-colors"
              title="Open Fullscreen Red Strobe Light to place on car window"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Window Strobe</span>
            </button>
          </div>
        </div>

        {/* Top-Down Car Visualizer with Side Red Flasher Beacons */}
        <div className="relative bg-zinc-950/90 rounded-xl p-4 border border-zinc-800/90 flex flex-col items-center justify-center overflow-hidden min-h-[170px]">
          
          {/* Surround warning wave circles when active */}
          {isActuallyActive && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 rounded-full border border-red-500/20 animate-ping" />
              <div className="w-32 h-32 rounded-full border border-red-500/30 animate-pulse" />
            </div>
          )}

          {/* Vehicle Body Representation */}
          <div className="relative w-28 h-36 bg-zinc-800/90 rounded-2xl border-2 border-zinc-700 flex flex-col items-center justify-between p-2 shadow-inner">
            
            {/* Front Windshield */}
            <div className="w-20 h-7 bg-zinc-900/90 rounded-lg border border-zinc-700/80 flex items-center justify-center">
              <span className="text-[8px] font-mono text-zinc-400">FRONT</span>
            </div>

            {/* Cabin Center */}
            <div className="w-16 h-8 bg-zinc-950/70 rounded-md border border-zinc-800 flex items-center justify-center">
              <Car className="w-4 h-4 text-zinc-400" />
            </div>

            {/* Rear Window */}
            <div className="w-20 h-5 bg-zinc-900/90 rounded-md border border-zinc-700/80 flex items-center justify-center">
              <span className="text-[7px] font-mono text-zinc-400">REAR</span>
            </div>

            {/* LEFT SIDE RED LIGHT BEACON (Driver Side) */}
            <div 
              className={`absolute -left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-12 rounded-l-md border transition-all ${
                isActuallyActive 
                  ? "bg-red-500 border-red-400 shadow-[0_0_20px_#ef4444] animate-beacon-strobe" 
                  : "bg-zinc-700/50 border-zinc-600"
              }`}
              title="Left Exterior Red Warning Beacon"
            >
              <div className={`w-full h-full rounded-l-md flex items-center justify-center ${isActuallyActive ? "bg-red-400" : ""}`}>
                <span className="text-[6px] font-bold text-white uppercase -rotate-90">L-LED</span>
              </div>
            </div>

            {/* RIGHT SIDE RED LIGHT BEACON (Passenger Side) */}
            <div 
              className={`absolute -right-3.5 top-1/2 -translate-y-1/2 w-3.5 h-12 rounded-r-md border transition-all ${
                isActuallyActive 
                  ? "bg-red-500 border-red-400 shadow-[0_0_20px_#ef4444] animate-beacon-strobe" 
                  : "bg-zinc-700/50 border-zinc-600"
              }`}
              title="Right Exterior Red Warning Beacon"
            >
              <div className={`w-full h-full rounded-r-md flex items-center justify-center ${isActuallyActive ? "bg-red-400" : ""}`}>
                <span className="text-[6px] font-bold text-white uppercase rotate-90">R-LED</span>
              </div>
            </div>
          </div>

          {/* V2V External Notice Text */}
          <div className="mt-3 text-center z-10">
            <span className={`text-xs font-semibold block ${isActuallyActive ? "text-red-400" : "text-zinc-400"}`}>
              {isActuallyActive 
                ? "⚠️ SURROUNDING VEHICLES WARNED: HIGH-RISK FATIGUE / DISTRESS" 
                : "External V2V beacon automatically triggers during severe drowsiness or emergency."}
            </span>
            <span className="text-[10px] text-zinc-400 block mt-0.5">
              {isActuallyActive ? `Trigger Reason: ${alertReason}` : "Protects driver by signaling neighboring and rear traffic to maintain safe distance."}
            </span>
          </div>

        </div>

        {/* Manual Test Switch */}
        <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-zinc-800/80">
          <span className="text-zinc-400">Manual 3s Burst Test:</span>
          <button
            id="btn-toggle-manual-beacon"
            onClick={handleTestBurst}
            className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${
              isActuallyActive
                ? "bg-red-600 text-white border-red-500 shadow-md shadow-red-950 animate-pulse"
                : "bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white"
            }`}
          >
            {isActuallyActive ? `3s Strobe (${remainingSec}s)` : "Test 3s Red Burst"}
          </button>
        </div>

      </div>

      {/* FULLSCREEN EXTERIOR RED STROBE MODAL (Put phone on car side window) */}
      {fullscreenBeacon && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-between p-6">
          <div className="w-full flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-6 h-6 text-red-500" />
              <span className="font-telemetry font-bold tracking-widest text-lg text-red-500">
                EXTERIOR CAR WINDOW STROBE BEACON
              </span>
            </div>
            <button
              id="btn-close-fullscreen-beacon"
              onClick={() => setFullscreenBeacon(false)}
              className="p-2 rounded-full bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
            {/* Giant flashing red warning light */}
            <div className="w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-red-600 border-8 border-red-400 shadow-[0_0_120px_#ef4444] animate-beacon-strobe flex flex-col items-center justify-center p-6 text-white text-center">
              <AlertOctagon className="w-20 h-20 text-white mb-2 animate-bounce" />
              <span className="font-telemetry font-black text-2xl tracking-widest uppercase">
                DISTRESS ALERT
              </span>
              <span className="text-sm font-bold mt-1 text-red-100 tracking-wider">
                KEEP SAFE DISTANCE
              </span>
            </div>

            <p className="text-sm text-zinc-400 mt-6 max-w-md">
              Place device against your vehicle's side window or windshield. The high-contrast red strobe alerts drivers in adjacent lanes that this vehicle requires clearance.
            </p>
          </div>

          <div className="w-full text-center text-xs text-zinc-400 font-mono">
            DriveGuard AI Exterior Safety Protocol • Tap top-right X to exit
          </div>
        </div>
      )}
    </>
  );
};
