import React from "react";
import { AlertSeverity, CockpitViewMode } from "../types";
import { Shield, ShieldAlert, ShieldCheck, Volume2, VolumeX, AlertTriangle, Users, Settings, Moon, Sun, Radio, Camera, LayoutDashboard, Megaphone, Disc } from "lucide-react";

interface CockpitHeaderProps {
  severity: AlertSeverity;
  alertReason: string;
  isNightMode: boolean;
  onToggleNightMode: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onOpenContacts: () => void;
  onOpenSettings: () => void;
  onTriggerSos: () => void;
  onTestHornAndVoice?: () => void;
  gpsLocked: boolean;
  tripSeconds: number;
  isExteriorBeaconActive: boolean;
  beaconBurstRemainingMs?: number;
  onTriggerBeaconBurst?: (durationMs?: number) => void;
  aebBraking?: boolean;
  viewMode?: CockpitViewMode;
  onChangeViewMode?: (mode: CockpitViewMode) => void;
}

export const CockpitHeader: React.FC<CockpitHeaderProps> = ({
  severity,
  alertReason,
  isNightMode,
  onToggleNightMode,
  voiceEnabled,
  onToggleVoice,
  onOpenContacts,
  onOpenSettings,
  onTriggerSos,
  onTestHornAndVoice,
  gpsLocked,
  tripSeconds,
  isExteriorBeaconActive,
  beaconBurstRemainingMs = 0,
  onTriggerBeaconBurst,
  aebBraking = false,
  viewMode = "DRIVER_CAMERA",
  onChangeViewMode,
}) => {
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const getStatusBadge = () => {
    switch (severity) {
      case "CRITICAL":
        return {
          bg: "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse",
          icon: <ShieldAlert className="w-4 h-4 text-red-400" />,
          text: "CRITICAL ALERT",
        };
      case "WARNING":
        return {
          bg: "bg-amber-500/20 text-amber-400 border-amber-500/40",
          icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
          text: "VIGILANCE WARNING",
        };
      case "ACCIDENT":
        return {
          bg: "bg-red-600 text-white border-red-700 animate-bounce",
          icon: <ShieldAlert className="w-4 h-4 text-white" />,
          text: "ACCIDENT SOS ACTIVE",
        };
      default:
        return {
          bg: "bg-emerald-500/20 text-emerald-400 border-emerald-500/40",
          icon: <ShieldCheck className="w-4 h-4 text-emerald-400" />,
          text: "GUARD ACTIVE",
        };
    }
  };

  const status = getStatusBadge();

  return (
    <header className="w-full bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800/80 px-3 sm:px-6 py-3 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 flex-wrap">
        
        {/* Brand & System Status */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center border shadow-lg ${severity === "NORMAL" ? "bg-gradient-to-b from-zinc-800 to-black border-amber-400/40 text-amber-300" : "btn-shine-red text-white"}`}>
              <Shield className="w-5 h-5" />
            </div>
            {isExteriorBeaconActive && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-telemetry font-black tracking-wider text-base sm:text-lg text-shine-gold flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-lg bg-gradient-to-b from-amber-400 via-amber-200 to-yellow-500 border border-yellow-200 shadow-md">
                  <span className="text-shine-black-emboss text-sm font-black">DRIVEGUARD</span>
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-gradient-to-r from-red-600 via-red-500 to-red-700 text-white font-black shadow-sm tracking-widest border border-red-300">
                  AI SAFETY
                </span>
              </h1>
              
              <div className={`hidden xs:flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border shadow-sm ${status.bg}`}>
                {status.icon}
                <span>{status.text}</span>
              </div>
            </div>
            <p className="text-xs text-zinc-300 truncate max-w-[200px] sm:max-w-xs font-semibold">
              {alertReason}
            </p>
          </div>
        </div>

        {/* View Mode Switcher (Camera Only vs Dashboard vs Separated Red Side Light) */}
        {onChangeViewMode && (
          <div className="flex items-center p-1 bg-zinc-950/90 border border-amber-500/30 rounded-xl shadow-inner">
            <button
              id="btn-mode-camera-only"
              onClick={() => onChangeViewMode("DRIVER_CAMERA")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "DRIVER_CAMERA"
                  ? "btn-shine-gold text-black"
                  : "text-zinc-400 hover:text-amber-200 hover:bg-zinc-900"
              }`}
            >
              <Camera className={`w-3.5 h-3.5 ${viewMode === "DRIVER_CAMERA" ? "text-black" : "text-amber-400"}`} />
              <span className={viewMode === "DRIVER_CAMERA" ? "text-shine-black-emboss" : ""}>Camera View</span>
            </button>
            <button
              id="btn-mode-cockpit-dashboard"
              onClick={() => onChangeViewMode("DASHBOARD")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "DASHBOARD"
                  ? "btn-shine-gold text-black"
                  : "text-zinc-400 hover:text-amber-200 hover:bg-zinc-900"
              }`}
            >
              <LayoutDashboard className={`w-3.5 h-3.5 ${viewMode === "DASHBOARD" ? "text-black" : "text-amber-400"}`} />
              <span className={viewMode === "DASHBOARD" ? "text-shine-black-emboss" : ""}>Dashboard</span>
            </button>
            <button
              id="btn-mode-red-side-light"
              onClick={() => onChangeViewMode("RED_SIDE_LIGHT")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "RED_SIDE_LIGHT"
                  ? "btn-shine-gold text-black"
                  : isExteriorBeaconActive
                  ? "bg-red-950/80 border border-red-500 text-red-200 animate-pulse"
                  : "text-zinc-400 hover:text-amber-200 hover:bg-zinc-900"
              }`}
              title="Open Separated Red Side Light Warning View"
            >
              <Radio className={`w-3.5 h-3.5 ${viewMode === "RED_SIDE_LIGHT" ? "text-black" : isExteriorBeaconActive ? "text-red-400 animate-ping" : "text-amber-400"}`} />
              <span className={viewMode === "RED_SIDE_LIGHT" ? "text-shine-black-emboss" : ""}>Red Side Light</span>
              {isExteriorBeaconActive && viewMode !== "RED_SIDE_LIGHT" && (
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              )}
            </button>
          </div>
        )}

        {/* Telemetry quick indicators */}
        <div className="flex items-center gap-2 sm:gap-3">
          
          {/* Trip Timer & GPS indicator */}
          <div className="hidden md:flex items-center gap-3 bg-gradient-to-b from-zinc-900 to-black border border-zinc-700/80 rounded-lg px-3 py-1.5 shadow-md">
            <div className="text-right">
              <div className="text-[10px] text-amber-300 font-mono tracking-wider font-bold">TRIP TIME</div>
              <div className="text-xs font-mono-num font-extrabold text-zinc-100">{formatTime(tripSeconds)}</div>
            </div>
            <div className="h-6 w-px bg-zinc-700" />
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${gpsLocked ? "bg-emerald-400 shadow-sm shadow-emerald-400 animate-pulse" : "bg-amber-400"}`} />
              <span className="text-[11px] font-bold text-zinc-200">
                {gpsLocked ? "GPS LOCKED" : "GPS SCAN"}
              </span>
            </div>
          </div>

          {/* AEB Automatic Brake Indicator */}
          <div 
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all ${
              aebBraking 
                ? "btn-shine-red text-white font-black" 
                : "bg-zinc-900/90 border-zinc-700/80 text-zinc-300 shadow-inner"
            }`}
            title="Autonomous Emergency Braking (AEB) & Hydraulic Caliper Status"
          >
            <Disc className={`w-3.5 h-3.5 ${aebBraking ? "text-white animate-spin" : "text-amber-400"}`} />
            <span className="hidden sm:inline">AEB:</span>
            <span className={aebBraking ? "text-white font-black" : "text-zinc-300"}>
              {aebBraking ? "BRAKING" : "STANDBY"}
            </span>
          </div>

          {/* Exterior Beacon Indicator (Clickable to switch to separated view) */}
          <button 
            id="btn-header-exterior-beacon"
            onClick={() => {
              if (!isExteriorBeaconActive && onTriggerBeaconBurst) {
                onTriggerBeaconBurst(3000);
              }
              if (onChangeViewMode) {
                onChangeViewMode("RED_SIDE_LIGHT");
              }
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95 ${
              isExteriorBeaconActive 
                ? "btn-shine-red text-white" 
                : "bg-zinc-900/90 border-zinc-700/80 text-zinc-300 shadow-inner hover:border-amber-400/50"
            }`}
            title="Click to trigger 3s Red Side Light burst and open Separated Red Side Light View"
          >
            <Radio className={`w-3.5 h-3.5 ${isExteriorBeaconActive ? "text-white animate-ping" : "text-amber-400"}`} />
            <span className="hidden sm:inline">SIDE LIGHT:</span>
            <span className={isExteriorBeaconActive ? "font-black text-white" : "text-zinc-300"}>
              {isExteriorBeaconActive 
                ? `BLINKING (${(beaconBurstRemainingMs > 0 ? (beaconBurstRemainingMs / 1000).toFixed(1) : "3.0")}s)` 
                : "STANDBY"}
            </span>
          </button>

          {/* Test Car Horn & Voice Alert */}
          {onTestHornAndVoice && (
            <button
              id="btn-test-horn-voice"
              onClick={onTestHornAndVoice}
              className="btn-shine-gold flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold shadow-md active:scale-95"
              title="Test Car Horn Sound & Voice Alert Message"
            >
              <Megaphone className="w-3.5 h-3.5 text-zinc-950" />
              <span className="text-shine-black-emboss hidden sm:inline">Test Horn</span>
            </button>
          )}

          {/* Voice Alert Mute / Unmute */}
          <button
            id="btn-toggle-voice"
            onClick={onToggleVoice}
            className={`p-2 rounded-lg border transition-all ${
              voiceEnabled
                ? "btn-shine-gold-outline text-amber-300"
                : "bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300"
            }`}
            title={voiceEnabled ? "Voice Alerts ON" : "Voice Alerts MUTED"}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Night / Day HUD */}
          <button
            id="btn-toggle-nightmode"
            onClick={onToggleNightMode}
            className="p-2 rounded-lg btn-shine-gold-outline text-amber-300 hover:text-white transition-all"
            title={isNightMode ? "Switch to Day Mode" : "Switch to Night HUD"}
          >
            {isNightMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-amber-200" />}
          </button>

          {/* Family Emergency Contacts */}
          <button
            id="btn-open-contacts"
            onClick={onOpenContacts}
            className="p-2 rounded-lg btn-shine-gold-outline text-amber-300 hover:text-white transition-all relative"
            title="Emergency Contacts (SMS Notification)"
          >
            <Users className="w-4 h-4 text-amber-300" />
          </button>

          {/* Settings */}
          <button
            id="btn-open-settings"
            onClick={onOpenSettings}
            className="p-2 rounded-lg btn-shine-gold-outline text-amber-300 hover:text-white transition-all"
            title="System Settings"
          >
            <Settings className="w-4 h-4 text-amber-300" />
          </button>

          {/* Emergency SOS Button */}
          <button
            id="btn-trigger-sos-header"
            onClick={onTriggerSos}
            className="btn-shine-gold px-3.5 py-1.5 rounded-lg text-black font-black text-xs tracking-wider flex items-center gap-1.5 transition-transform active:scale-95 shadow-md"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-black" />
            <span className="text-shine-black-emboss">SOS</span>
          </button>
        </div>

      </div>
    </header>
  );
};
