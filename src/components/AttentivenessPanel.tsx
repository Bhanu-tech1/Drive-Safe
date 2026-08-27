import React from "react";
import { DriverMetrics } from "../types";
import { Eye, EyeOff, Compass, AlertCircle, CheckCircle2, Activity, UserCheck, UserX, Clock } from "lucide-react";

interface AttentivenessPanelProps {
  metrics: DriverMetrics;
}

export const AttentivenessPanel: React.FC<AttentivenessPanelProps> = ({ metrics }) => {
  // Format closure duration
  const closureSec = (metrics.eyeClosureDurationMs / 1000).toFixed(1);
  const closurePercent = Math.min(100, (metrics.eyeClosureDurationMs / metrics.criticalEyeClosureThresholdMs) * 100);

  // Score color
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-400 stroke-emerald-400";
    if (score >= 50) return "text-amber-400 stroke-amber-400";
    return "text-red-400 stroke-red-400";
  };

  // Direction human label
  const getHeadDirectionLabel = () => {
    switch (metrics.headDirection) {
      case "DOWN_DROWSY":
        return { label: "Nodding Down (Drowsy)", color: "text-red-400 bg-red-500/10 border-red-500/30" };
      case "LEFT_DISTRACTED":
        return { label: "Turned Left (Distracted)", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" };
      case "RIGHT_DISTRACTED":
        return { label: "Turned Right (Distracted)", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" };
      case "UP":
        return { label: "Looking Up", color: "text-zinc-300 bg-zinc-800 border-zinc-700" };
      default:
        return { label: "Forward (Focused)", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" };
    }
  };

  const headInfo = getHeadDirectionLabel();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      
      {/* 1. EYES OPEN / CLOSED & DURATION METRICS */}
      <div className={`p-4 rounded-2xl border transition-all ${
        metrics.eyesClosed 
          ? "btn-shine-red text-white shadow-xl shadow-red-950/40" 
          : "bg-zinc-950/90 border-amber-500/30 shadow-xl"
      }`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`p-2 rounded-xl border ${
              metrics.eyesClosed 
                ? "bg-black/40 border-white/40 text-white" 
                : "btn-shine-gold text-black shadow-md"
            }`}>
              {metrics.eyesClosed ? <EyeOff className="w-4 h-4 text-white animate-bounce" /> : <Eye className="w-4 h-4 text-black" />}
            </div>
            <div>
              <span className={`text-[11px] font-telemetry tracking-wider font-black block ${metrics.eyesClosed ? "text-white/80" : "text-shine-gold"}`}>
                EYE STATE MONITOR
              </span>
              <span className={`text-sm font-black ${metrics.eyesClosed ? "text-white animate-pulse" : "text-emerald-400"}`}>
                {metrics.eyesClosed ? "EYES CLOSED (DROWSY)" : "EYES OPEN & FOCUSED"}
              </span>
            </div>
          </div>

          <div className="text-right">
            <span className={`text-[10px] block font-mono ${metrics.eyesClosed ? "text-white/70" : "text-zinc-400"}`}>AVG EAR</span>
            <span className={`text-xs font-mono font-black ${metrics.eyesClosed ? "text-white" : "text-amber-300"}`}>{metrics.avgEar}</span>
          </div>
        </div>

        {/* Eye Closure Duration Meter */}
        <div className={`rounded-xl p-3 border mb-3 ${
          metrics.eyesClosed ? "bg-black/30 border-white/20" : "bg-zinc-900/90 border-amber-500/20"
        }`}>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className={`flex items-center gap-1.5 font-bold ${metrics.eyesClosed ? "text-white" : "text-zinc-300"}`}>
              <Clock className="w-3.5 h-3.5" />
              Continuous Closure Time:
            </span>
            <span className={`font-mono font-black text-sm ${metrics.eyeClosureDurationMs > 2500 ? "text-white animate-pulse" : metrics.eyeClosureDurationMs > 1200 ? "text-amber-300" : "text-emerald-400"}`}>
              {closureSec}s
            </span>
          </div>

          {/* Progress Bar with Safety Threshold Markers */}
          <div className="w-full bg-black/50 h-2.5 rounded-full overflow-hidden relative border border-white/10">
            <div
              className={`h-full transition-all duration-100 ${metrics.eyeClosureDurationMs > 2500 ? "bg-red-500" : metrics.eyeClosureDurationMs > 1200 ? "bg-amber-400" : "bg-emerald-400"}`}
              style={{ width: `${closurePercent}%` }}
            />
            {/* Warning Marker at 1.5s (50%) */}
            <div className="absolute top-0 bottom-0 left-[50%] w-0.5 bg-amber-300" title="1.5s Drowsiness Warning" />
          </div>

          <div className={`flex justify-between text-[10px] mt-1 font-mono font-bold ${metrics.eyesClosed ? "text-white/70" : "text-zinc-400"}`}>
            <span>0.0s (Blink)</span>
            <span className="text-amber-300">1.5s (Drowsy)</span>
            <span className="text-red-400">3.0s (Critical)</span>
          </div>
        </div>

        {/* Left vs Right Eye Aspect Ratio */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className={`p-2 rounded-xl border flex justify-between items-center ${
            metrics.eyesClosed ? "bg-black/30 border-white/20" : "bg-zinc-900/80 border-amber-500/20"
          }`}>
            <span className="text-zinc-400 font-mono">Left Eye:</span>
            <span className={`font-mono font-bold ${metrics.leftEar < 0.21 ? "text-red-400" : "text-zinc-200"}`}>
              {metrics.leftEar} {metrics.leftEar < 0.21 ? "(Closed)" : "(Open)"}
            </span>
          </div>
          <div className={`p-2 rounded-xl border flex justify-between items-center ${
            metrics.eyesClosed ? "bg-black/30 border-white/20" : "bg-zinc-900/80 border-amber-500/20"
          }`}>
            <span className="text-zinc-400 font-mono">Right Eye:</span>
            <span className={`font-mono font-bold ${metrics.rightEar < 0.21 ? "text-red-400" : "text-zinc-200"}`}>
              {metrics.rightEar} {metrics.rightEar < 0.21 ? "(Closed)" : "(Open)"}
            </span>
          </div>
        </div>
      </div>

      {/* 2. HEAD POSE & DIRECTION TRACKER */}
      <div className={`p-4 rounded-2xl border transition-all ${
        metrics.headDirection !== "FORWARD" 
          ? "bg-gradient-to-b from-amber-950/40 via-zinc-950 to-black border-amber-500/50 shadow-xl" 
          : "bg-zinc-950/90 border-amber-500/30 shadow-xl"
      }`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl btn-shine-gold text-black shadow-md">
              <Compass className="w-4 h-4 text-black" />
            </div>
            <div>
              <span className="text-[11px] font-telemetry tracking-wider text-shine-gold font-black block">HEAD ORIENTATION</span>
              <span className={`text-xs px-2.5 py-0.5 rounded-lg font-black border ${headInfo.color}`}>
                {headInfo.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs">
            {metrics.faceDetected ? (
              <span className="flex items-center gap-1 text-emerald-300 bg-emerald-950/60 px-2.5 py-1 rounded-xl border border-emerald-500/40 font-bold shadow-sm">
                <UserCheck className="w-3.5 h-3.5" /> Face Visible
              </span>
            ) : (
              <span className="flex items-center gap-1 btn-shine-red text-white px-2.5 py-1 rounded-xl font-black animate-pulse shadow-md">
                <UserX className="w-3.5 h-3.5 text-white" /> No Face
              </span>
            )}
          </div>
        </div>

        {/* Head Pose Vector Gauges (Pitch / Yaw / Roll) */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="bg-zinc-900/90 p-2.5 rounded-xl border border-amber-500/20 text-center">
            <div className="text-[10px] text-zinc-400 font-mono font-bold">PITCH (Down/Up)</div>
            <div className={`text-sm font-black font-mono ${metrics.headPitch < -18 ? "text-red-400" : "text-amber-300"}`}>
              {metrics.headPitch > 0 ? `+${metrics.headPitch}°` : `${metrics.headPitch}°`}
            </div>
            <div className="text-[9px] text-zinc-400 font-semibold">{metrics.headPitch < -18 ? "Nodding" : "Normal"}</div>
          </div>

          <div className="bg-zinc-900/90 p-2.5 rounded-xl border border-amber-500/20 text-center">
            <div className="text-[10px] text-zinc-400 font-mono font-bold">YAW (Left/Right)</div>
            <div className={`text-sm font-black font-mono ${Math.abs(metrics.headYaw) > 22 ? "text-red-400" : "text-amber-300"}`}>
              {metrics.headYaw > 0 ? `+${metrics.headYaw}°` : `${metrics.headYaw}°`}
            </div>
            <div className="text-[9px] text-zinc-400 font-semibold">{metrics.headYaw < -22 ? "Looking Left" : metrics.headYaw > 22 ? "Looking Right" : "Center"}</div>
          </div>

          <div className="bg-zinc-900/90 p-2.5 rounded-xl border border-amber-500/20 text-center">
            <div className="text-[10px] text-zinc-400 font-mono font-bold">TILT (Roll)</div>
            <div className="text-sm font-black font-mono text-zinc-100">
              {metrics.headRoll}°
            </div>
            <div className="text-[9px] text-zinc-400 font-semibold">Alignment</div>
          </div>
        </div>

        {/* Overall Attentiveness Index Meter */}
        <div className="bg-zinc-900/90 p-3 rounded-xl border border-amber-500/20 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-400" />
            <div>
              <span className="text-xs font-black text-shine-gold block">Driver Attentiveness</span>
              <span className="text-[10px] text-zinc-300 font-semibold">
                {metrics.isYawning ? "⚠️ Yawn detected (Fatigue)" : metrics.attentivenessScore > 80 ? "High alertness" : "Reduced focus"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-16 bg-zinc-950 h-2.5 rounded-full overflow-hidden border border-zinc-700">
              <div
                className={`h-full transition-all duration-300 ${metrics.attentivenessScore >= 80 ? "bg-emerald-400" : metrics.attentivenessScore >= 50 ? "bg-amber-400" : "bg-red-500"}`}
                style={{ width: `${metrics.attentivenessScore}%` }}
              />
            </div>
            <span className={`font-mono-num font-black text-sm ${getScoreColor(metrics.attentivenessScore).split(" ")[0]}`}>
              {metrics.attentivenessScore}%
            </span>
          </div>
        </div>

      </div>

    </div>
  );
};
