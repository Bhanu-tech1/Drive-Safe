import React, { useState, useEffect, useRef } from "react";
import { AlertSeverity, GpsLocation, EmergencyContact } from "../types";
import { audioAlertService } from "../utils/audioAlerts";
import { EmergencyDispatchService } from "../utils/emergencyDispatch";
import { 
  AlertOctagon, 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  RotateCcw, 
  ShieldAlert, 
  ArrowRight, 
  Key, 
  PhoneCall, 
  Radio, 
  Car, 
  Zap, 
  CheckCircle2, 
  Compass, 
  Navigation,
  Lock,
  Unlock,
  Megaphone
} from "lucide-react";

export type EmergencyAssistStage = 
  | "STANDBY"
  | "PASSED_OUT"          // Step 1: Driver passes out on road
  | "WARNING_ALERTS"       // Step 2: VW gives warning alerts ("Take over steering!")
  | "BRAKE_JOLTS"          // Step 3: Braking to wake the driver up
  | "GUIDE_EMERGENCY_LANE" // Step 4: Guides itself into the emergency lane (right arrow)
  | "ALERT_HORN"           // Step 5: Activates horn to alert nearby drivers
  | "CONTROLLED_STOP"      // Step 6: Controlled stop at the side (0 km/h)
  | "UNLOCK_AND_SOS";      // Step 7: Unlocks doors and sends SOS call

interface EmergencyAssistCockpitProps {
  location: GpsLocation;
  primaryContact?: EmergencyContact;
  isTriggeredByFatigue?: boolean;
  onEmergencyResolved?: () => void;
  onDispatchSms?: () => void;
}

export const EmergencyAssistCockpit: React.FC<EmergencyAssistCockpitProps> = ({
  location,
  primaryContact,
  isTriggeredByFatigue = false,
  onEmergencyResolved,
  onDispatchSms,
}) => {
  const [currentStage, setCurrentStage] = useState<EmergencyAssistStage>("STANDBY");
  const [isPlayingAuto, setIsPlayingAuto] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<number>(85); // Matches VW cockpit 85 km/h in video
  const [vehicleLateralOffset, setVehicleLateralOffset] = useState<number>(0); // 0 = Center lane, 100 = Emergency shoulder lane
  const [isHornActive, setIsHornActive] = useState<boolean>(false);
  const [isBrakingJolt, setIsBrakingJolt] = useState<boolean>(false);
  const [isDoorUnlocked, setIsDoorUnlocked] = useState<boolean>(false);
  const [isSosDispatched, setIsSosDispatched] = useState<boolean>(false);
  const [roadScrollOffset, setRoadScrollOffset] = useState<number>(0);
  const [hazardBlinkers, setHazardBlinkers] = useState<boolean>(false);

  const stageTimerRef = useRef<any>(null);
  const animFrameRef = useRef<number | null>(null);

  // Auto trigger if parent passes down high fatigue trigger
  useEffect(() => {
    if (isTriggeredByFatigue && currentStage === "STANDBY") {
      startFullEmergencySequence();
    }
  }, [isTriggeredByFatigue]);

  // Road animation loop based on vehicle speed
  useEffect(() => {
    let lastTime = performance.now();
    const updateRoad = (now: number) => {
      const delta = (now - lastTime) / 1000;
      lastTime = now;
      if (simSpeed > 0) {
        setRoadScrollOffset((prev) => (prev + simSpeed * 4 * delta) % 100);
      }
      animFrameRef.current = requestAnimationFrame(updateRoad);
    };
    animFrameRef.current = requestAnimationFrame(updateRoad);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [simSpeed]);

  // Hazard light blinker interval when sequence is active
  useEffect(() => {
    let blinkerTimer: any = null;
    if (currentStage !== "STANDBY") {
      blinkerTimer = setInterval(() => {
        setHazardBlinkers((prev) => !prev);
      }, 450);
    } else {
      setHazardBlinkers(false);
    }
    return () => {
      if (blinkerTimer) clearInterval(blinkerTimer);
    };
  }, [currentStage]);

  // State Transition Machine matching the user's video exactly
  const executeStage = (stage: EmergencyAssistStage) => {
    setCurrentStage(stage);

    switch (stage) {
      case "STANDBY":
        setSimSpeed(85);
        setVehicleLateralOffset(0);
        setIsHornActive(false);
        setIsBrakingJolt(false);
        setIsDoorUnlocked(false);
        setIsSosDispatched(false);
        audioAlertService.stopSiren();
        break;

      case "PASSED_OUT":
        // Driver eyes closed / head slumped
        setSimSpeed(85);
        setVehicleLateralOffset(0);
        setIsHornActive(false);
        setIsBrakingJolt(false);
        audioAlertService.speak("Driver unresponsive. Evaluating vehicle trajectory.", "WARNING");
        break;

      case "WARNING_ALERTS":
        // Video: "Volkswagen gives warning alerts" -> "Take over steering!" + chimes
        setSimSpeed(85);
        setVehicleLateralOffset(0);
        setIsBrakingJolt(false);
        audioAlertService.playClusterChime();
        audioAlertService.speak("Emergency Assist: Take over steering immediately!", "CRITICAL", true);
        break;

      case "BRAKE_JOLTS":
        // Video: "Braking to wake the driver up" -> brief brake deceleration thud & jolt
        setSimSpeed(76);
        setIsBrakingJolt(true);
        audioAlertService.playBrakeJoltSound();
        audioAlertService.playClusterChime();
        setTimeout(() => setIsBrakingJolt(false), 900);
        break;

      case "GUIDE_EMERGENCY_LANE":
        // Video: "Guides itself into the emergency lane" -> indicator arrow, moves to right lane, speed: 85 -> 52 -> 50
        setSimSpeed(52);
        setVehicleLateralOffset(75); // moves right towards shoulder
        setIsBrakingJolt(false);
        audioAlertService.speak("Emergency Assist: Changing lanes to highway shoulder.", "CRITICAL");
        break;

      case "ALERT_HORN":
        // Video: "Activates horn to alert nearby drivers" -> HONK HONK HONK
        setSimSpeed(38);
        setVehicleLateralOffset(95); // on shoulder
        setIsHornActive(true);
        audioAlertService.playHornPulse(0.45);
        setTimeout(() => {
          audioAlertService.playHornPulse(0.45);
        }, 650);
        setTimeout(() => {
          setIsHornActive(false);
        }, 1500);
        break;

      case "CONTROLLED_STOP":
        // Video: "controlled stop at the side SOS" -> decelerate to 0 km/h
        setSimSpeed(0);
        setVehicleLateralOffset(100); // stopped on shoulder
        setIsHornActive(false);
        setIsBrakingJolt(false);
        audioAlertService.speak("Vehicle safely brought to a controlled stop on the shoulder.", "NORMAL");
        break;

      case "UNLOCK_AND_SOS":
        // Video: "Unlocks doors and sends SOS call" -> unlock solenoid click + SOS dispatch
        setSimSpeed(0);
        setVehicleLateralOffset(100);
        setIsDoorUnlocked(true);
        setIsSosDispatched(true);
        audioAlertService.playDoorUnlockSound();
        audioAlertService.speak("Emergency SOS initiated. Unlocking cabin doors for first responders and dispatching GPS location.", "EMERGENCY", true);
        if (onDispatchSms) onDispatchSms();
        break;
    }
  };

  // Full Automated Sequence Player matching video timeline
  const startFullEmergencySequence = () => {
    setIsPlayingAuto(true);
    clearTimeout(stageTimerRef.current);

    executeStage("PASSED_OUT");

    stageTimerRef.current = setTimeout(() => {
      executeStage("WARNING_ALERTS");

      stageTimerRef.current = setTimeout(() => {
        executeStage("BRAKE_JOLTS");

        stageTimerRef.current = setTimeout(() => {
          executeStage("GUIDE_EMERGENCY_LANE");

          stageTimerRef.current = setTimeout(() => {
            executeStage("ALERT_HORN");

            stageTimerRef.current = setTimeout(() => {
              executeStage("CONTROLLED_STOP");

              stageTimerRef.current = setTimeout(() => {
                executeStage("UNLOCK_AND_SOS");
                setIsPlayingAuto(false);
              }, 3000);

            }, 3500);

          }, 3200);

        }, 2800);

      }, 3000);

    }, 2000);
  };

  const handleStopOrReset = () => {
    clearTimeout(stageTimerRef.current);
    setIsPlayingAuto(false);
    executeStage("STANDBY");
    if (onEmergencyResolved) onEmergencyResolved();
  };

  const stagesList: Array<{ id: EmergencyAssistStage; label: string; icon: any; desc: string }> = [
    { id: "PASSED_OUT", label: "1. Driver Passes Out", icon: AlertOctagon, desc: "Driver unresponsive / eyes closed" },
    { id: "WARNING_ALERTS", label: "2. Warning Alerts", icon: Radio, desc: "Digital cluster chimes & visual alert" },
    { id: "BRAKE_JOLTS", label: "3. Wake-Up Braking", icon: Zap, desc: "Tactile brake pulse to wake driver" },
    { id: "GUIDE_EMERGENCY_LANE", label: "4. Shoulder Guidance", icon: ArrowRight, desc: "Auto-steers to emergency lane" },
    { id: "ALERT_HORN", label: "5. Traffic Horn Alert", icon: Megaphone, desc: "Pulses horn for nearby traffic" },
    { id: "CONTROLLED_STOP", label: "6. Controlled Stop", icon: ShieldAlert, desc: "Smooth stop in safety lane (0 km/h)" },
    { id: "UNLOCK_AND_SOS", label: "7. Unlock & SOS Call", icon: PhoneCall, desc: "Unlocks doors & dispatches GPS" },
  ];

  return (
    <div className="bg-zinc-950 border-2 border-red-500/80 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-red-950/50 space-y-4 overflow-hidden relative">
      
      {/* Header with Title & Video Match Badge */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-2xl bg-red-600 text-white font-bold shadow-lg shadow-red-950/80 animate-pulse">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-telemetry font-black text-sm sm:text-base text-zinc-100 tracking-wider uppercase">
                VOLKSWAGEN EMERGENCY ASSIST COCKPIT
              </h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/40 font-mono font-bold">
                AUTOPILOT SAFETY SYSTEM
              </span>
            </div>
            <span className="text-xs text-zinc-400">
              Automated maneuver sequence when driver becomes unresponsive on the road
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {!isPlayingAuto ? (
            <button
              id="btn-play-emergency-assist-demo"
              onClick={startFullEmergencySequence}
              className="px-3.5 py-2 rounded-xl btn-shine-gold text-black font-black text-xs flex items-center gap-2 shadow-lg transition-all active:scale-95"
            >
              <Play className="w-4 h-4 fill-current text-black" />
              <span className="text-shine-black-emboss">Play Video Demo Sequence</span>
            </button>
          ) : (
            <button
              id="btn-pause-emergency-assist"
              onClick={handleStopOrReset}
              className="px-3.5 py-2 rounded-xl btn-shine-gold-outline text-amber-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Pause className="w-4 h-4 text-amber-400" />
              <span>Cancel / Standby</span>
            </button>
          )}

          {currentStage !== "STANDBY" && (
            <button
              id="btn-reset-emergency-assist"
              onClick={handleStopOrReset}
              className="p-2 rounded-xl btn-shine-gold-outline text-amber-300"
              title="Reset to Normal Driving"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. THE DIGITAL COCKPIT INSTRUMENT CLUSTER DISPLAY (Exact representation of Volkswagen Digital Cockpit in the video) */}
      <div className={`relative bg-black rounded-2xl border-2 transition-all overflow-hidden ${
        isBrakingJolt 
          ? "border-red-500 ring-4 ring-red-500/50 scale-[0.99] transition-transform duration-100" 
          : currentStage !== "STANDBY" 
          ? "border-zinc-700 shadow-2xl" 
          : "border-zinc-800"
      }`}>
        
        {/* Top Status Bar (Time, Cruise, Temp, Battery/Range) */}
        <div className="bg-zinc-950/90 px-4 py-2 border-b border-zinc-800 flex items-center justify-between text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-3">
            <span className="font-bold text-zinc-200">15:39</span>
            <div className="flex items-center gap-1 text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-[11px]">ASSIST ON</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-zinc-300">16.5 °C</span>
            <span className="text-zinc-200 font-bold">⛽ 390 km</span>
          </div>
        </div>

        {/* Cockpit Center Screen: 3D Animated Road Canvas + Digital Overlays */}
        <div className="relative h-64 sm:h-72 w-full bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 flex items-center justify-center overflow-hidden select-none">
          
          {/* Horizon Line & Sky */}
          <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-slate-950 to-transparent" />

          {/* 3D Perspective Road Canvas */}
          <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 800 400">
            {/* Sky / Horizon backdrop */}
            <rect x="0" y="0" width="800" height="150" fill="#09090b" />
            
            {/* Road Surface Polygon */}
            <polygon points="260,150 540,150 780,400 20,400" fill="#18181b" stroke="#27272a" strokeWidth="2" />
            
            {/* Right Emergency Shoulder / Breakdown Lane Polygon */}
            <polygon points="460,150 540,150 780,400 660,400" fill="#1e1e24" stroke="#3f3f46" strokeWidth="2" />
            
            {/* Emergency Shoulder Diagonal Warning Stripes */}
            {[0, 1, 2, 3, 4].map((i) => {
              const y = 170 + i * 45 + (roadScrollOffset % 45);
              if (y > 390) return null;
              return (
                <line
                  key={`stripe-${i}`}
                  x1={520 + (y - 150) * 0.9}
                  y1={y}
                  x2={560 + (y - 150) * 0.9}
                  y2={y + 20}
                  stroke="#ef4444"
                  strokeWidth="4"
                  strokeOpacity="0.4"
                />
              );
            })}

            {/* Left Solid White Lane Marker */}
            <line x1="260" y1="150" x2="20" y2="400" stroke="#f4f4f5" strokeWidth="4" strokeOpacity="0.8" />

            {/* Right Solid Green/White Safety Lane Marker */}
            <line 
              x1="460" 
              y1="150" 
              x2="660" 
              y2="400" 
              stroke={currentStage === "GUIDE_EMERGENCY_LANE" ? "#06b6d4" : "#22c55e"} 
              strokeWidth="4" 
              strokeOpacity="0.9" 
            />

            {/* Right Outer Guardrail Marker */}
            <line x1="540" y1="150" x2="780" y2="400" stroke="#ef4444" strokeWidth="5" strokeOpacity="0.6" />

            {/* Animated Dashed Lane Dividers (Center Lane) */}
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const yStart = 150 + ((i * 45 + roadScrollOffset) % 250);
              const yEnd = yStart + 22;
              if (yStart > 390) return null;
              const xStart = 360 + (yStart - 150) * 0.45;
              const xEnd = 360 + (yEnd - 150) * 0.45;
              return (
                <line
                  key={`dash-${i}`}
                  x1={xStart}
                  y1={yStart}
                  x2={xEnd}
                  y2={yEnd}
                  stroke="#e4e4e7"
                  strokeWidth={2 + (yStart - 150) * 0.02}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Lead Vehicle in Distance */}
            <g transform="translate(380, 160) scale(0.45)">
              <rect x="0" y="0" width="70" height="35" rx="8" fill="#52525b" />
              <rect x="10" y="5" width="50" height="15" rx="4" fill="#27272a" />
              <circle cx="12" cy="30" r="4" fill="#ef4444" />
              <circle cx="58" cy="30" r="4" fill="#ef4444" />
            </g>
          </svg>

          {/* User's Vehicle Top/Rear Rendering positioned dynamically based on lane guidance */}
          <div 
            className="absolute bottom-6 transition-all duration-700 ease-out z-20 flex flex-col items-center"
            style={{ 
              left: `${42 + (vehicleLateralOffset * 0.28)}%`, // moves from 42% (center lane) to 70% (shoulder lane)
              transform: `translateX(-50%) ${isBrakingJolt ? "translateY(8px)" : ""}`
            }}
          >
            {/* Car Vehicle Shell */}
            <div className={`relative w-28 h-20 bg-blue-700 rounded-2xl border-2 border-blue-400 shadow-2xl flex flex-col items-center justify-between p-1.5 ${
              isBrakingJolt ? "shadow-[0_0_35px_#ef4444]" : "shadow-[0_0_20px_#1d4ed8]"
            }`}>
              
              {/* Roof & Rear Windshield */}
              <div className="w-20 h-6 bg-zinc-950 rounded-lg border border-blue-300/40 flex items-center justify-center">
                <span className="text-[9px] font-mono text-zinc-300 font-bold">DRIVEGUARD</span>
              </div>

              {/* Rear Tail Lights (Brake Red & Flashing Hazards) */}
              <div className="w-full flex justify-between px-1">
                {/* Left Tail Light */}
                <div className={`w-4 h-3 rounded ${
                  isBrakingJolt || hazardBlinkers || currentStage === "CONTROLLED_STOP"
                    ? "bg-red-500 shadow-[0_0_12px_#ef4444] animate-pulse" 
                    : "bg-red-900"
                }`} />

                {/* License Plate */}
                <div className="bg-zinc-100 text-zinc-900 px-1 py-0.2 rounded text-[7px] font-mono font-bold">
                  BS ZP 853
                </div>

                {/* Right Tail Light */}
                <div className={`w-4 h-3 rounded ${
                  isBrakingJolt || hazardBlinkers || currentStage === "CONTROLLED_STOP"
                    ? "bg-red-500 shadow-[0_0_12px_#ef4444] animate-pulse" 
                    : "bg-red-900"
                }`} />
              </div>

              {/* Exterior Side Red Flasher Beacons (Mirror Strobe) */}
              <div className={`absolute -left-2 top-6 w-2 h-5 rounded-l-md border transition-colors ${
                hazardBlinkers ? "bg-red-500 border-red-300 shadow-[0_0_15px_#ef4444]" : "bg-zinc-700"
              }`} />
              <div className={`absolute -right-2 top-6 w-2 h-5 rounded-r-md border transition-colors ${
                hazardBlinkers ? "bg-red-500 border-red-300 shadow-[0_0_15px_#ef4444]" : "bg-zinc-700"
              }`} />
            </div>

            {/* Horn Sound Waves Animation when horn is active */}
            {isHornActive && (
              <div className="absolute -top-12 flex flex-col items-center animate-bounce">
                <div className="bg-amber-500 text-zinc-950 font-black text-[11px] px-2.5 py-0.5 rounded-full shadow-lg flex items-center gap-1 font-mono">
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>HONK! HONK!</span>
                </div>
                <div className="w-16 h-8 border-t-4 border-amber-400 rounded-t-full opacity-80 animate-ping mt-1" />
              </div>
            )}

            {/* Brake Jolt Warning Badge */}
            {isBrakingJolt && (
              <div className="absolute -top-10 bg-red-600 text-white font-black text-[10px] px-2 py-0.5 rounded-md shadow-lg animate-bounce">
                BRAKING JOLT! 🚨
              </div>
            )}
          </div>

          {/* Left Cockpit Widget: Emergency Assist Status Banner (Direct Match with Video UI) */}
          <div className="absolute left-4 top-4 z-30 max-w-[210px] sm:max-w-[240px]">
            {currentStage !== "STANDBY" ? (
              <div className="bg-zinc-950/90 backdrop-blur-md border-2 border-red-500/80 rounded-2xl p-3 shadow-2xl shadow-red-950/60 space-y-1.5 animate-fadeIn">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-red-600 text-white animate-pulse">
                    <AlertOctagon className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[9px] font-mono tracking-widest text-red-400 font-bold block uppercase">
                      EMERGENCY ASSIST
                    </span>
                    <span className="text-xs font-black text-white leading-tight block">
                      {currentStage === "PASSED_OUT" && "Driver Inactive"}
                      {currentStage === "WARNING_ALERTS" && "Take Over Steering!"}
                      {currentStage === "BRAKE_JOLTS" && "Brake Intervention"}
                      {currentStage === "GUIDE_EMERGENCY_LANE" && "Changing Lanes..."}
                      {currentStage === "ALERT_HORN" && "Horn Alert Active"}
                      {currentStage === "CONTROLLED_STOP" && "Controlled Stop"}
                      {currentStage === "UNLOCK_AND_SOS" && "Doors Unlocked & SOS"}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-zinc-300 leading-tight">
                  {currentStage === "PASSED_OUT" && "No steering input detected. Preparing safety protocol."}
                  {currentStage === "WARNING_ALERTS" && "Acoustic and visual warnings triggered to prompt driver response."}
                  {currentStage === "BRAKE_JOLTS" && "Applying short brake jolt and seatbelt tension to physically wake driver."}
                  {currentStage === "GUIDE_EMERGENCY_LANE" && "Automated steering to the emergency breakdown lane with hazard blinkers."}
                  {currentStage === "ALERT_HORN" && "Pulsing automotive horn to warn surrounding motorway traffic."}
                  {currentStage === "CONTROLLED_STOP" && "Vehicle safely decelerated and parked in the emergency shoulder."}
                  {currentStage === "UNLOCK_AND_SOS" && "Door locks released and emergency SOS dispatch sent to contacts."}
                </p>

                {/* Status indicators */}
                <div className="pt-1.5 border-t border-zinc-800 flex items-center justify-between text-[10px] font-mono">
                  <span className="text-zinc-400">Door Locks:</span>
                  <span className={`font-bold flex items-center gap-1 ${isDoorUnlocked ? "text-emerald-400" : "text-amber-400"}`}>
                    {isDoorUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {isDoorUnlocked ? "UNLOCKED" : "LOCKED"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-zinc-950/80 backdrop-blur-md border border-zinc-800 rounded-2xl p-3">
                <span className="text-[10px] font-mono text-zinc-400 block uppercase">Driver Assist Mode</span>
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Active Lane Keeping & Radar</span>
                </span>
              </div>
            )}
          </div>

          {/* Top Center Digital Speed Readout (Exact 85 km/h styling in VW cockpit) */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center bg-zinc-950/80 backdrop-blur-sm px-4 py-1.5 rounded-2xl border border-zinc-800">
            <div className="flex items-baseline gap-1">
              <span className={`font-mono-num text-3xl sm:text-4xl font-black tracking-tight ${
                currentStage === "CONTROLLED_STOP" || currentStage === "UNLOCK_AND_SOS"
                  ? "text-emerald-400"
                  : currentStage !== "STANDBY"
                  ? "text-amber-400"
                  : "text-zinc-100"
              }`}>
                {simSpeed}
              </span>
              <span className="text-[10px] font-mono text-zinc-400 font-bold uppercase">km/h</span>
            </div>

            {/* Lane change arrow indicator when moving right into emergency lane */}
            {currentStage === "GUIDE_EMERGENCY_LANE" && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-400 bg-cyan-500/20 px-2 py-0.5 rounded-md border border-cyan-500/40 animate-pulse mt-0.5">
                <span>CHANGING TO SHOULDER</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            )}

            {currentStage === "WARNING_ALERTS" && (
              <div className="text-[10px] font-bold text-red-400 bg-red-500/20 px-2 py-0.5 rounded border border-red-500/40 animate-bounce mt-0.5">
                ⚠️ TAKE OVER STEERING!
              </div>
            )}
          </div>

        </div>

      </div>

      {/* 3. STEP-BY-STEP PROGRESS & MANUAL TRIGGER BUTTONS (Directly matching the video events) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-telemetry font-bold text-zinc-300 uppercase tracking-wider">
            Autopilot Safety Steps (Click to Test Any Step):
          </span>
          <span className="font-mono text-zinc-400 text-[11px]">
            Stage: {currentStage}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {stagesList.map((step) => {
            const Icon = step.icon;
            const isActive = currentStage === step.id;

            return (
              <button
                key={step.id}
                id={`btn-stage-${step.id.toLowerCase()}`}
                onClick={() => {
                  setIsPlayingAuto(false);
                  executeStage(step.id);
                }}
                className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                  isActive
                    ? "btn-shine-gold text-black ring-2 ring-amber-400 shadow-lg"
                    : "btn-shine-gold-outline text-amber-200"
                }`}
              >
                <div className="flex items-center justify-between w-full mb-1.5">
                  <div className={`p-1 rounded-lg ${isActive ? "bg-black text-amber-400" : "bg-zinc-900 text-amber-400"}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  {isActive && (
                    <span className="w-2 h-2 rounded-full bg-black animate-ping" />
                  )}
                </div>

                <span className={`text-[11px] font-black leading-tight block ${isActive ? "text-shine-black-emboss" : ""}`}>
                  {step.label}
                </span>
                <span className={`text-[9px] leading-tight mt-0.5 line-clamp-2 ${isActive ? "text-black font-semibold" : "text-zinc-400"}`}>
                  {step.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. SOS & Dispatch Confirmation Footer */}
      {isSosDispatched && (
        <div className="bg-emerald-950/40 border border-emerald-500/60 rounded-2xl p-3.5 flex items-center justify-between flex-wrap gap-2 animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500 text-white font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-300 block">
                EMERGENCY SOS DISPATCH TRANSMITTED TO FAMILY & FIRST RESPONDERS
              </span>
              <span className="text-[11px] text-zinc-300">
                GPS Location: {location.latitude ? `${location.latitude.toFixed(5)}, ${location.longitude?.toFixed(5)}` : "Highway 101 N Shoulder"} • Recipient: {primaryContact?.name || "Family Contact"} ({primaryContact?.phone || "+1 (555) 019-2834"})
              </span>
            </div>
          </div>

          <button
            id="btn-resolve-emergency"
            onClick={handleStopOrReset}
            className="px-3.5 py-1.5 rounded-xl btn-shine-gold text-black text-xs font-black transition-colors"
          >
            <span className="text-shine-black-emboss">I'm Safe (Dismiss SOS)</span>
          </button>
        </div>
      )}

    </div>
  );
};
