import React from "react";
import { SystemSettings } from "../types";
import { audioAlertService } from "../utils/audioAlerts";
import { Settings, Volume2, Shield, Gauge, Radio, Sparkles, X, Check } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SystemSettings;
  onUpdateSettings: (newSettings: SystemSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}) => {
  if (!isOpen) return null;

  const handleToggle = (key: keyof SystemSettings) => {
    const updated = { ...settings, [key]: !settings[key] };
    onUpdateSettings(updated);
  };

  const handleSlider = (key: keyof SystemSettings, val: number) => {
    const updated = { ...settings, [key]: val };
    onUpdateSettings(updated);
  };

  const handleTestAudio = () => {
    audioAlertService.play8SecondHornAlert(
      settings.alarmVolume,
      "Test Alert: 8-second emergency horn and wake-up voice message active!"
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-zinc-900 px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-zinc-800 text-zinc-200 border border-zinc-700">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-telemetry font-bold text-sm text-zinc-100 tracking-wider">
                SAFETY & SENSOR SETTINGS
              </h2>
              <span className="text-[11px] text-zinc-400">Configure vigilance thresholds and alert behavior</span>
            </div>
          </div>
          <button
            id="btn-close-settings-modal"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1 text-xs">
          
          {/* Audio & Voice Section */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              Audio & Speech Alerts
            </span>

            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-zinc-200 block">Voice Speech Alerts</span>
                  <span className="text-[10px] text-zinc-400">Spoken vocal warnings for sleep & distractions</span>
                </div>
                <input
                  id="toggle-voice-alerts"
                  type="checkbox"
                  checked={settings.voiceAlertsEnabled}
                  onChange={() => handleToggle("voiceAlertsEnabled")}
                  className="w-4 h-4 accent-red-500 rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-zinc-200 block">Acoustic Siren Sounds</span>
                  <span className="text-[10px] text-zinc-400">High-decibel multi-tone alarm buzzer</span>
                </div>
                <input
                  id="toggle-sound-alerts"
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={() => handleToggle("soundEnabled")}
                  className="w-4 h-4 accent-red-500 rounded cursor-pointer"
                />
              </div>

              <button
                id="btn-test-audio-alert"
                onClick={handleTestAudio}
                className="w-full py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Test Voice & Siren Audio</span>
              </button>
            </div>
          </div>

          {/* Drowsiness Thresholds */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              Eye Closure Thresholds
            </span>

            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 space-y-3">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">Drowsiness Warning Threshold:</span>
                  <span className="font-mono font-bold text-amber-400">{settings.drowsinessThresholdSec}s</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="2.5"
                  step="0.1"
                  value={settings.drowsinessThresholdSec}
                  onChange={(e) => handleSlider("drowsinessThresholdSec", Number(e.target.value))}
                  className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">Critical Sleep Alarm Threshold:</span>
                  <span className="font-mono font-bold text-red-400">{settings.criticalSleepThresholdSec}s</span>
                </div>
                <input
                  type="range"
                  min="2.0"
                  max="5.0"
                  step="0.2"
                  value={settings.criticalSleepThresholdSec}
                  onChange={(e) => handleSlider("criticalSleepThresholdSec", Number(e.target.value))}
                  className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-500"
                />
              </div>
            </div>
          </div>

          {/* Automatic Brake System (AEB) Settings */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              Autonomous Emergency Braking (AEB)
            </span>

            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-zinc-200 block">Automatic Brake System (AEB)</span>
                  <span className="text-[10px] text-zinc-400">Autonomous collision braking & forward obstacle protection</span>
                </div>
                <input
                  id="toggle-auto-brake-enabled"
                  type="checkbox"
                  checked={settings.autoBrakeEnabled}
                  onChange={() => handleToggle("autoBrakeEnabled")}
                  className="w-4 h-4 accent-red-500 rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-zinc-200 block">Auto-Brake on Driver Sleep</span>
                  <span className="text-[10px] text-zinc-400">Progressively decelerate vehicle if driver is unresponsive</span>
                </div>
                <input
                  id="toggle-auto-brake-sleep"
                  type="checkbox"
                  checked={settings.autoBrakeOnSleep}
                  onChange={() => handleToggle("autoBrakeOnSleep")}
                  className="w-4 h-4 accent-red-500 rounded cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">AEB Radar Sensitivity:</span>
                  <span className="font-mono font-bold text-cyan-400">{settings.aebSensitivity}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {(["NORMAL", "HIGH", "SPORT"] as const).map((mode) => (
                    <button
                      key={mode}
                      id={`btn-aeb-sens-${mode}`}
                      onClick={() => {
                        const updated = { ...settings, aebSensitivity: mode };
                        onUpdateSettings(updated);
                      }}
                      className={`py-1 rounded text-[11px] font-mono font-bold border transition-all ${
                        settings.aebSensitivity === mode
                          ? "bg-red-500/20 border-red-500 text-red-300"
                          : "bg-zinc-800 border-zinc-700 text-zinc-400"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Exterior V2V Beacon */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              Exterior Vehicle Light Safety
            </span>

            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-zinc-200 block">Side Red Light Blinking (V2V)</span>
                  <span className="text-[10px] text-zinc-400">Blinks side LED strobe on high-risk driver fatigue</span>
                </div>
                <input
                  id="toggle-v2v-beacon"
                  type="checkbox"
                  checked={settings.v2vExteriorLightEnabled}
                  onChange={() => handleToggle("v2vExteriorLightEnabled")}
                  className="w-4 h-4 accent-red-500 rounded cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* HUD Mesh Landmarks */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              Camera HUD Overlay
            </span>

            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-semibold text-zinc-200 block">Show Facial Wireframe Mesh</span>
                  <span className="text-[10px] text-zinc-400">Display 468 landmark tracking points on camera</span>
                </div>
                <input
                  id="toggle-debug-landmarks"
                  type="checkbox"
                  checked={settings.debugLandmarks}
                  onChange={() => handleToggle("debugLandmarks")}
                  className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                />
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="bg-zinc-900 px-4 py-3 border-t border-zinc-800 flex justify-end">
          <button
            id="btn-save-settings-done"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors"
          >
            Save Preferences
          </button>
        </div>

      </div>
    </div>
  );
};
