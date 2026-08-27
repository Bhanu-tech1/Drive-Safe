import React from "react";
import { Gauge, AlertTriangle, Zap, Navigation, Disc } from "lucide-react";

interface SpeedometerGaugeProps {
  currentSpeed: number; // km/h
  speedLimit: number;   // km/h
  isOverSpeed: boolean;
  onSpeedChange: (newSpeed: number) => void;
  onSpeedLimitChange: (newLimit: number) => void;
  useGpsSpeed: boolean;
  onToggleGpsSpeed: () => void;
  gpsSpeedAvailable: boolean;
  aebBraking?: boolean;
  brakeForce?: number;
}

export const SpeedometerGauge: React.FC<SpeedometerGaugeProps> = ({
  currentSpeed,
  speedLimit,
  isOverSpeed,
  onSpeedChange,
  onSpeedLimitChange,
  useGpsSpeed,
  onToggleGpsSpeed,
  gpsSpeedAvailable,
  aebBraking = false,
  brakeForce = 0,
}) => {
  const maxDialSpeed = 160;
  const speedPercentage = Math.min(100, (currentSpeed / maxDialSpeed) * 100);

  // SVG Gauge calculation
  const radius = 80;
  const strokeWidth = 12;
  const normalizedRadius = radius - strokeWidth * 0.5;
  const circumference = normalizedRadius * 2 * Math.PI;
  // We use 240 degrees arc for the speedometer
  const arcLength = circumference * (240 / 360);
  const strokeDashoffset = arcLength - (speedPercentage / 100) * arcLength;

  return (
    <div className={`p-4 rounded-2xl border transition-all ${isOverSpeed ? "bg-red-950/40 border-red-500/60 shadow-xl shadow-red-950/30" : "bg-zinc-900/80 border-zinc-800/80"}`}>
      
      {/* Header & Speed Mode Selector */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`p-2 rounded-xl border ${isOverSpeed ? "bg-red-500/20 border-red-500 text-red-400 animate-pulse" : "bg-zinc-800 border-zinc-700 text-cyan-400"}`}>
            <Gauge className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] font-telemetry tracking-wider text-zinc-400 block">VEHICLE TELEMETRY</span>
            <span className={`text-sm font-bold ${isOverSpeed ? "text-red-400" : "text-zinc-100"}`}>
              {isOverSpeed ? "OVERSPEED DETECTED" : "SPEED SENSOR"}
            </span>
          </div>
        </div>

        {/* GPS vs Manual Speed Toggle */}
        <button
          id="btn-toggle-gps-speed"
          onClick={onToggleGpsSpeed}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all ${
            useGpsSpeed
              ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300"
              : "bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-200"
          }`}
          title={gpsSpeedAvailable ? "Using Live GPS Speedometer" : "GPS speed requires moving vehicle with location access"}
        >
          <Navigation className="w-3 h-3" />
          <span>{useGpsSpeed ? "GPS SPEED (LIVE)" : "SIMULATED SPEED"}</span>
        </button>
      </div>

      {/* Speedometer Dial & Digital Value */}
      <div className="flex flex-col items-center justify-center relative py-1">
        
        {/* SVG Circular Arc */}
        <div className="relative w-44 h-44 flex items-center justify-center">
          <svg
            height={radius * 2}
            width={radius * 2}
            className="transform -rotate-210"
          >
            {/* Background Arc */}
            <circle
              stroke="rgba(39, 39, 42, 0.8)"
              fill="transparent"
              strokeWidth={strokeWidth}
              strokeDasharray={`${arcLength} ${circumference}`}
              style={{ strokeDashoffset: 0 }}
              strokeLinecap="round"
              r={normalizedRadius}
              cx={radius}
              cy={radius}
            />

            {/* Warning threshold arc segment */}
            <circle
              stroke="rgba(245, 158, 11, 0.4)"
              fill="transparent"
              strokeWidth={strokeWidth}
              strokeDasharray={`${arcLength} ${circumference}`}
              style={{ strokeDashoffset: arcLength * (1 - speedLimit / maxDialSpeed) }}
              strokeLinecap="round"
              r={normalizedRadius}
              cx={radius}
              cy={radius}
            />

            {/* Active Speed Arc */}
            <circle
              stroke={isOverSpeed ? "#ef4444" : currentSpeed > speedLimit * 0.85 ? "#f59e0b" : "#06b6d4"}
              fill="transparent"
              strokeWidth={strokeWidth}
              strokeDasharray={`${arcLength} ${circumference}`}
              style={{ strokeDashoffset }}
              strokeLinecap="round"
              r={normalizedRadius}
              cx={radius}
              cy={radius}
              className="transition-all duration-200 ease-out"
            />
          </svg>

          {/* Central Digital Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className={`font-mono-num text-4xl sm:text-5xl font-black tracking-tight ${
              aebBraking ? "text-amber-400" : isOverSpeed ? "text-red-400 animate-pulse" : "text-zinc-100"
            }`}>
              {Math.round(currentSpeed)}
            </span>
            <span className="text-xs font-telemetry tracking-widest text-zinc-400 font-bold uppercase -mt-1">
              KM / H
            </span>
            {aebBraking ? (
              <span className="text-[10px] text-red-400 font-mono font-bold animate-pulse flex items-center gap-1">
                <Disc className="w-2.5 h-2.5 animate-spin" /> BRAKING ({Math.round(brakeForce)}%)
              </span>
            ) : (
              <span className="text-[10px] text-zinc-400 font-mono">
                ~{Math.round(currentSpeed * 0.621371)} MPH
              </span>
            )}
          </div>
        </div>

        {/* Brake Active / Over-Speed Banner */}
        {aebBraking ? (
          <div className="w-full mt-2 py-1.5 px-3 rounded-lg bg-red-600/20 border border-red-500 flex items-center justify-center gap-2 text-xs font-bold text-red-300 animate-pulse">
            <Disc className="w-3.5 h-3.5 text-red-400 animate-spin" />
            <span>AEB HYDRAULIC BRAKING ENGAGED ({Math.round(brakeForce)}%)</span>
          </div>
        ) : isOverSpeed ? (
          <div className="w-full mt-2 py-1.5 px-3 rounded-lg bg-red-500/20 border border-red-500/50 flex items-center justify-center gap-2 text-xs font-bold text-red-300 animate-bounce">
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            <span>SPEED EXCEEDED LIMIT BY +{Math.round(currentSpeed - speedLimit)} KM/H!</span>
          </div>
        ) : null}
      </div>

      {/* Speed Slider & Limit Controls */}
      <div className="mt-3 pt-3 border-t border-zinc-800/80 space-y-2.5">
        <div>
          <div className="flex justify-between items-center text-xs mb-1">
            <span className="text-zinc-400">Set Speed:</span>
            <span className="font-mono font-bold text-zinc-200">{Math.round(currentSpeed)} km/h</span>
          </div>
          <input
            id="slider-vehicle-speed"
            type="range"
            min="0"
            max="160"
            step="1"
            value={currentSpeed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-500"
          />
          <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
            <span>0 km/h (Parked)</span>
            <span>60 km/h (City)</span>
            <span className="text-red-400">120+ km/h (Highway)</span>
          </div>
        </div>

        {/* Speed Limit Selector */}
        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-zinc-400">Safety Speed Limit:</span>
          <div className="flex items-center gap-1.5">
            {[60, 80, 100, 120].map((limit) => (
              <button
                key={limit}
                id={`btn-speed-limit-${limit}`}
                onClick={() => onSpeedLimitChange(limit)}
                className={`px-2 py-1 rounded text-[11px] font-mono font-bold border transition-all ${
                  speedLimit === limit
                    ? "bg-red-500/20 border-red-500 text-red-300"
                    : "bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {limit} km/h
              </button>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
};
