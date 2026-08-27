import { EmergencyContact, GpsLocation } from "../types";

export const DEFAULT_CONTACTS: EmergencyContact[] = [
  {
    id: "contact-1",
    name: "Family Emergency Contact (Mom / Spouse)",
    phone: "+1 (555) 234-5678",
    relationship: "Family Primary",
    isPrimary: true,
  },
  {
    id: "contact-2",
    name: "Emergency Roadside Assist",
    phone: "+1 (800) 555-HELP",
    relationship: "Roadside Service",
    isPrimary: false,
  },
];

export class EmergencyDispatchService {
  private static CONTACTS_STORAGE_KEY = "driveguard_emergency_contacts";

  public static getContacts(): EmergencyContact[] {
    try {
      const stored = localStorage.getItem(this.CONTACTS_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn("Failed to read stored contacts:", e);
    }
    return DEFAULT_CONTACTS;
  }

  public static saveContacts(contacts: EmergencyContact[]): void {
    try {
      localStorage.setItem(this.CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
    } catch (e) {
      console.warn("Failed to save contacts:", e);
    }
  }

  public static formatSmsMessage(
    contact: EmergencyContact,
    location: GpsLocation,
    speed: number,
    reason: string
  ): string {
    const lat = location.latitude !== null ? location.latitude.toFixed(5) : "37.7749";
    const lng = location.longitude !== null ? location.longitude.toFixed(5) : "-122.4194";
    const mapsLink = `https://maps.google.com/?q=${lat},${lng}`;
    const timestamp = new Date().toLocaleTimeString();

    return `🚨 EMERGENCY ALERT FROM VEHICLE:
Driver alert system triggered: ${reason}.
Current Speed: ${Math.round(speed)} km/h.
Time: ${timestamp}.
Live GPS Location: ${mapsLink}
Coordinates: ${lat}, ${lng} (Accuracy: ±${location.accuracy ? Math.round(location.accuracy) : 10}m)
${location.address ? `Approx Area: ${location.address}` : ""}
Please contact or check on the driver immediately.`;
  }

  public static getNativeSmsUri(phone: string, body: string): string {
    const cleanPhone = phone.replace(/[^0-9+]/g, "");
    const encodedBody = encodeURIComponent(body);
    // Standard iOS / Android sms URI format
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    return isIOS ? `sms:${cleanPhone}&body=${encodedBody}` : `sms:${cleanPhone}?body=${encodedBody}`;
  }

  public static getWhatsAppUri(phone: string, body: string): string {
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(body)}`;
  }

  public static async dispatchServerSms(
    contact: EmergencyContact,
    location: GpsLocation,
    speed: number,
    reason: string
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    try {
      const response = await fetch("/api/emergency/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactName: contact.name,
          contactPhone: contact.phone,
          latitude: location.latitude || 37.7749,
          longitude: location.longitude || -122.4194,
          speed: Math.round(speed),
          reason,
          timestamp: Date.now(),
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }
      const data = await response.json();
      return { success: true, messageId: data.messageId };
    } catch (e: any) {
      console.error("Emergency server dispatch error:", e);
      return { success: false, error: e.message || "Failed to contact SMS gateway" };
    }
  }
}
