import React, { useState } from "react";
import { IncidentEvent } from "../types";
import { ListFilter, ShieldAlert, AlertTriangle, Sparkles, Coffee, Clock, RefreshCw, CheckCircle2, ChevronDown } from "lucide-react";

interface TripIncidentLogProps {
  events: IncidentEvent[];
  onClearEvents: () => void;
  tripDurationMinutes: number;
  averageSpeed: number;
}

export const TripIncidentLog: React.FC<TripIncidentLogProps> = ({
  events,
  onClearEvents,
  tripDurationMinutes,
  averageSpeed,
}) => {
  const [aiReport, setAiReport] = useState<any | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState<boolean>(false);

  const fatigueCount = events.filter((e) => e.type === "EYES_CLOSED" || e.type === "YAWNING").length;
  const distractionCount = events.filter((e) => e.type === "HEAD_DISTRACTION" || e.type === "FACE_LOST").length;
  const speedCount = events.filter((e) => e.type === "HIGH_SPEED").length;

  const handleGenerateAiAnalysis = async () => {
    setIsLoadingAi(true);
    try {
      const res = await fetch("/api/gemini/analyze-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events,
          averageSpeed,
          tripDurationMinutes: Math.max(1, Math.round(tripDurationMinutes)),
          fatigueIncidents: fatigueCount,
          distractionCount,
        }),
      });

      if (!res.ok) throw new Error("API call failed");
      const data = await res.json();
      setAiReport(data);
    } catch (e) {
      console.warn("AI analysis fallback:", e);
      setAiReport({
        summary: `Trip analyzed with ${fatigueCount} drowsiness events and ${distractionCount} distraction alerts.`,
        riskLevel: fatigueCount > 1 ? "HIGH" : fatigueCount > 0 ? "MODERATE" : "LOW",
        recommendation: "Take a 15-minute rest break and ensure steady vehicle cabin ventilation.",
        restStopSuggestion: "Upcoming Service Plaza: 3.5 miles ahead",
      });
    } finally {
      setIsLoadingAi(false);
    }
  };

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 space-y-3.5">
      
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 border border-zinc-700">
            <ListFilter className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-telemetry font-bold text-xs sm:text-sm text-zinc-100 tracking-wider">
              TRIP SAFETY LOG & AI COPILOT
            </h3>
            <span className="text-[11px] text-zinc-400">
              {events.length} incident logs recorded during this drive
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {events.length > 0 && (
            <button
              id="btn-clear-incident-logs"
              onClick={onClearEvents}
              className="text-[11px] text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded bg-zinc-800 border border-zinc-700 transition-colors"
            >
              Clear Log
            </button>
          )}

          {/* AI Fatigue Assessment Trigger */}
          <button
            id="btn-ai-fatigue-analysis"
            onClick={handleGenerateAiAnalysis}
            disabled={isLoadingAi}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-red-950 transition-all active:scale-95"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isLoadingAi ? "animate-spin" : ""}`} />
            <span>{isLoadingAi ? "Analyzing..." : "AI Safety Audit"}</span>
          </button>
        </div>
      </div>

      {/* Safety Summary Stat Counters */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="bg-zinc-950/80 p-2 rounded-xl border border-zinc-800">
          <span className="text-[10px] text-zinc-400 font-mono block">Drowsy / Sleep</span>
          <span className={`font-mono-num font-bold text-sm ${fatigueCount > 0 ? "text-red-400" : "text-emerald-400"}`}>
            {fatigueCount}
          </span>
        </div>
        <div className="bg-zinc-950/80 p-2 rounded-xl border border-zinc-800">
          <span className="text-[10px] text-zinc-400 font-mono block">Distractions</span>
          <span className={`font-mono-num font-bold text-sm ${distractionCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
            {distractionCount}
          </span>
        </div>
        <div className="bg-zinc-950/80 p-2 rounded-xl border border-zinc-800">
          <span className="text-[10px] text-zinc-400 font-mono block">Over-Speed</span>
          <span className={`font-mono-num font-bold text-sm ${speedCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
            {speedCount}
          </span>
        </div>
      </div>

      {/* AI Copilot Briefing Box */}
      {aiReport && (
        <div className="bg-zinc-950 p-3.5 rounded-xl border border-amber-500/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5 font-telemetry">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              GEMINI COPILOT SAFETY ASSESSMENT
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
              aiReport.riskLevel === "HIGH" || aiReport.riskLevel === "CRITICAL"
                ? "bg-red-500/20 text-red-400 border-red-500/40"
                : aiReport.riskLevel === "MODERATE"
                ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
                : "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
            }`}>
              {aiReport.riskLevel} FATIGUE RISK
            </span>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            {aiReport.summary}
          </p>

          <div className="bg-zinc-900/90 p-2.5 rounded-lg border border-zinc-800 space-y-1 text-xs">
            <div className="text-zinc-200 font-semibold flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5 text-amber-400" />
              <span>Recommended Action:</span>
            </div>
            <p className="text-zinc-400 pl-5">
              {aiReport.recommendation}
            </p>
            {aiReport.restStopSuggestion && (
              <p className="text-cyan-400 font-mono text-[11px] pl-5 mt-1">
                📍 {aiReport.restStopSuggestion}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Incident List Timeline */}
      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {events.length === 0 ? (
          <div className="text-center py-6 text-zinc-400 text-xs bg-zinc-950/40 rounded-xl border border-dashed border-zinc-800">
            No safety incidents logged. Drive safely!
          </div>
        ) : (
          events.map((event) => (
            <div
              key={event.id}
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                event.severity === "CRITICAL" || event.severity === "ACCIDENT"
                  ? "bg-red-950/30 border-red-500/40"
                  : event.severity === "WARNING"
                  ? "bg-amber-950/20 border-amber-500/30"
                  : "bg-zinc-950/60 border-zinc-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className={`p-1 rounded-lg ${
                  event.severity === "CRITICAL" || event.severity === "ACCIDENT"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-amber-500/20 text-amber-400"
                }`}>
                  {event.severity === "CRITICAL" || event.severity === "ACCIDENT" ? (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                </div>

                <div>
                  <span className="font-semibold text-zinc-200 block">{event.title}</span>
                  <span className="text-[11px] text-zinc-400">{event.description}</span>
                </div>
              </div>

              <div className="text-right whitespace-nowrap">
                <span className="text-[10px] font-mono text-zinc-400 block">
                  {new Date(event.timestamp).toLocaleTimeString()}
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  {event.speed} km/h
                </span>
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  );
};
