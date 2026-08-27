import React, { useState, useEffect, useRef, useCallback } from "react";
import { DriverMetrics, AlertSeverity, GpsLocation, EmergencyContact, IncidentEvent, SystemSettings, CockpitViewMode, AutomaticBrakeStatus, AebState, DrivingBehaviorMode } from "./types";
import { audioAlertService } from "./utils/audioAlerts";
import { EmergencyDispatchService, DEFAULT_CONTACTS } from "./utils/emergencyDispatch";
import { CockpitHeader } from "./components/CockpitHeader";
import { LiveCameraView } from "./components/LiveCameraView";
import { Vehicle3dRoadView } from "./components/Vehicle3dRoadView";
import { AttentivenessPanel } from "./components/AttentivenessPanel";
import { SpeedometerGauge } from "./components/SpeedometerGauge";
import { ExteriorHazardBeacon } from "./components/ExteriorHazardBeacon";
import { SeparatedRedSideLightView } from "./components/SeparatedRedSideLightView";
import { AutomaticBrakeSystem } from "./components/AutomaticBrakeSystem";
import { AccidentDetectionModal } from "./components/AccidentDetectionModal";
import { EmergencyContactsManager } from "./components/EmergencyContactsManager";
import { SimulationControls } from "./components/SimulationControls";
import { EmergencyAssistCockpit } from "./components/EmergencyAssistCockpit";
import { TripIncidentLog } from "./components/TripIncidentLog";
import { SettingsModal } from "./components/SettingsModal";
import { Volume2, VolumeX, Megaphone, Radio, Disc, Wine, Car } from "lucide-react";

const INITIAL_METRICS: DriverMetrics = {
  faceDetected: true,
  leftEar: 0.32,
  rightEar: 0.31,
  avgEar: 0.315,
  eyesClosed: false,
  eyeClosureDurationMs: 0,
  maxEyeClosureThresholdMs: 1500,
  criticalEyeClosureThresholdMs: 3000,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  headDirection: "FORWARD",
  mouthAspectRatio: 0.2,
  isYawning: false,
  attentivenessScore: 98,
  alertSeverity: "NORMAL",
  alertReason: "Driver attentive & road focused",
};

const INITIAL_SETTINGS: SystemSettings = {
  soundEnabled: true,
  voiceAlertsEnabled: true,
  alarmVolume: 0.8,
  drowsinessThresholdSec: 1.5,
  criticalSleepThresholdSec: 3.0,
  speedLimitKmh: 80,
  autoSmsOnAccident: true,
  v2vExteriorLightEnabled: true,
  autoBrakeEnabled: true,
  autoBrakeOnSleep: true,
  aebSensitivity: "NORMAL",
  darkMode: true,
  debugLandmarks: false,
};

export default function App() {
  // 1. Core State
  const [metrics, setMetrics] = useState<DriverMetrics>(INITIAL_METRICS);
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_SETTINGS);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [isAudioReady, setIsAudioReady] = useState<boolean>(false);
  const [activeVoiceText, setActiveVoiceText] = useState<string | null>(null);
  
  // 2. Speed Telemetry
  const [currentSpeed, setCurrentSpeed] = useState<number>(62); // km/h
  const [useGpsSpeed, setUseGpsSpeed] = useState<boolean>(false);
  const [gpsSpeedAvailable, setGpsSpeedAvailable] = useState<boolean>(false);

  // 3. Automatic Brake System (AEB) State
  const [aebStatus, setAebStatus] = useState<AutomaticBrakeStatus>({
    enabled: true,
    state: "STANDBY",
    brakeForcePercent: 0,
    hydraulicPressureBar: 0,
    absActive: false,
    stoppingDistanceMeters: 28,
    obstacleDistanceMeters: 75.0,
    timeToCollisionSec: null,
    triggerReason: null,
    isAutoDecelerating: false,
  });

  // 4. GPS State
  const [location, setLocation] = useState<GpsLocation>({
    latitude: 37.7749,
    longitude: -122.4194,
    accuracy: 12,
    speed: null,
    heading: null,
    address: "Highway 101 N, San Francisco",
    isLocked: false,
  });

  // 5. Trip Stopwatch & Logs
  const [tripSeconds, setTripSeconds] = useState<number>(142);
  const [incidentLogs, setIncidentLogs] = useState<IncidentEvent[]>([]);

  // 6. Simulation & Driving Behavior State
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationMetrics, setSimulationMetrics] = useState<DriverMetrics | null>(null);
  const [currentPreset, setCurrentPreset] = useState<string | null>(null);
  const [drivingMode, setDrivingMode] = useState<DrivingBehaviorMode>("NORMAL");

  // 7. Emergency Autopilot Cockpit State
  const [isEmergencyCockpitTriggered, setIsEmergencyCockpitTriggered] = useState<boolean>(false);
  const [showEmergencyCockpit, setShowEmergencyCockpit] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<CockpitViewMode>("DRIVER_CAMERA");

  // 8. Modals
  const [isAccidentModalOpen, setIsAccidentModalOpen] = useState<boolean>(false);
  const [isContactsModalOpen, setIsContactsModalOpen] = useState<boolean>(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);

  // References to prevent duplicate alerts & timers
  const lastSeverityRef = useRef<AlertSeverity>("NORMAL");
  const lastOverspeedRef = useRef<boolean>(false);
  const lastIncidentTimeRef = useRef<number>(0);
  const lastHighRiskTriggerRef = useRef<boolean>(false);
  const obstacleSimIntervalRef = useRef<any>(null);
  const sleepBrakeTimerRef = useRef<any>(null);

  // Red side light 3-second auto burst timer state & refs
  const [beaconBurstRemainingMs, setBeaconBurstRemainingMs] = useState<number>(0);
  const beaconEndTimeRef = useRef<number>(0);

  // Trigger Red Side Light 3-Second Strobe Burst (blinks for 3 seconds then turns off)
  const triggerBeaconBurst = useCallback((durationMs: number = 3000) => {
    const targetEnd = Date.now() + durationMs;
    beaconEndTimeRef.current = Math.max(beaconEndTimeRef.current, targetEnd);
    setBeaconBurstRemainingMs(Math.max(0, beaconEndTimeRef.current - Date.now()));
  }, []);

  // 3-second Burst Countdown interval
  useEffect(() => {
    if (beaconBurstRemainingMs <= 0) return;
    const interval = setInterval(() => {
      const rem = Math.max(0, beaconEndTimeRef.current - Date.now());
      setBeaconBurstRemainingMs(rem);
      if (rem <= 0) {
        clearInterval(interval);
      }
    }, 80);
    return () => clearInterval(interval);
  }, [beaconBurstRemainingMs > 0]);

  // Log incident helper
  const logIncident = useCallback(
    (type: IncidentEvent["type"], severity: AlertSeverity, title: string, description: string) => {
      const now = Date.now();
      if (now - lastIncidentTimeRef.current < 1200 && severity !== "ACCIDENT") return;
      lastIncidentTimeRef.current = now;

      const newEvent: IncidentEvent = {
        id: `evt-${now}-${Math.random().toString(36).substr(2, 5)}`,
        timestamp: now,
        type,
        severity,
        title,
        description,
        speed: Math.round(currentSpeed),
        location: location.latitude ? { lat: location.latitude, lng: location.longitude || 0 } : undefined,
      };

      setIncidentLogs((prev) => [newEvent, ...prev.slice(0, 40)]);
    },
    [currentSpeed, location]
  );

  // Load saved contacts
  useEffect(() => {
    const loaded = EmergencyDispatchService.getContacts();
    setContacts(loaded);
  }, []);

  // Trip stopwatch timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTripSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Real-time Vehicle Deceleration & Brake Physics Loop (Every 80ms)
  useEffect(() => {
    const dtSeconds = 0.08;
    const interval = setInterval(() => {
      if (aebStatus.brakeForcePercent > 0 && currentSpeed > 0) {
        // Deceleration rate: up to 26 km/h per second at 100% hydraulic clamp
        const deceleration = (aebStatus.brakeForcePercent / 100) * 26 * dtSeconds;
        setCurrentSpeed((prev) => {
          const nextSpeed = Math.max(0, prev - deceleration);
          if (nextSpeed === 0 && aebStatus.brakeForcePercent > 40) {
            setAebStatus((s) => ({
              ...s,
              state: "EMERGENCY_STOP",
              absActive: false,
              isAutoDecelerating: false,
              triggerReason: s.triggerReason || "Vehicle brought to a complete safe stop",
            }));
          }
          return nextSpeed;
        });
      }
    }, 80);

    return () => clearInterval(interval);
  }, [aebStatus.brakeForcePercent, currentSpeed]);

  // GPS Geolocation Watcher
  useEffect(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, speed, heading } = pos.coords;
        setLocation({
          latitude,
          longitude,
          accuracy,
          speed,
          heading,
          address: "Live GPS Connected",
          isLocked: true,
        });

        if (speed !== null && speed >= 0) {
          setGpsSpeedAvailable(true);
          if (useGpsSpeed) {
            setCurrentSpeed(Math.round(speed * 3.6)); // m/s to km/h
          }
        }
      },
      (err) => {
        console.warn("GPS watch position error:", err);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [useGpsSpeed]);

  // Physical Shock / Sudden Impact (Accelerometer) listener
  useEffect(() => {
    const handleDeviceMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const gMagnitude = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2) / 9.8;
      // If G-Force spike > 3.8G, trigger accident SOS
      if (gMagnitude > 3.8 && !isAccidentModalOpen) {
        handleTriggerAccident("Sudden High-G Impact Detected by Device Sensor");
      }
    };

    window.addEventListener("devicemotion", handleDeviceMotion);
    return () => window.removeEventListener("devicemotion", handleDeviceMotion);
  }, [isAccidentModalOpen]);

  // Global audio context unlock on any interaction & voice toast subscription
  useEffect(() => {
    const unlockAudio = () => {
      audioAlertService.initAudioContext();
      setIsAudioReady(true);
    };

    window.addEventListener("click", unlockAudio);
    window.addEventListener("touchstart", unlockAudio);
    window.addEventListener("keydown", unlockAudio);

    const unsubscribe = audioAlertService.subscribeVoice((message, isPlaying) => {
      if (isPlaying) {
        setActiveVoiceText(message);
      } else {
        setTimeout(() => {
          setActiveVoiceText((prev) => (prev === message ? null : prev));
        }, 1500);
      }
    });

    return () => {
      window.removeEventListener("click", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      unsubscribe();
    };
  }, []);

  // Sleep Fatigue Auto-Brake Coordinator
  useEffect(() => {
    const isCriticalSleep =
      (metrics.eyesClosed && metrics.eyeClosureDurationMs >= 2200) ||
      (metrics.headDirection === "DOWN_DROWSY" && metrics.alertSeverity === "CRITICAL" && metrics.eyeClosureDurationMs >= 1800);

    if (isCriticalSleep && settings.autoBrakeEnabled && settings.autoBrakeOnSleep && currentSpeed > 10) {
      if (!sleepBrakeTimerRef.current && aebStatus.state === "STANDBY") {
        // Stage 1: Wake-up brake jolt pulse (Low mechanical jerk)
        audioAlertService.playBrakeJoltSound();
        setAebStatus((s) => ({
          ...s,
          state: "BRAKE_PREFILL",
          brakeForcePercent: 35,
          hydraulicPressureBar: 55,
          triggerReason: "Sleep Detected: Autonomous Wake-up Brake Jolt",
          isAutoDecelerating: true,
        }));

        // Stage 2: After 1.2s, if driver still asleep, engage full AEB deceleration
        sleepBrakeTimerRef.current = setTimeout(() => {
          audioAlertService.playEmergencyBrakeScreech();
          audioAlertService.speak("Autonomous Emergency Braking engaged: Driver asleep. Stopping vehicle safely.", "CRITICAL", true);
          logIncident("AUTO_BRAKE", "CRITICAL", "AEB Sleep Auto-Stop Engaged", "Driver unresponsive for > 2.5s. Autonomous emergency brakes clamped.");

          setAebStatus((s) => ({
            ...s,
            state: "AUTO_BRAKING",
            brakeForcePercent: 100,
            hydraulicPressureBar: 165,
            absActive: true,
            triggerReason: "AEB ACTIVE: Bringing vehicle to safe halt",
            isAutoDecelerating: true,
          }));
        }, 1200);
      }
    } else {
      if (sleepBrakeTimerRef.current && metrics.alertSeverity === "NORMAL") {
        clearTimeout(sleepBrakeTimerRef.current);
        sleepBrakeTimerRef.current = null;
      }
    }

    return () => {
      if (sleepBrakeTimerRef.current) {
        clearTimeout(sleepBrakeTimerRef.current);
        sleepBrakeTimerRef.current = null;
      }
    };
  }, [metrics.eyesClosed, metrics.eyeClosureDurationMs, metrics.headDirection, metrics.alertSeverity, settings.autoBrakeEnabled, settings.autoBrakeOnSleep, currentSpeed, aebStatus.state, logIncident]);

  // Audio Voice & Horn Alert Coordinator
  useEffect(() => {
    const isDriverAsleep =
      (metrics.eyesClosed && metrics.eyeClosureDurationMs >= 900) ||
      metrics.alertSeverity === "CRITICAL" ||
      (metrics.headDirection === "DOWN_DROWSY" && metrics.alertSeverity === "CRITICAL");

    let sleepHornInterval: any = null;

    if (isDriverAsleep) {
      if (lastSeverityRef.current !== "CRITICAL") {
        logIncident("EYES_CLOSED", "CRITICAL", "Critical Driver Sleep Alarm", metrics.alertReason);
        
        // Sound 5-second continuous urgent horn blasts and emergency voice message
        if (settings.soundEnabled || settings.voiceAlertsEnabled) {
          audioAlertService.play5SecondHornAlert(
            settings.alarmVolume,
            "WAKE UP! Wake up! Driver is falling asleep! Open your eyes and focus on the road!"
          );
        }
      }

      // Continuous pulse every 1.5s if driver remains asleep past initial trigger
      sleepHornInterval = setInterval(() => {
        if (settings.soundEnabled) {
          audioAlertService.playHornPulse(0.45, settings.alarmVolume);
        }
        if (settings.voiceAlertsEnabled) {
          audioAlertService.speak("WAKE UP! Eyes on the road!", "CRITICAL");
        }
      }, 1500);

    } else if (metrics.alertSeverity === "WARNING" && lastSeverityRef.current === "NORMAL") {
      logIncident(
        metrics.eyesClosed ? "EYES_CLOSED" : metrics.isYawning ? "YAWNING" : "HEAD_DISTRACTION",
        "WARNING",
        "Vigilance Warning",
        metrics.alertReason
      );

      if (settings.soundEnabled) {
        if (metrics.eyesClosed) {
          audioAlertService.playHornPulse(0.3, settings.alarmVolume * 0.8);
        } else {
          audioAlertService.playClusterChime();
        }
      }
      if (settings.voiceAlertsEnabled) {
        audioAlertService.speak(metrics.alertReason, "WARNING");
      }
    } else if (metrics.alertSeverity === "NORMAL" && lastSeverityRef.current !== "NORMAL") {
      audioAlertService.stopSiren();
    }

    lastSeverityRef.current = metrics.alertSeverity;

    return () => {
      if (sleepHornInterval) clearInterval(sleepHornInterval);
    };
  }, [
    metrics.alertSeverity,
    metrics.alertReason,
    metrics.eyesClosed,
    metrics.eyeClosureDurationMs,
    metrics.headDirection,
    metrics.isYawning,
    settings,
    logIncident,
  ]);

  // Derived checks
  const isOverSpeed = currentSpeed > settings.speedLimitKmh;
  const isBrakingActive = aebStatus.brakeForcePercent > 0;

  // Overspeed voice alert
  useEffect(() => {
    if (isOverSpeed && !lastOverspeedRef.current) {
      logIncident("HIGH_SPEED", "WARNING", "High Speed Detected", `Vehicle speed exceeded limit at ${Math.round(currentSpeed)} km/h`);
      if (settings.voiceAlertsEnabled) {
        audioAlertService.speak(`Warning: High speed detected, ${Math.round(currentSpeed)} kilometers per hour. Please reduce speed!`, "WARNING");
      }
      if (settings.soundEnabled) {
        audioAlertService.playBeep(920, 250);
      }
    }
    lastOverspeedRef.current = isOverSpeed;
  }, [isOverSpeed, currentSpeed, settings, logIncident]);

  // High-Risk situation & Improper Driving computation
  const isImpairedDriving = drivingMode === "DRINK_AND_DRIVE" || drivingMode === "AGGRESSIVE_SWERVE";

  const isImproperDriving =
    isImpairedDriving ||
    drivingMode === "LANE_DRIFT" ||
    drivingMode === "SPEEDING" ||
    metrics.alertSeverity === "CRITICAL" ||
    (metrics.alertSeverity === "WARNING" && (metrics.eyesClosed || metrics.headDirection !== "FORWARD" || metrics.isYawning)) ||
    isOverSpeed ||
    isBrakingActive ||
    isAccidentModalOpen;

  // Whenever the driver drinks or starts improper driving, trigger the 3-second red light burst and then turn off
  useEffect(() => {
    if (isImproperDriving) {
      if (!lastHighRiskTriggerRef.current) {
        triggerBeaconBurst(3000);
      }
    }
    lastHighRiskTriggerRef.current = isImproperDriving;
  }, [isImproperDriving, triggerBeaconBurst]);

  // Exterior Red Side Light is active strictly during the 3-second timed burst window
  const isExteriorBeaconActive = settings.v2vExteriorLightEnabled && beaconBurstRemainingMs > 0;

  // Overall Severity
  const effectiveSeverity: AlertSeverity = isAccidentModalOpen
    ? "ACCIDENT"
    : metrics.alertSeverity === "CRITICAL" || aebStatus.state === "AUTO_BRAKING" || isImpairedDriving
    ? "CRITICAL"
    : isOverSpeed || metrics.alertSeverity === "WARNING" || aebStatus.state === "COLLISION_WARNING" || drivingMode === "LANE_DRIFT"
    ? "WARNING"
    : "NORMAL";

  const effectiveReason = aebStatus.triggerReason
    ? aebStatus.triggerReason
    : isImpairedDriving
    ? "🚨 RED HAZARD: Drink & Drive / Erratic Road Swerving Detected!"
    : isOverSpeed
    ? `Speed limit exceeded (${Math.round(currentSpeed)} / ${settings.speedLimitKmh} km/h)`
    : metrics.alertReason;

  // Manual Brake Pedal Application
  const handleApplyManualBrake = (forcePercent: number) => {
    audioAlertService.playEmergencyBrakeScreech(0.6);
    setAebStatus((s) => ({
      ...s,
      state: forcePercent > 60 ? "AUTO_BRAKING" : "BRAKE_PREFILL",
      brakeForcePercent: forcePercent,
      hydraulicPressureBar: (forcePercent / 100) * 160,
      absActive: forcePercent > 70,
      triggerReason: "Manual Brake Pedal Applied by Driver",
      isAutoDecelerating: true,
    }));
  };

  const handleReleaseBrake = () => {
    audioAlertService.playBrakeReleaseSound();
    setAebStatus((s) => ({
      ...s,
      state: "STANDBY",
      brakeForcePercent: 0,
      hydraulicPressureBar: 0,
      absActive: false,
      isAutoDecelerating: false,
      triggerReason: null,
    }));
  };

  // Simulate Forward Obstacle Collision (AEB Radar Activation)
  const handleTriggerObstacleSimulation = () => {
    if (obstacleSimIntervalRef.current) {
      clearInterval(obstacleSimIntervalRef.current);
    }

    if (currentSpeed < 30) {
      setCurrentSpeed(65);
    }

    let dist = 70.0;
    setAebStatus((s) => ({
      ...s,
      state: "COLLISION_WARNING",
      obstacleDistanceMeters: dist,
      timeToCollisionSec: (dist / (65 / 3.6)),
      triggerReason: "Obstacle Detected Ahead: Approaching Hazard",
    }));

    audioAlertService.playCollisionWarningBeep();
    audioAlertService.speak("FORWARD COLLISION WARNING: Vehicle detected ahead! Decelerating!", "CRITICAL", true);

    obstacleSimIntervalRef.current = setInterval(() => {
      dist -= 6.5;
      const ttc = Math.max(0.2, dist / (Math.max(15, currentSpeed) / 3.6));

      if (dist <= 18) {
        // Stage 3: Autonomous Emergency Braking (AEB) Full Clamp
        audioAlertService.playEmergencyBrakeScreech();
        setAebStatus((s) => ({
          ...s,
          state: "AUTO_BRAKING",
          obstacleDistanceMeters: Math.max(3.8, dist),
          timeToCollisionSec: ttc,
          brakeForcePercent: 100,
          hydraulicPressureBar: 175,
          absActive: true,
          triggerReason: "AEB ACTIVE: Full Emergency Hydraulic Clamping to Avoid Crash",
          isAutoDecelerating: true,
        }));
        logIncident("AUTO_BRAKE", "CRITICAL", "Autonomous Emergency Brake (AEB) Triggered", "Radar proximity < 18m. Automatic braking avoided forward collision.");
      } else if (dist <= 38) {
        // Stage 2: Brake Pre-fill
        audioAlertService.playCollisionWarningBeep(0.7);
        setAebStatus((s) => ({
          ...s,
          state: "BRAKE_PREFILL",
          obstacleDistanceMeters: dist,
          timeToCollisionSec: ttc,
          brakeForcePercent: 40,
          hydraulicPressureBar: 65,
          triggerReason: "Radar Pre-Charge: Calipers Pre-Filled for Rapid Braking",
          isAutoDecelerating: true,
        }));
      } else {
        setAebStatus((s) => ({
          ...s,
          state: "COLLISION_WARNING",
          obstacleDistanceMeters: dist,
          timeToCollisionSec: ttc,
        }));
      }

      if (dist <= 3.8 || currentSpeed <= 0) {
        clearInterval(obstacleSimIntervalRef.current);
        obstacleSimIntervalRef.current = null;
      }
    }, 280);
  };

  // Simulate Sleep Auto-Brake Sequence
  const handleTriggerSleepBrakeSimulation = () => {
    handleSelectPreset("CRITICAL_SLEEP", null);
  };

  // Accelerate & Reset to Cruising Speed
  const handleResetCruisingSpeed = () => {
    if (obstacleSimIntervalRef.current) {
      clearInterval(obstacleSimIntervalRef.current);
      obstacleSimIntervalRef.current = null;
    }
    audioAlertService.playBrakeReleaseSound();
    setCurrentSpeed(65);
    setAebStatus({
      enabled: true,
      state: "STANDBY",
      brakeForcePercent: 0,
      hydraulicPressureBar: 0,
      absActive: false,
      stoppingDistanceMeters: 26,
      obstacleDistanceMeters: 75.0,
      timeToCollisionSec: null,
      triggerReason: null,
      isAutoDecelerating: false,
    });
    audioAlertService.speak("Brakes released. Cruising speed restored to 65 kilometers per hour.", "NORMAL", true);
  };

  // Trigger Accident / Impact
  const handleTriggerAccident = (reason = "Collision / Sudden Vehicle Impact Detected") => {
    triggerBeaconBurst(3000);
    logIncident("ACCIDENT_SOS", "ACCIDENT", "Emergency Accident SOS Triggered", reason);
    setIsAccidentModalOpen(true);
  };

  // Metrics update callback from LiveCameraView
  const handleMetricsUpdate = (newMetrics: DriverMetrics) => {
    setMetrics(newMetrics);
  };

  // Test Horn & Voice Message function
  const handleTestHornAndVoice = () => {
    audioAlertService.triggerSleepWakeUpAlert("WAKE UP! Test alert: Driver sleep horn and voice message active!");
  };

  // Driving Mode Change handler
  const handleDrivingModeChange = (newMode: DrivingBehaviorMode) => {
    setDrivingMode(newMode);
    if (newMode === "DRINK_AND_DRIVE" || newMode === "AGGRESSIVE_SWERVE") {
      triggerBeaconBurst(3000);
      audioAlertService.play5SecondHornAlert(
        settings.alarmVolume,
        "RED ALERT: Erratic driving and severe lane deviation detected! Drink and drive hazard! Pull over immediately!"
      );
      logIncident(
        newMode === "DRINK_AND_DRIVE" ? "DRINK_AND_DRIVE" : "LANE_DEPARTURE",
        "CRITICAL",
        newMode === "DRINK_AND_DRIVE" ? "Drink & Drive Swerve Detected" : "Severe Road Swerve Active",
        "Lateral lane weaving exceeds 2.2m with erratic yaw oscillation."
      );
    } else if (newMode === "LANE_DRIFT" || newMode === "SPEEDING") {
      triggerBeaconBurst(3000);
      audioAlertService.playDoubleHornBlast(settings.alarmVolume * 0.7);
      audioAlertService.speak("Warning: Unintentional lane departure detected. Return to lane center.", "WARNING");
      logIncident("LANE_DEPARTURE", "WARNING", "Lane Departure Warning", "Vehicle crossing lane demarcation line without indicator.");
    } else if (newMode === "NORMAL") {
      audioAlertService.stopSiren();
      audioAlertService.speak("Driving stability normalized. Vehicle centered in lane.", "NORMAL", true);
    }
  };

  // Impairment triggered callback from 3D road physics
  const handleImpairmentTriggered = (reason: string) => {
    triggerBeaconBurst(3000);
    logIncident("DRINK_AND_DRIVE", "CRITICAL", "Impaired Driving Alert", reason);
    if (settings.voiceAlertsEnabled) {
      audioAlertService.speak("RED LIGHT WARNING: " + reason, "CRITICAL", true);
    }
  };

  // Simulation Preset Handler
  const handleSelectPreset = (presetName: string, presetMetrics: DriverMetrics | null) => {
    setIsSimulating(true);
    setCurrentPreset(presetName);

    if (presetName === "DRINK_AND_DRIVE") {
      setDrivingMode("DRINK_AND_DRIVE");
    } else if (presetName === "CRITICAL_SLEEP") {
      setDrivingMode("LANE_DRIFT");
    } else if (presetName === "NORMAL") {
      setDrivingMode("NORMAL");
    }

    let effectiveMetrics = presetMetrics;
    if (!effectiveMetrics) {
      if (presetName === "DRINK_AND_DRIVE") {
        effectiveMetrics = {
          faceDetected: true,
          leftEar: 0.18,
          rightEar: 0.17,
          avgEar: 0.175,
          eyesClosed: false,
          eyeClosureDurationMs: 0,
          maxEyeClosureThresholdMs: 1200,
          criticalEyeClosureThresholdMs: 2500,
          headPitch: -12,
          headYaw: 16,
          headRoll: 18,
          headDirection: "DOWN_DROWSY",
          mouthAspectRatio: 0.35,
          isYawning: false,
          attentivenessScore: 18,
          alertSeverity: "CRITICAL",
          alertReason: "🚨 RED HAZARD: Drink & Drive / Erratic Swerving Detected! Pull over immediately!",
        };
      } else if (presetName === "DROWSY_SLEEP" || presetName === "EYES_CLOSED_DROWSY") {
        effectiveMetrics = {
          faceDetected: true,
          leftEar: 0.08,
          rightEar: 0.08,
          avgEar: 0.08,
          eyesClosed: true,
          eyeClosureDurationMs: 1600,
          maxEyeClosureThresholdMs: 900,
          criticalEyeClosureThresholdMs: 1800,
          headPitch: -12,
          headYaw: 0,
          headRoll: 0,
          headDirection: "FORWARD",
          mouthAspectRatio: 0.2,
          isYawning: false,
          attentivenessScore: 28,
          alertSeverity: "CRITICAL",
          alertReason: "CRITICAL SLEEP WARNING: Eyes closed! Wake up!",
        };
      } else if (presetName === "CRITICAL_SLEEP") {
        effectiveMetrics = {
          faceDetected: true,
          leftEar: 0.05,
          rightEar: 0.04,
          avgEar: 0.045,
          eyesClosed: true,
          eyeClosureDurationMs: 3200,
          maxEyeClosureThresholdMs: 900,
          criticalEyeClosureThresholdMs: 1800,
          headPitch: -28,
          headYaw: 0,
          headRoll: -6,
          headDirection: "DOWN_DROWSY",
          mouthAspectRatio: 0.2,
          isYawning: false,
          attentivenessScore: 8,
          alertSeverity: "CRITICAL",
          alertReason: "CRITICAL SLEEP: Driver unresponsive! Engaging AEB Auto-Brake!",
        };
      } else if (presetName === "YAWNING") {
        effectiveMetrics = {
          faceDetected: true,
          leftEar: 0.24,
          rightEar: 0.24,
          avgEar: 0.24,
          eyesClosed: false,
          eyeClosureDurationMs: 0,
          maxEyeClosureThresholdMs: 900,
          criticalEyeClosureThresholdMs: 1800,
          headPitch: 0,
          headYaw: 0,
          headRoll: 0,
          headDirection: "FORWARD",
          mouthAspectRatio: 0.72,
          isYawning: true,
          attentivenessScore: 60,
          alertSeverity: "WARNING",
          alertReason: "Frequent yawning detected. Fatigue advisory.",
        };
      } else {
        effectiveMetrics = INITIAL_METRICS;
      }
    }

    if (presetName === "DRINK_AND_DRIVE") {
      audioAlertService.play5SecondHornAlert(
        settings.alarmVolume,
        "RED ALERT: Drink and Drive erratic swerving detected. Pull over safely!"
      );
      logIncident("DRINK_AND_DRIVE", "CRITICAL", "Drink & Drive Detected", "Erratic steering, excessive head tilt, and severe lane swerving on road.");
    }

    setSimulationMetrics(effectiveMetrics);
    setMetrics(effectiveMetrics);
  };

  const handleResetNormal = () => {
    setIsSimulating(false);
    setCurrentPreset(null);
    setDrivingMode("NORMAL");
    setSimulationMetrics(null);
    setMetrics(INITIAL_METRICS);
    audioAlertService.stopSiren();
    audioAlertService.speak("Simulation reset. Live driver monitoring and road tracking restored.", "NORMAL", true);
  };

  return (
    <div className={`min-h-screen ${settings.darkMode ? "bg-zinc-950 text-zinc-100" : "bg-zinc-100 text-zinc-900"} flex flex-col font-sans selection:bg-red-500/30 selection:text-red-200 transition-colors`}>
      
      {/* 1. Cockpit Header Bar */}
      <CockpitHeader
        severity={effectiveSeverity}
        alertReason={effectiveReason}
        isNightMode={settings.darkMode}
        onToggleNightMode={() => setSettings((s) => ({ ...s, darkMode: !s.darkMode }))}
        voiceEnabled={settings.voiceAlertsEnabled}
        onToggleVoice={() => setSettings((s) => ({ ...s, voiceAlertsEnabled: !s.voiceAlertsEnabled }))}
        onOpenContacts={() => setIsContactsModalOpen(true)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onTriggerSos={() => handleTriggerAccident("Manual Emergency SOS Activated")}
        onTestHornAndVoice={handleTestHornAndVoice}
        gpsLocked={location.isLocked}
        tripSeconds={tripSeconds}
        isExteriorBeaconActive={isExteriorBeaconActive}
        beaconBurstRemainingMs={beaconBurstRemainingMs}
        onTriggerBeaconBurst={triggerBeaconBurst}
        aebBraking={isBrakingActive}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 flex flex-col justify-center">
        
        {/* VIEW 1: DRIVER CAMERA & 3D ROAD VEHICLE VIEW (SIDE BY SIDE) */}
        {viewMode === "DRIVER_CAMERA" ? (
          <div className="w-full flex flex-col items-center justify-center space-y-4">
            
            {/* Top Red Indicator / Alert Status Bar for Drink & Drive & Severity */}
            {isImpairedDriving && (
              <div className="w-full max-w-7xl px-4 py-2.5 rounded-2xl bg-red-950/90 border-2 border-red-500 shadow-2xl flex items-center justify-between text-white animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-red-600 shadow-lg shadow-red-900 animate-bounce">
                    <Wine className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="font-telemetry font-black text-sm tracking-wider text-red-200">
                      🚨 RED HAZARD ALERT: DRINK & DRIVE / ERRATIC ROAD WEAVING DETECTED!
                    </div>
                    <div className="text-xs text-red-300">
                      3D Road Vehicle Physics & Camera AI tracking severe lateral deviation. Pull over immediately!
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-red-600 text-white font-mono font-black text-xs animate-ping">
                    RED LIGHT
                  </span>
                  <button
                    onClick={() => handleDrivingModeChange("NORMAL")}
                    className="btn-shine-gold px-3.5 py-1.5 rounded-xl text-black text-xs font-black transition-all shadow-md active:scale-95"
                  >
                    <span className="text-shine-black-emboss">Reset Normal</span>
                  </button>
                </div>
              </div>
            )}

            {/* Dual Grid: Driver Camera on Left + 3D Vehicle Road Model on Right (Side of Camera) */}
            <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              
              {/* Left Column: Live Focus Driver Eye Camera with HUD */}
              <div className="w-full h-full min-h-[480px] flex flex-col">
                <LiveCameraView
                  onMetricsUpdate={handleMetricsUpdate}
                  isSimulating={isSimulating}
                  simulationMetrics={simulationMetrics}
                  debugLandmarks={settings.debugLandmarks}
                  isDriverOnlyMode={true}
                  currentSpeed={currentSpeed}
                  speedLimit={settings.speedLimitKmh}
                  isOverSpeed={isOverSpeed}
                  severity={effectiveSeverity}
                  alertReason={effectiveReason}
                  isExteriorBeaconActive={isExteriorBeaconActive}
                  onToggleViewMode={() => setViewMode("DASHBOARD")}
                  onTriggerSos={() => handleTriggerAccident("Driver Camera SOS Activated")}
                  onTestHornAndVoice={handleTestHornAndVoice}
                  onSelectPreset={handleSelectPreset}
                  onResetNormal={handleResetNormal}
                  currentPreset={currentPreset}
                />
              </div>

              {/* Right Column: 3D Model of the Vehicle on Road (At the side of the camera) */}
              <div className="w-full h-full min-h-[480px] flex flex-col">
                <Vehicle3dRoadView
                  currentSpeed={currentSpeed}
                  alertSeverity={effectiveSeverity}
                  driverMetrics={metrics}
                  isExteriorBeaconActive={isExteriorBeaconActive}
                  drivingMode={drivingMode}
                  onChangeDrivingMode={handleDrivingModeChange}
                  onImpairmentTriggered={handleImpairmentTriggered}
                  compact={false}
                />
              </div>

            </div>

            {/* Subtle bottom info bar & Quick Controls */}
            <div className="w-full max-w-7xl flex items-center justify-between px-4 py-2.5 rounded-2xl bg-zinc-900/80 border border-amber-500/30 text-xs text-zinc-400 flex-wrap gap-2 shadow-lg">
              <div className="flex items-center gap-2.5 font-mono">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="font-semibold text-zinc-200">AI Vigilance & 3D Road Telemetry Active</span>
                <span className="hidden sm:inline text-zinc-600">|</span>
                <span className="hidden sm:inline">Mode: <strong className={isImpairedDriving ? "text-red-400" : "text-amber-300"}>{drivingMode}</strong></span>
                <span className="hidden sm:inline text-zinc-600">|</span>
                <span className="hidden sm:inline">EAR: {metrics.avgEar}</span>
                <span className="hidden sm:inline text-zinc-600">|</span>
                <span className="hidden sm:inline">AEB: {aebStatus.state}</span>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  id="btn-quick-red-side-light"
                  onClick={() => setViewMode("RED_SIDE_LIGHT")}
                  className="btn-shine-gold px-3 py-1.5 rounded-xl text-black text-xs font-black transition-all flex items-center gap-1.5 shadow-md active:scale-95"
                >
                  <Radio className="w-3.5 h-3.5 text-black" />
                  <span className="text-shine-black-emboss">Red Side Light View</span>
                </button>

                <button
                  id="btn-quick-drink-test"
                  onClick={() => handleDrivingModeChange(isImpairedDriving ? "NORMAL" : "DRINK_AND_DRIVE")}
                  className="btn-shine-gold px-3 py-1.5 rounded-xl text-black text-xs font-black transition-all flex items-center gap-1.5 shadow-md active:scale-95"
                >
                  <Wine className="w-3.5 h-3.5 text-black" />
                  <span className="text-shine-black-emboss">{isImpairedDriving ? "Stop Drink & Drive" : "Simulate Drink & Drive"}</span>
                </button>

                <button
                  id="btn-quick-test-obstacle"
                  onClick={handleTriggerObstacleSimulation}
                  className="btn-shine-gold-outline px-3 py-1.5 rounded-xl text-amber-200 text-xs font-black transition-all flex items-center gap-1 active:scale-95"
                >
                  <Disc className="w-3 h-3 text-amber-400" />
                  <span>Test AEB Brake</span>
                </button>

                <button
                  onClick={() => setViewMode("DASHBOARD")}
                  className="btn-shine-gold px-3 py-1.5 rounded-xl text-black text-xs font-black shadow-md flex items-center gap-1 active:scale-95"
                >
                  <span className="text-shine-black-emboss">Dashboard →</span>
                </button>
              </div>
            </div>

          </div>
        ) : viewMode === "RED_SIDE_LIGHT" ? (
          /* VIEW 2: SEPARATED EXTERIOR RED SIDE LIGHT MODULE */
          <SeparatedRedSideLightView
            severity={effectiveSeverity}
            isBeaconActive={isExteriorBeaconActive}
            beaconRemainingMs={beaconBurstRemainingMs}
            onTriggerBurst={triggerBeaconBurst}
            alertReason={effectiveReason}
            driverMetrics={metrics}
            drivingMode={drivingMode}
            onBackToDashboard={() => setViewMode("DASHBOARD")}
            onTestHornAndVoice={handleTestHornAndVoice}
          />
        ) : (
          /* VIEW 3: MULTI-MODULE COCKPIT DASHBOARD */
          <div className="w-full space-y-4">
            
            {/* Interactive Scenario Simulator Bar */}
            <SimulationControls
              isSimulating={isSimulating}
              onSelectPreset={handleSelectPreset}
              onTriggerAccident={() => handleTriggerAccident("Manual Simulated Crash Test")}
              onResetNormal={handleResetNormal}
              onTestHornAndVoice={handleTestHornAndVoice}
              onTriggerEmergencyAssist={() => {
                setShowEmergencyCockpit(true);
                setIsEmergencyCockpitTriggered(true);
              }}
              currentPreset={currentPreset}
            />

            {/* Volkswagen Emergency Assist Autopilot Virtual Cockpit */}
            {showEmergencyCockpit && (
              <EmergencyAssistCockpit
                location={location}
                primaryContact={contacts.find((c) => c.isPrimary) || contacts[0]}
                isTriggeredByFatigue={isEmergencyCockpitTriggered || (metrics.alertSeverity === "CRITICAL" && metrics.eyeClosureDurationMs > 2800)}
                onEmergencyResolved={() => {
                  setIsEmergencyCockpitTriggered(false);
                }}
                onDispatchSms={() => {
                  handleTriggerAccident("Emergency Assist Autopilot SOS Transmitted");
                }}
              />
            )}

            {/* Dedicated Automatic Brake System (AEB) Module */}
            <AutomaticBrakeSystem
              aebStatus={aebStatus}
              currentSpeed={currentSpeed}
              onApplyManualBrake={handleApplyManualBrake}
              onReleaseBrake={handleReleaseBrake}
              onTriggerObstacleSimulation={handleTriggerObstacleSimulation}
              onTriggerSleepBrakeSimulation={handleTriggerSleepBrakeSimulation}
              onResetCruisingSpeed={handleResetCruisingSpeed}
              onToggleAebEnabled={() => setSettings((s) => ({ ...s, autoBrakeEnabled: !s.autoBrakeEnabled }))}
              onToggleSleepBrake={() => setSettings((s) => ({ ...s, autoBrakeOnSleep: !s.autoBrakeOnSleep }))}
              autoBrakeEnabled={settings.autoBrakeEnabled}
              autoBrakeOnSleep={settings.autoBrakeOnSleep}
            />

            {/* Primary Telemetry Dashboard Grid (Split Camera + 3D Vehicle Road Model) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              
              {/* Left Column: Live Camera AI Vision HUD & GPS (5 Cols on large screens) */}
              <div className="lg:col-span-5 flex flex-col space-y-3">
                <LiveCameraView
                  onMetricsUpdate={handleMetricsUpdate}
                  isSimulating={isSimulating}
                  simulationMetrics={simulationMetrics}
                  debugLandmarks={settings.debugLandmarks}
                  isDriverOnlyMode={false}
                  currentSpeed={currentSpeed}
                  speedLimit={settings.speedLimitKmh}
                  isOverSpeed={isOverSpeed}
                  severity={effectiveSeverity}
                  alertReason={effectiveReason}
                  isExteriorBeaconActive={isExteriorBeaconActive}
                  onToggleViewMode={() => setViewMode("DRIVER_CAMERA")}
                  onTestHornAndVoice={handleTestHornAndVoice}
                />

                {/* Quick GPS & Device Telemetry Bar */}
                <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                    <span className="text-zinc-400 font-mono">
                      GPS: {location.latitude ? `${location.latitude.toFixed(4)}, ${location.longitude?.toFixed(4)}` : "Acquiring Fix..."}
                    </span>
                  </div>
                  <span className="text-zinc-400 font-mono text-[11px]">
                    ACC: ±{location.accuracy ? Math.round(location.accuracy) : 12}m
                  </span>
                </div>
              </div>

              {/* Right Column: 3D Vehicle Road Model + Attentiveness & Speedometer (7 Cols) */}
              <div className="lg:col-span-7 flex flex-col space-y-4">
                
                {/* 3D Road Vehicle Simulation at side of dashboard */}
                <div className="w-full h-[320px] rounded-2xl overflow-hidden border border-zinc-800 shadow-xl">
                  <Vehicle3dRoadView
                    currentSpeed={currentSpeed}
                    alertSeverity={effectiveSeverity}
                    driverMetrics={metrics}
                    isExteriorBeaconActive={isExteriorBeaconActive}
                    drivingMode={drivingMode}
                    onChangeDrivingMode={handleDrivingModeChange}
                    onImpairmentTriggered={handleImpairmentTriggered}
                    compact={true}
                  />
                </div>

                {/* Attentiveness, Eye Closure Duration, & Head Pose Panel */}
                <AttentivenessPanel metrics={metrics} />

                {/* Bottom Row: Speedometer + Separated Red Side Light Status / Quick Launcher */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* Speedometer Gauge with Over-Speed & Active Brake Force detection */}
                  <SpeedometerGauge
                    currentSpeed={currentSpeed}
                    speedLimit={settings.speedLimitKmh}
                    isOverSpeed={isOverSpeed}
                    onSpeedChange={(newSpeed) => setCurrentSpeed(newSpeed)}
                    onSpeedLimitChange={(newLimit) => setSettings((s) => ({ ...s, speedLimitKmh: newLimit }))}
                    useGpsSpeed={useGpsSpeed}
                    onToggleGpsSpeed={() => setUseGpsSpeed(!useGpsSpeed)}
                    gpsSpeedAvailable={gpsSpeedAvailable}
                    aebBraking={isBrakingActive}
                    brakeForce={aebStatus.brakeForcePercent}
                  />

                  {/* Separated Red Side Light Station Card (Direct Launch to dedicated full view) */}
                  <div className={`p-4 rounded-2xl border flex flex-col justify-between transition-all ${
                    isExteriorBeaconActive
                      ? "bg-red-950/50 border-red-500 shadow-xl ring-1 ring-red-500/40"
                      : "bg-zinc-900/80 border-amber-500/30"
                  }`}>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`p-2 rounded-xl border ${
                            isExteriorBeaconActive
                              ? "bg-red-600 text-white border-red-400 animate-pulse"
                              : "bg-zinc-800 border-zinc-700 text-amber-300"
                          }`}>
                            <Radio className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-[10px] font-mono tracking-wider text-amber-300 block">SEPARATED EXTERIOR SYSTEM</span>
                            <span className="text-xs font-bold text-white flex items-center gap-1.5">
                              Red Side Warning Light
                              {isExteriorBeaconActive && <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />}
                            </span>
                          </div>
                        </div>
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                          isExteriorBeaconActive ? "bg-red-500/30 text-red-300 border border-red-500/50 animate-pulse" : "bg-zinc-800 text-zinc-400"
                        }`}>
                          {isExteriorBeaconActive 
                            ? `BLINKING (${beaconBurstRemainingMs > 0 ? (beaconBurstRemainingMs / 1000).toFixed(1) : "3.0"}s)` 
                            : "STANDBY (3s AUTO)"}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-400 mt-2">
                        {isExteriorBeaconActive
                          ? `Exterior side strobes are flashing for 3 seconds (${beaconBurstRemainingMs > 0 ? (beaconBurstRemainingMs / 1000).toFixed(1) : "3.0"}s left) to warn adjacent traffic, then turns OFF automatically.`
                          : "Separated module with 3-second auto-off timer on drink/hazard detection, dual-side strobe banks, and window mount."}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setViewMode("RED_SIDE_LIGHT")}
                        className="btn-shine-gold w-full py-2 rounded-xl text-black text-xs font-black flex items-center justify-center gap-1.5 shadow-md active:scale-95"
                      >
                        <Radio className="w-3.5 h-3.5 text-black" />
                        <span className="text-shine-black-emboss">Open Separated Red Side Light View →</span>
                      </button>
                    </div>
                  </div>

                </div>

              </div>

            </div>

            {/* Trip Safety Incident Log */}
            <TripIncidentLog
              events={incidentLogs}
              onClearEvents={() => setIncidentLogs([])}
              tripDurationMinutes={tripSeconds / 60}
              averageSpeed={currentSpeed}
            />

          </div>
        )}

      </main>

      {/* Modals & Drawers */}
      
      {/* Accident / Collision Detection Modal with 10s Countdown & SMS */}
      <AccidentDetectionModal
        isOpen={isAccidentModalOpen}
        onClose={() => setIsAccidentModalOpen(false)}
        location={location}
        speed={currentSpeed}
        contacts={contacts}
      />

      {/* Emergency Contacts Manager */}
      <EmergencyContactsManager
        isOpen={isContactsModalOpen}
        onClose={() => setIsContactsModalOpen(false)}
        contacts={contacts}
        onUpdateContacts={(updated) => setContacts(updated)}
      />

      {/* System Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        settings={settings}
        onUpdateSettings={(newSettings) => setSettings(newSettings)}
      />

    </div>
  );
}
