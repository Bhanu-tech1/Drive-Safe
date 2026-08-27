// Audio & Voice Alert Controller with Robust SpeechSynthesis & Web Audio Vocal Fallback

type VoiceCallback = (message: string, isPlaying: boolean) => void;

class AudioAlertService {
  private audioCtx: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isAlarmPlaying = false;
  private lastSpeechTime = 0;
  private lastSpeechText = "";
  private speechCooldownMs = 2000;
  private lastHornTime = 0;
  private activeUtterances: Set<SpeechSynthesisUtterance> = new Set();
  private availableVoices: SpeechSynthesisVoice[] = [];
  private voiceListeners: Set<VoiceCallback> = new Set();
  public isAudioUnlocked = false;

  constructor() {
    if (typeof window !== "undefined") {
      this.initVoices();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = () => {
          this.initVoices();
        };
      }
    }
  }

  private initVoices() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        this.availableVoices = window.speechSynthesis.getVoices() || [];
      } catch (e) {
        console.warn("Could not load voices:", e);
      }
    }
  }

  public subscribeVoice(cb: VoiceCallback): () => void {
    this.voiceListeners.add(cb);
    return () => this.voiceListeners.delete(cb);
  }

  private notifyVoice(message: string, isPlaying: boolean) {
    this.voiceListeners.forEach((cb) => {
      try {
        cb(message, isPlaying);
      } catch (e) {
        console.warn("Voice listener error:", e);
      }
    });
  }

  public initAudioContext() {
    if (typeof window === "undefined") return;
    try {
      if (!this.audioCtx) {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtxClass) {
          this.audioCtx = new AudioCtxClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }
      if ("speechSynthesis" in window && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      this.isAudioUnlocked = true;
    } catch (e) {
      console.warn("AudioContext init error:", e);
    }
  }

  // Voice synthesis alert using native browser SpeechSynthesis with full fallback support
  public speak(
    text: string,
    priority: "NORMAL" | "WARNING" | "CRITICAL" | "EMERGENCY" = "NORMAL",
    force = false
  ) {
    const now = Date.now();
    if (!force && text === this.lastSpeechText && now - this.lastSpeechTime < this.speechCooldownMs) {
      return;
    }

    this.lastSpeechTime = now;
    this.lastSpeechText = text;
    this.notifyVoice(text, true);

    // Initialize audio context
    this.initAudioContext();

    // Check if SpeechSynthesis is supported in this browser
    const hasSpeech = typeof window !== "undefined" && "speechSynthesis" in window;

    if (hasSpeech) {
      try {
        // Chrome fix: cancel then delay slightly before speaking
        window.speechSynthesis.cancel();

        setTimeout(() => {
          try {
            window.speechSynthesis.resume();

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = priority === "EMERGENCY" ? 1.2 : priority === "CRITICAL" ? 1.15 : 1.05;
            utterance.pitch = priority === "EMERGENCY" || priority === "CRITICAL" ? 1.2 : 1.0;
            utterance.volume = 1.0;
            utterance.lang = "en-US";

            // Find best voice
            if (this.availableVoices.length === 0) {
              this.initVoices();
            }

            const voice =
              this.availableVoices.find(
                (v) =>
                  v.lang.startsWith("en") &&
                  (v.name.includes("Google") ||
                    v.name.includes("Natural") ||
                    v.name.includes("Samantha") ||
                    v.name.includes("Daniel") ||
                    v.name.includes("Arthur") ||
                    v.name.includes("Alex"))
              ) ||
              this.availableVoices.find((v) => v.lang.startsWith("en")) ||
              this.availableVoices[0];

            if (voice) {
              utterance.voice = voice;
            }

            // Keep reference to prevent Chrome garbage-collection bug
            this.activeUtterances.add(utterance);

            let hasSpoken = false;

            utterance.onstart = () => {
              hasSpoken = true;
            };

            utterance.onend = () => {
              this.activeUtterances.delete(utterance);
              this.notifyVoice(text, false);
            };

            utterance.onerror = (e) => {
              console.warn("SpeechSynthesis error:", e);
              this.activeUtterances.delete(utterance);
              this.notifyVoice(text, false);
              // Fallback to synthetic vocal warning if TTS fails
              this.playSyntheticVocalAlert();
            };

            window.speechSynthesis.speak(utterance);

            // Chrome failsafe: if after 500ms speech hasn't started, resume
            setTimeout(() => {
              if (window.speechSynthesis.paused || window.speechSynthesis.pending) {
                window.speechSynthesis.resume();
              }
              if (!hasSpoken && (priority === "CRITICAL" || priority === "EMERGENCY")) {
                this.playSyntheticVocalAlert();
              }
            }, 500);

          } catch (err) {
            console.warn("Speech synthesis trigger error:", err);
            this.playSyntheticVocalAlert();
          }
        }, 30);

      } catch (e) {
        console.warn("Speech synthesis invocation failed:", e);
        this.playSyntheticVocalAlert();
      }
    } else {
      // Fallback: Web Audio Vocal Alert
      this.playSyntheticVocalAlert();
    }
  }

  // Web Audio Vocal Formant Alarm ("WAKE-UP" Speech Cadence Synthesizer)
  // Ensures user ALWAYS hears vocal audio even if browser TTS is disabled/blocked in iframe
  public playSyntheticVocalAlert() {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // Syllable 1: "WAKE" (Rising formant chirp 580Hz -> 820Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sawtooth";
      osc1.frequency.setValueAtTime(580, now);
      osc1.frequency.exponentialRampToValueAtTime(820, now + 0.22);

      // Vocal formant filter (mimics human vocal tract F1/F2 formant)
      const filter1 = ctx.createBiquadFilter();
      filter1.type = "bandpass";
      filter1.frequency.setValueAtTime(950, now);
      filter1.Q.setValueAtTime(3.5, now);

      gain1.gain.setValueAtTime(0.01, now);
      gain1.gain.linearRampToValueAtTime(0.7, now + 0.04);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.24);

      osc1.connect(filter1);
      filter1.connect(gain1);
      gain1.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.25);

      // Syllable 2: "UP!" (Punchy falling formant 880Hz -> 620Hz)
      const t2 = now + 0.28;
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sawtooth";
      osc2.frequency.setValueAtTime(880, t2);
      osc2.frequency.exponentialRampToValueAtTime(620, t2 + 0.26);

      const filter2 = ctx.createBiquadFilter();
      filter2.type = "bandpass";
      filter2.frequency.setValueAtTime(1200, t2);
      filter2.Q.setValueAtTime(3.0, t2);

      gain2.gain.setValueAtTime(0.01, t2);
      gain2.gain.linearRampToValueAtTime(0.8, t2 + 0.03);
      gain2.gain.exponentialRampToValueAtTime(0.01, t2 + 0.28);

      osc2.connect(filter2);
      filter2.connect(gain2);
      gain2.connect(ctx.destination);

      osc2.start(t2);
      osc2.stop(t2 + 0.3);
    } catch (e) {
      console.warn("Vocal formant synth error:", e);
    }
  }

  // Multi-tone alarm siren generated via Web Audio API
  public startSiren(type: "DROWSY_BEEP" | "CRITICAL_ALARM" | "CRASH_SIREN" = "CRITICAL_ALARM", volume = 0.8) {
    if (this.isAlarmPlaying) return;

    try {
      this.initAudioContext();
      if (!this.audioCtx) return;

      this.isAlarmPlaying = true;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = type === "CRASH_SIREN" ? "sawtooth" : type === "CRITICAL_ALARM" ? "square" : "sine";
      
      const baseFreq = type === "CRASH_SIREN" ? 950 : type === "CRITICAL_ALARM" ? 880 : 600;
      osc.frequency.setValueAtTime(baseFreq, this.audioCtx.currentTime);

      const now = this.audioCtx.currentTime;
      if (type === "CRASH_SIREN") {
        for (let i = 0; i < 10; i++) {
          osc.frequency.linearRampToValueAtTime(1400, now + i * 0.4);
          osc.frequency.linearRampToValueAtTime(700, now + i * 0.4 + 0.2);
        }
      } else if (type === "CRITICAL_ALARM") {
        for (let i = 0; i < 15; i++) {
          gain.gain.setValueAtTime(volume, now + i * 0.25);
          gain.gain.setValueAtTime(0.01, now + i * 0.25 + 0.12);
        }
      } else {
        gain.gain.setValueAtTime(volume * 0.6, now);
      }

      gain.gain.setValueAtTime(volume, this.audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      this.oscillator = osc;
      this.gainNode = gain;
    } catch (e) {
      console.warn("Audio siren error:", e);
    }
  }

  // Instrument cluster warning chime (Ding-Ding-Ding "Take over steering")
  public playClusterChime() {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      [0, 0.2, 0.4].forEach((delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now + delay);
        osc.frequency.exponentialRampToValueAtTime(1760, now + delay + 0.08);

        gain.gain.setValueAtTime(0.35, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.18);
      });
    } catch (e) {
      console.warn("Cluster chime error:", e);
    }
  }

  // Vehicle Car Horn blast (Authentic dual-tone 420Hz Low + 525Hz High + Subharmonic body)
  public playHornPulse(durationSec = 0.45, volume = 0.8) {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // Low tone horn (F4 ~ 420 Hz)
      const osc1 = ctx.createOscillator();
      osc1.type = "sawtooth";
      osc1.frequency.setValueAtTime(420, now);

      // High tone horn (C5 ~ 525 Hz - classic dual automobile horn chord)
      const osc2 = ctx.createOscillator();
      osc2.type = "sawtooth";
      osc2.frequency.setValueAtTime(525, now);

      // Sub-harmonic resonant base (210 Hz)
      const oscSub = ctx.createOscillator();
      oscSub.type = "triangle";
      oscSub.frequency.setValueAtTime(210, now);

      // Master horn gain with acoustic attack/release envelope
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.01, now);
      masterGain.gain.linearRampToValueAtTime(volume, now + 0.03); // Quick attack punch
      masterGain.gain.setValueAtTime(volume, now + durationSec - 0.06);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      // Individual gains for balance
      const gain1 = ctx.createGain();
      gain1.gain.value = 0.6;
      const gain2 = ctx.createGain();
      gain2.gain.value = 0.55;
      const gainSub = ctx.createGain();
      gainSub.gain.value = 0.35;

      osc1.connect(gain1);
      osc2.connect(gain2);
      oscSub.connect(gainSub);

      gain1.connect(masterGain);
      gain2.connect(masterGain);
      gainSub.connect(masterGain);

      masterGain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      oscSub.start(now);

      osc1.stop(now + durationSec);
      osc2.stop(now + durationSec);
      oscSub.stop(now + durationSec);
    } catch (e) {
      console.warn("Horn audio error:", e);
    }
  }

  // Rapid Multi-Honk Car Horn (HONK - HONK - HONK!)
  public playDoubleHornBlast(volume = 0.85) {
    const now = Date.now();
    if (now - this.lastHornTime < 1000) return;
    this.lastHornTime = now;

    // Burst 1: 0.32s
    this.playHornPulse(0.32, volume);
    // Burst 2: after 0.16s gap
    setTimeout(() => {
      this.playHornPulse(0.48, volume);
    }, 400);
  }

  private alert5sInterval: any = null;
  private alert5sTimeout: any = null;
  private active5sCountdown = 0;
  private countdownListeners: Set<(secondsRemaining: number) => void> = new Set();

  public onAlertCountdown(callback: (secondsRemaining: number) => void) {
    this.countdownListeners.add(callback);
    callback(this.active5sCountdown);
    return () => {
      this.countdownListeners.delete(callback);
    };
  }

  private notifyCountdown(seconds: number) {
    this.active5sCountdown = seconds;
    this.countdownListeners.forEach((cb) => cb(seconds));
  }

  public stop5SecondAlert() {
    if (this.alert5sInterval) {
      clearInterval(this.alert5sInterval);
      this.alert5sInterval = null;
    }
    if (this.alert5sTimeout) {
      clearTimeout(this.alert5sTimeout);
      this.alert5sTimeout = null;
    }
    this.notifyCountdown(0);
    this.stopSiren();
  }

  public stop8SecondAlert() {
    this.stop5SecondAlert();
  }

  // Play exactly 5-second continuous emergency horn & siren alert sequence
  public play5SecondHornAlert(
    volume = 0.95,
    voiceMessage = "WAKE UP! Wake up! Driver asleep! Open your eyes and focus on the road!"
  ) {
    this.initAudioContext();
    this.stop5SecondAlert();

    const durationSeconds = 5;
    let remaining = durationSeconds;
    this.notifyCountdown(remaining);

    // 1. Initial immediate dual-tone car horn blast (0.55s)
    this.playHornPulse(0.55, volume);

    // 2. Immediate urgent voice broadcast
    this.speak(voiceMessage, "CRITICAL", true);

    // 3. Start high-urgency background electronic alarm
    this.startSiren("CRITICAL_ALARM", volume * 0.7);

    // 4. Play pulsing automotive horn blasts throughout the 5 full seconds
    const intervalMs = 500;
    let tickCount = 0;

    this.alert5sInterval = setInterval(() => {
      tickCount++;
      const elapsedSec = (tickCount * intervalMs) / 1000;
      const currentRemaining = Math.max(0, Math.ceil(durationSeconds - elapsedSec));
      this.notifyCountdown(currentRemaining);

      if (elapsedSec >= durationSeconds) {
        this.stop5SecondAlert();
        return;
      }

      // Rhythmic alternating horn honks
      if (tickCount % 2 === 0) {
        this.playHornPulse(0.38, volume);
      } else {
        this.playHornPulse(0.24, volume * 0.9);
      }

      // Voice reinforcement at ~2.5 seconds
      if (tickCount === 5) {
        this.speak("ATTENTION! Open your eyes immediately!", "CRITICAL", true);
      }
    }, intervalMs);

    // Hard stop fallback at exactly 5.1 seconds
    this.alert5sTimeout = setTimeout(() => {
      this.stop5SecondAlert();
    }, (durationSeconds + 0.1) * 1000);
  }

  // Backwards compatibility alias
  public play8SecondHornAlert(
    volume = 0.95,
    voiceMessage = "WAKE UP! Wake up! Driver asleep! Open your eyes and focus on the road!"
  ) {
    this.play5SecondHornAlert(volume, voiceMessage);
  }

  // Immediate Sleep Emergency Wake-up: Loud Car Horn Blasts + Urgent Voice Message (5 seconds)
  public triggerSleepWakeUpAlert(customMessage = "WAKE UP! Wake up! Driver is falling asleep! Open your eyes and focus on the road!") {
    this.initAudioContext();
    this.play5SecondHornAlert(0.9, customMessage);
  }

  // Brake Jolt Thud (Low mechanical braking jerk sound)
  public playBrakeJoltSound() {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.35);

      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.35);
    } catch (e) {
      console.warn("Brake jolt sound error:", e);
    }
  }

  // Electronic Door Locks Unlock click (Click-Clack solenoid)
  public playDoorUnlockSound() {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      [0, 0.09].forEach((delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(320, now + delay);
        osc.frequency.exponentialRampToValueAtTime(80, now + delay + 0.05);

        gain.gain.setValueAtTime(0.3, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.05);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.06);
      });
    } catch (e) {
      console.warn("Door unlock audio error:", e);
    }
  }

  // Emergency Automatic Brake Screech & ABS Anti-Lock Clamping sound
  public playEmergencyBrakeScreech(volume = 0.8) {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // 1. Friction Screech Noise Buffer
      const bufferSize = ctx.sampleRate * 0.6; // 600ms
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.5;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      // Bandpass filter for tire asphalt screech (2400Hz resonance)
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = "bandpass";
      screechFilter.frequency.setValueAtTime(2600, now);
      screechFilter.frequency.exponentialRampToValueAtTime(1400, now + 0.55);
      screechFilter.Q.setValueAtTime(4.5, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.01, now);
      noiseGain.gain.linearRampToValueAtTime(volume * 0.6, now + 0.04);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      noise.connect(screechFilter);
      screechFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      noise.start(now);
      noise.stop(now + 0.6);

      // 2. Heavy Brake Disc Clamping Low Rumble (85Hz -> 38Hz)
      const lowOsc = ctx.createOscillator();
      const lowGain = ctx.createGain();
      lowOsc.type = "sawtooth";
      lowOsc.frequency.setValueAtTime(95, now);
      lowOsc.frequency.exponentialRampToValueAtTime(32, now + 0.6);

      lowGain.gain.setValueAtTime(volume * 0.7, now);
      lowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      lowOsc.connect(lowGain);
      lowGain.connect(ctx.destination);
      lowOsc.start(now);
      lowOsc.stop(now + 0.6);

      // 3. ABS Rapid Hydraulic Chatter (Pulsing anti-lock valves)
      for (let step = 0; step < 4; step++) {
        const pulseTime = now + 0.1 + step * 0.11;
        const absOsc = ctx.createOscillator();
        const absGain = ctx.createGain();
        absOsc.type = "square";
        absOsc.frequency.setValueAtTime(160 + step * 10, pulseTime);
        absOsc.frequency.exponentialRampToValueAtTime(50, pulseTime + 0.04);

        absGain.gain.setValueAtTime(volume * 0.45, pulseTime);
        absGain.gain.exponentialRampToValueAtTime(0.001, pulseTime + 0.04);

        absOsc.connect(absGain);
        absGain.connect(ctx.destination);
        absOsc.start(pulseTime);
        absOsc.stop(pulseTime + 0.05);
      }
    } catch (e) {
      console.warn("Emergency brake audio error:", e);
    }
  }

  // Forward Collision Warning (FCW) Radar Warning Chime (Urgent high-pitch dual chirp)
  public playCollisionWarningBeep(volume = 0.85) {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      [0, 0.12, 0.24].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(1800, now + offset);
        osc.frequency.setValueAtTime(2200, now + offset + 0.04);

        gain.gain.setValueAtTime(volume, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + offset);
        osc.stop(now + offset + 0.09);
      });
    } catch (e) {
      console.warn("Collision warning beep error:", e);
    }
  }

  // Pneumatic / Hydraulic Brake Pressure Release Sound
  public playBrakeReleaseSound() {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.2);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.2);
    } catch (e) {
      console.warn("Brake release audio error:", e);
    }
  }

  public stopSiren() {
    if (!this.isAlarmPlaying) return;
    try {
      if (this.oscillator) {
        this.oscillator.stop();
        this.oscillator.disconnect();
        this.oscillator = null;
      }
      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }
    } catch (e) {
      // Ignore
    } finally {
      this.isAlarmPlaying = false;
    }
  }

  // Play short pulse beep
  public playBeep(freq = 800, duration = 150) {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;

      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = "sine";
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0.4, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration / 1000);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + duration / 1000);
    } catch (e) {
      console.warn("Beep failed:", e);
    }
  }
}

export const audioAlertService = new AudioAlertService();
