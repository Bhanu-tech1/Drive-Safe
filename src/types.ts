export type AlertSeverity = "NORMAL" | "WARNING" | "CRITICAL" | "ACCIDENT";

export type HeadDirection = "FORWARD" | "DOWN_DROWSY" | "LEFT_DISTRACTED" | "RIGHT_DISTRACTED" | "UP";

export type EyeState = "OPEN" | "BLINK" | "CLOSED" | "MICRO_SLEEP" | "SLEEP";

export type AebState = "STANDBY" | "COLLISION_WARNING" | "BRAKE_PREFILL" | "AUTO_BRAKING" | "EMERGENCY_STOP";

export type DrivingBehaviorMode = "NORMAL" | "DRINK_AND_DRIVE" | "LANE_DRIFT" | "AGGRESSIVE_SWERVE" | "EMERGENCY_STOP";

export interface Vehicle3dTelemetry {
  lanePositionX: number; // -1.0 (far left off-lane) to 0.0 (lane center) to 1.0 (far right)
  lateralOffsetMeters: number; // -2.2m to +2.2m
  steeringAngleDeg: number; // -35 to +35 degrees
  swervingIntensity: number; // 0 to 100%
  isDrunkDrivingDetected: boolean;
  isLaneDeparture: boolean;
  drivingStabilityScore: number; // 0 to 100%
  redWarningLightActive: boolean;
  behaviorReason: string;
}

export interface AutomaticBrakeStatus {
  enabled: boolean;
  state: AebState;
  brakeForcePercent: number; // 0 to 100%
  hydraulicPressureBar: number; // 0 to 180 Bar
  absActive: boolean;
  stoppingDistanceMeters: number;
  obstacleDistanceMeters: number;
  timeToCollisionSec: number | null;
  triggerReason: string | null;
  isAutoDecelerating: boolean;
}

export interface DriverMetrics {
  faceDetected: boolean;
  leftEar: number; // Eye Aspect Ratio (0 - 0.45)
  rightEar: number;
  avgEar: number;
  eyesClosed: boolean;
  eyeClosureDurationMs: number; // Time eyes have been continuously closed
  maxEyeClosureThresholdMs: number; // Configurable warning threshold (e.g. 1500ms)
  criticalEyeClosureThresholdMs: number; // Configurable alarm threshold (e.g. 3000ms)
  
  headPitch: number; // -90 to +90 (Negative = looking down / nodding)
  headYaw: number;   // -90 to +90 (Negative = left, Positive = right)
  headRoll: number;  // -90 to +90 (Tilt)
  headDirection: HeadDirection;
  
  mouthAspectRatio: number; // Yawning detection (> 0.6)
  isYawning: boolean;
  
  attentivenessScore: number; // 0 to 100%
  alertSeverity: AlertSeverity;
  alertReason: string;
}

export interface SpeedData {
  currentSpeed: number; // km/h
  speedLimit: number;   // km/h
  isOverSpeed: boolean;
  useGpsSpeed: boolean;
  topSpeed: number;
}

export interface GpsLocation {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  address: string | null;
  isLocked: boolean;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  isPrimary: boolean;
}

export type CockpitViewMode = "DRIVER_CAMERA" | "DASHBOARD" | "RED_SIDE_LIGHT";

export interface IncidentEvent {
  id: string;
  timestamp: number;
  type: "EYES_CLOSED" | "HEAD_DISTRACTION" | "YAWNING" | "HIGH_SPEED" | "FACE_LOST" | "ACCIDENT_SOS" | "AUTO_BRAKE" | "DRINK_AND_DRIVE" | "LANE_DEPARTURE" | "SYSTEM";
  severity: AlertSeverity;
  title: string;
  description: string;
  speed: number;
  location?: { lat: number; lng: number };
}

export interface SystemSettings {
  soundEnabled: boolean;
  voiceAlertsEnabled: boolean;
  alarmVolume: number; // 0 to 1
  drowsinessThresholdSec: number; // default 1.5s
  criticalSleepThresholdSec: number; // default 3.0s
  speedLimitKmh: number; // default 80 km/h
  autoSmsOnAccident: boolean;
  v2vExteriorLightEnabled: boolean; // Side red light blinking
  autoBrakeEnabled: boolean; // Automatic emergency braking system
  autoBrakeOnSleep: boolean; // Automatically engage AEB if driver falls asleep
  aebSensitivity: "NORMAL" | "HIGH" | "SPORT";
  darkMode: boolean;
  debugLandmarks: boolean;
}
