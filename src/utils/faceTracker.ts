import { DriverMetrics, HeadDirection, AlertSeverity } from "../types";

export interface LandmarkPoint {
  x: number; // 0 to 1
  y: number; // 0 to 1
  z?: number;
}

// Euclidean distance between 2 normalized points
function euclideanDistance(p1: LandmarkPoint, p2: LandmarkPoint, width = 640, height = 480): number {
  const dx = (p1.x - p2.x) * width;
  const dy = (p1.y - p2.y) * height;
  return Math.sqrt(dx * dx + dy * dy);
}

export class DriverVigilanceDetector {
  private eyeClosedStartTime: number | null = null;
  private faceLostStartTime: number | null = null;
  private headDistractedStartTime: number | null = null;
  private yawnStartTime: number | null = null;
  
  private earHistory: number[] = [];
  private readonly EAR_THRESHOLD = 0.21; // Below this is considered closed
  private readonly YAWN_THRESHOLD = 0.58; // Mouth aspect ratio

  public evaluateLandmarks(landmarks: LandmarkPoint[] | null, width = 640, height = 480): DriverMetrics {
    const now = Date.now();

    if (!landmarks || landmarks.length < 468) {
      if (!this.faceLostStartTime) {
        this.faceLostStartTime = now;
      }
      const lostDuration = now - this.faceLostStartTime;
      const isCriticalLost = lostDuration > 2500;

      return {
        faceDetected: false,
        leftEar: 0,
        rightEar: 0,
        avgEar: 0,
        eyesClosed: false,
        eyeClosureDurationMs: 0,
        maxEyeClosureThresholdMs: 1500,
        criticalEyeClosureThresholdMs: 3000,
        headPitch: 0,
        headYaw: 0,
        headRoll: 0,
        headDirection: "FORWARD",
        mouthAspectRatio: 0,
        isYawning: false,
        attentivenessScore: Math.max(0, 70 - Math.min(70, Math.floor(lostDuration / 100))),
        alertSeverity: isCriticalLost ? "WARNING" : "NORMAL",
        alertReason: isCriticalLost ? "Driver face not visible! Please adjust camera." : "Searching for driver face...",
      };
    }

    // Face is detected
    this.faceLostStartTime = null;

    // 1. Calculate Left Eye EAR (Landmarks: 33, 160, 158, 133, 153, 144)
    const p33 = landmarks[33];
    const p160 = landmarks[160];
    const p158 = landmarks[158];
    const p133 = landmarks[133];
    const p153 = landmarks[153];
    const p144 = landmarks[144];

    const leftVertical1 = euclideanDistance(p160, p144, width, height);
    const leftVertical2 = euclideanDistance(p158, p153, width, height);
    const leftHorizontal = euclideanDistance(p33, p133, width, height);
    const leftEar = (leftVertical1 + leftVertical2) / (2.0 * Math.max(leftHorizontal, 1));

    // 2. Calculate Right Eye EAR (Landmarks: 362, 385, 387, 263, 373, 380)
    const p362 = landmarks[362];
    const p385 = landmarks[385];
    const p387 = landmarks[387];
    const p263 = landmarks[263];
    const p373 = landmarks[373];
    const p380 = landmarks[380];

    const rightVertical1 = euclideanDistance(p385, p380, width, height);
    const rightVertical2 = euclideanDistance(p387, p373, width, height);
    const rightHorizontal = euclideanDistance(p362, p263, width, height);
    const rightEar = (rightVertical1 + rightVertical2) / (2.0 * Math.max(rightHorizontal, 1));

    const avgEar = (leftEar + rightEar) / 2.0;

    // Maintain a rolling history for smoothed EAR
    this.earHistory.push(avgEar);
    if (this.earHistory.length > 5) this.earHistory.shift();
    const smoothedEar = this.earHistory.reduce((a, b) => a + b, 0) / this.earHistory.length;

    const isEyesClosed = smoothedEar < this.EAR_THRESHOLD;

    // Eye closure duration tracking
    let eyeClosureDurationMs = 0;
    if (isEyesClosed) {
      if (!this.eyeClosedStartTime) {
        this.eyeClosedStartTime = now;
      }
      eyeClosureDurationMs = now - this.eyeClosedStartTime;
    } else {
      this.eyeClosedStartTime = null;
    }

    // 3. Head Pose Estimation
    // Nose tip: 1, Chin: 152, Forehead: 10, Left cheek: 234, Right cheek: 454
    const nose = landmarks[1];
    const chin = landmarks[152];
    const forehead = landmarks[10];
    const leftCheek = landmarks[234];
    const rightCheek = landmarks[454];

    // Pitch: vertical position of nose relative to forehead-chin span
    const faceHeight = euclideanDistance(forehead, chin, width, height);
    const noseToForehead = euclideanDistance(nose, forehead, width, height);
    const noseToChin = euclideanDistance(nose, chin, width, height);
    const pitchRatio = (noseToChin - noseToForehead) / Math.max(faceHeight, 1);
    // Standardize pitch to approx -90 to +90 deg (Negative = head down / nodding)
    const headPitch = Math.round(pitchRatio * 75);

    // Yaw: horizontal position of nose relative to cheeks
    const distToLeftCheek = euclideanDistance(nose, leftCheek, width, height);
    const distToRightCheek = euclideanDistance(nose, rightCheek, width, height);
    const yawRatio = (distToRightCheek - distToLeftCheek) / Math.max(distToLeftCheek + distToRightCheek, 1);
    // Standardize yaw: Negative = looking left, Positive = looking right
    const headYaw = Math.round(yawRatio * 85);

    // Roll: tilt angle between outer eye corners
    const deltaY = (p263.y - p33.y) * height;
    const deltaX = (p263.x - p33.x) * width;
    const headRoll = Math.round((Math.atan2(deltaY, deltaX) * 180) / Math.PI);

    // Head Direction Classification
    let headDirection: HeadDirection = "FORWARD";
    if (headPitch < -18) {
      headDirection = "DOWN_DROWSY";
    } else if (headPitch > 25) {
      headDirection = "UP";
    } else if (headYaw < -22) {
      headDirection = "LEFT_DISTRACTED";
    } else if (headYaw > 22) {
      headDirection = "RIGHT_DISTRACTED";
    }

    // Head distraction timer
    if (headDirection !== "FORWARD") {
      if (!this.headDistractedStartTime) this.headDistractedStartTime = now;
    } else {
      this.headDistractedStartTime = null;
    }
    const headDistractedDuration = this.headDistractedStartTime ? now - this.headDistractedStartTime : 0;

    // 4. Mouth Aspect Ratio (MAR) for Yawn detection (Upper lip: 13, Lower lip: 14, Left corner: 61, Right corner: 291)
    const p13 = landmarks[13];
    const p14 = landmarks[14];
    const p61 = landmarks[61];
    const p291 = landmarks[291];
    const mouthHeight = euclideanDistance(p13, p14, width, height);
    const mouthWidth = euclideanDistance(p61, p291, width, height);
    const mouthAspectRatio = mouthHeight / Math.max(mouthWidth, 1);
    const isYawning = mouthAspectRatio > this.YAWN_THRESHOLD;

    if (isYawning) {
      if (!this.yawnStartTime) this.yawnStartTime = now;
    } else {
      this.yawnStartTime = null;
    }

    // 5. Attentiveness Score Calculation (0 - 100)
    let attentiveness = 98;
    if (isEyesClosed) {
      attentiveness -= Math.min(70, Math.floor(eyeClosureDurationMs / 35));
    }
    if (headDirection === "DOWN_DROWSY") {
      attentiveness -= 40;
    } else if (headDirection === "LEFT_DISTRACTED" || headDirection === "RIGHT_DISTRACTED") {
      attentiveness -= 35;
    }
    if (isYawning) {
      attentiveness -= 20;
    }
    const attentivenessScore = Math.max(5, Math.min(100, attentiveness));

    // 6. Alert Level & Reason Determination (Ultra-responsive sleep detection)
    let alertSeverity: AlertSeverity = "NORMAL";
    let alertReason = "Driver attentive & road focused";

    if (eyeClosureDurationMs >= 1800) {
      alertSeverity = "CRITICAL";
      alertReason = `CRITICAL SLEEP WARNING: Eyes closed for ${(eyeClosureDurationMs / 1000).toFixed(1)}s! WAKE UP!`;
    } else if (eyeClosureDurationMs >= 900) {
      alertSeverity = "WARNING";
      alertReason = `Drowsiness Alert: Eyes closed for ${(eyeClosureDurationMs / 1000).toFixed(1)}s! Wake up!`;
    } else if (headDirection === "DOWN_DROWSY" && headDistractedDuration > 1200) {
      alertSeverity = "CRITICAL";
      alertReason = "Head nodding down! Driver falling asleep. Wake up!";
    } else if ((headDirection === "LEFT_DISTRACTED" || headDirection === "RIGHT_DISTRACTED") && headDistractedDuration > 2000) {
      alertSeverity = "WARNING";
      alertReason = `Distraction Alert: Looking ${headDirection === "LEFT_DISTRACTED" ? "left" : "right"} away from road`;
    } else if (isYawning && (now - (this.yawnStartTime || now)) > 1500) {
      alertSeverity = "WARNING";
      alertReason = "Frequent yawning detected. Fatigue advisory.";
    }

    return {
      faceDetected: true,
      leftEar: Number(leftEar.toFixed(3)),
      rightEar: Number(rightEar.toFixed(3)),
      avgEar: Number(avgEar.toFixed(3)),
      eyesClosed: isEyesClosed,
      eyeClosureDurationMs,
      maxEyeClosureThresholdMs: 900,
      criticalEyeClosureThresholdMs: 1800,
      headPitch,
      headYaw,
      headRoll,
      headDirection,
      mouthAspectRatio: Number(mouthAspectRatio.toFixed(3)),
      isYawning,
      attentivenessScore,
      alertSeverity,
      alertReason,
    };
  }

  public reset() {
    this.eyeClosedStartTime = null;
    this.faceLostStartTime = null;
    this.headDistractedStartTime = null;
    this.yawnStartTime = null;
    this.earHistory = [];
  }
}
