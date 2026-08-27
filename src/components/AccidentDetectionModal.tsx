import React, { useState, useEffect } from "react";
import { GpsLocation, EmergencyContact } from "../types";
import { EmergencyDispatchService } from "../utils/emergencyDispatch";
import { audioAlertService } from "../utils/audioAlerts";
import { AlertOctagon, PhoneCall, MessageSquare, MapPin, Share2, ShieldAlert, CheckCircle2, RefreshCw, X } from "lucide-react";

interface AccidentDetectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  location: GpsLocation;
  speed: number;
  contacts: EmergencyContact[];
  accidentReason?: string;
}

export const AccidentDetectionModal: React.FC<AccidentDetectionModalProps> = ({
  isOpen,
  onClose,
  location,
  speed,
  contacts,
  accidentReason = "Sudden Vehicle Impact / Collision Detected",
}) => {
  const [countdown, setCountdown] = useState<number>(10);
  const [isDispatched, setIsDispatched] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [dispatchLogs, setDispatchLogs] = useState<Array<{ id: string; contact: string; status: string; time: string; payload: string }>>([]);

  const primaryContact = contacts.find((c) => c.isPrimary) || contacts[0];

  useEffect(() => {
    let timer: any = null;
    if (isOpen && !isDispatched) {
      setCountdown(10);
      audioAlertService.startSiren("CRASH_SIREN", 0.9);
      audioAlertService.speak("Emergency accident detected! Dispatching SMS with location to family in 10 seconds. Press cancel if false alarm.", "EMERGENCY", true);

      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleDispatchSms();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
      audioAlertService.stopSiren();
    };
  }, [isOpen]);

  const handleCancelCountdown = () => {
    audioAlertService.stopSiren();
    audioAlertService.speak("Emergency SOS alert canceled by driver.", "NORMAL", true);
    onClose();
  };

  const handleDispatchSms = async () => {
    setIsSending(true);
    audioAlertService.stopSiren();
    audioAlertService.speak("Sending emergency SMS to family with your live GPS location now.", "CRITICAL", true);

    const formattedPayload = EmergencyDispatchService.formatSmsMessage(
      primaryContact,
      location,
      speed,
      accidentReason
    );

    // Call server dispatch
    const result = await EmergencyDispatchService.dispatchServerSms(
      primaryContact,
      location,
      speed,
      accidentReason
    );

    const newLog = {
      id: result.messageId || `SMS-${Date.now()}`,
      contact: `${primaryContact.name} (${primaryContact.phone})`,
      status: result.success ? "DELIVERED TO NETWORK" : "FAILED",
      time: new Date().toLocaleTimeString(),
      payload: formattedPayload,
    };

    setDispatchLogs((prev) => [newLog, ...prev]);
    setIsSending(false);
    setIsDispatched(true);
  };

  if (!isOpen) return null;

  const lat = location.latitude !== null ? location.latitude.toFixed(5) : "37.7749";
  const lng = location.longitude !== null ? location.longitude.toFixed(5) : "-122.4194";
  const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
  const fullSmsText = EmergencyDispatchService.formatSmsMessage(primaryContact, location, speed, accidentReason);
  const nativeSmsLink = EmergencyDispatchService.getNativeSmsUri(primaryContact?.phone || "911", fullSmsText);
  const whatsappLink = EmergencyDispatchService.getWhatsAppUri(primaryContact?.phone || "911", fullSmsText);

  const handleWebShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "🚨 Vehicle Emergency SOS Alert",
          text: fullSmsText,
          url: mapsUrl,
        });
      } catch (e) {
        // User canceled or unsupported
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-zinc-950 border-2 border-red-600 rounded-2xl w-full max-w-lg shadow-2xl shadow-red-950/60 overflow-hidden flex flex-col my-auto">
        
        {/* Modal Header */}
        <div className="bg-red-600 px-4 py-3 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-6 h-6 animate-bounce" />
            <div>
              <h2 className="font-telemetry font-bold text-base tracking-wider uppercase">
                CRITICAL ACCIDENT / SOS ALERT
              </h2>
              <span className="text-[11px] text-red-100 font-medium">{accidentReason}</span>
            </div>
          </div>
          <button
            id="btn-close-accident-modal"
            onClick={handleCancelCountdown}
            className="p-1 rounded-lg bg-red-700 hover:bg-red-800 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4">
          
          {/* Countdown Dial if not dispatched */}
          {!isDispatched ? (
            <div className="bg-red-950/40 border border-red-500/50 rounded-2xl p-4 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-600 text-white font-mono-num font-black text-4xl shadow-[0_0_30px_#ef4444] animate-pulse mb-2">
                {countdown}
              </div>
              <h3 className="font-bold text-base text-red-400">
                AUTOMATIC SMS TRANSMISSION IN {countdown}s
              </h3>
              <p className="text-xs text-zinc-300 mt-1 max-w-xs mx-auto">
                Live GPS location and accident telemetry will be transmitted to your primary family contact.
              </p>

              <div className="mt-4 flex gap-2">
                <button
                  id="btn-cancel-accident-countdown"
                  onClick={handleCancelCountdown}
                  className="flex-1 py-2.5 rounded-xl btn-shine-gold-outline text-amber-300 font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  I'M SAFE (CANCEL SOS)
                </button>
                <button
                  id="btn-dispatch-immediately"
                  onClick={handleDispatchSms}
                  disabled={isSending}
                  className="flex-1 py-2.5 rounded-xl btn-shine-gold text-black font-black text-xs uppercase tracking-wider shadow-lg transition-all flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <MessageSquare className="w-4 h-4 text-black" />
                  <span className="text-shine-black-emboss">{isSending ? "SENDING..." : "SEND SMS NOW"}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-950/30 border border-emerald-500/50 rounded-2xl p-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
              <h3 className="font-bold text-base text-emerald-400">
                EMERGENCY SMS DISPATCHED TO FAMILY!
              </h3>
              <p className="text-xs text-zinc-300 mt-1">
                Your emergency contact has been notified with your current coordinates and map link.
              </p>
            </div>
          )}

          {/* GPS Location & Telemetry Snapshot */}
          <div className="bg-zinc-900 rounded-xl p-3.5 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-red-400" />
                Live GPS Coordinates:
              </span>
              <span className="font-mono font-bold text-zinc-200">{lat}, {lng}</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Impact Speed Recorded:</span>
              <span className="font-mono font-bold text-zinc-200">{Math.round(speed)} km/h</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Primary Recipient:</span>
              <span className="font-semibold text-zinc-200">{primaryContact?.name} ({primaryContact?.phone})</span>
            </div>

            {/* Direct Google Maps Link */}
            <div className="pt-2 border-t border-zinc-800 flex items-center justify-between">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 underline font-mono"
              >
                <span>Open in Google Maps</span>
              </a>
              <span className="text-[10px] text-zinc-400 font-mono">
                Accuracy: ±{location.accuracy ? Math.round(location.accuracy) : 10}m
              </span>
            </div>
          </div>

          {/* Native Mobile Actions (Open Native SMS app, WhatsApp, Web Share) */}
          <div className="space-y-2">
            <span className="text-[11px] font-telemetry tracking-wider text-zinc-400 block uppercase">
              Direct Phone Actions:
            </span>
            
            <div className="grid grid-cols-3 gap-2">
              <a
                id="link-native-sms"
                href={nativeSmsLink}
                className="py-2.5 px-3 rounded-xl btn-shine-gold-outline text-amber-200 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all text-center"
              >
                <MessageSquare className="w-4 h-4 text-amber-400" />
                <span>Open SMS App</span>
              </a>

              <a
                id="link-whatsapp-sos"
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-3 rounded-xl btn-shine-gold-outline text-amber-200 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all text-center"
              >
                <PhoneCall className="w-4 h-4 text-amber-400" />
                <span>WhatsApp SOS</span>
              </a>

              <button
                id="btn-share-sos"
                onClick={handleWebShare}
                className="py-2.5 px-3 rounded-xl btn-shine-gold-outline text-amber-200 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all text-center"
              >
                <Share2 className="w-4 h-4 text-amber-400" />
                <span>Share GPS Pin</span>
              </button>
            </div>
          </div>

          {/* SMS Payload Preview */}
          <div className="bg-zinc-950 rounded-xl p-3 border border-zinc-800">
            <div className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-1">
              Transmitted SMS Content:
            </div>
            <pre className="text-[11px] font-mono text-zinc-300 whitespace-pre-wrap break-all bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/80 max-h-24 overflow-y-auto">
              {fullSmsText}
            </pre>
          </div>

        </div>

        {/* Footer */}
        <div className="bg-zinc-900 px-4 py-3 border-t border-zinc-800 flex justify-end">
          <button
            id="btn-dismiss-accident-modal"
            onClick={onClose}
            className="px-4 py-2 rounded-xl btn-shine-gold text-black text-xs font-black"
          >
            <span className="text-shine-black-emboss">Close Emergency Panel</span>
          </button>
        </div>

      </div>
    </div>
  );
};
