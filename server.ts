import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Initialize Gemini API lazily
let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Emergency SMS dispatch simulator / logger endpoint
app.post("/api/emergency/dispatch", (req, res) => {
  const { contactName, contactPhone, latitude, longitude, speed, reason, timestamp } = req.body;
  
  const mapsUrl = `https://maps.google.com/?q=${latitude},${longitude}`;
  const smsBody = `EMERGENCY ALERT: Driver assistance system triggered for ${reason}. Current Speed: ${speed} km/h. Location: ${mapsUrl} at ${new Date(timestamp || Date.now()).toLocaleTimeString()}. Please check immediately.`;

  console.log(`[EMERGENCY SMS SENT] To: ${contactPhone} (${contactName}) - ${smsBody}`);

  res.json({
    success: true,
    messageId: `SMS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: "DISPATCHED",
    recipient: { name: contactName, phone: contactPhone },
    payload: smsBody,
    mapsUrl,
    timestamp: new Date().toISOString(),
  });
});

// AI Safety Copilot Analysis endpoint
app.post("/api/gemini/analyze-session", async (req, res) => {
  try {
    const { events, averageSpeed, tripDurationMinutes, fatigueIncidents, distractionCount } = req.body;
    const ai = getGeminiClient();

    if (!ai) {
      // Fallback smart safety assessment if no API key is provided
      const riskLevel = fatigueIncidents > 2 || distractionCount > 4 ? "HIGH" : fatigueIncidents > 0 ? "MODERATE" : "LOW";
      return res.json({
        summary: `Trip analysis completed: ${fatigueIncidents} drowsiness events and ${distractionCount} distraction alerts recorded during the ${tripDurationMinutes} minute drive.`,
        riskLevel,
        recommendation: riskLevel === "HIGH"
          ? "Immediate pull-over recommended. Take a 20-minute power nap or switch drivers."
          : riskLevel === "MODERATE"
          ? "Stay hydrated, adjust vehicle AC airflow, and plan a rest break within the next 15 minutes."
          : "Driver alertness is optimal. Maintain safe following distance.",
        restStopSuggestion: "Nearest Rest Area: Highway Oasis (approx 4.2 km ahead)",
      });
    }

    const prompt = `You are a vehicle safety and driver fatigue expert AI assistant.
Analyze this driver's session data:
- Trip Duration: ${tripDurationMinutes} minutes
- Average Speed: ${averageSpeed} km/h
- Drowsiness / Eye Closure Events: ${fatigueIncidents}
- Head Turn / Distraction Alerts: ${distractionCount}
- Recent Log Events: ${JSON.stringify(events?.slice(-6) || [])}

Provide a concise, highly practical safety briefing in JSON format with:
1. "summary": 1-2 sentence assessment of driver condition.
2. "riskLevel": "LOW", "MODERATE", "HIGH", or "CRITICAL".
3. "recommendation": Concrete advice (e.g. coffee break, power nap, hydration, cabin temperature).
4. "restStopSuggestion": Practical rest stop or safety drill suggestion.
Respond with JSON only.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.7-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    res.json(parsed);
  } catch (error: any) {
    console.error("Error analyzing safety session:", error);
    res.status(500).json({
      error: "Failed to generate AI analysis",
      fallback: {
        summary: "Driver vigilance monitoring active. Maintain alertness and take regular breaks.",
        riskLevel: "MODERATE",
        recommendation: "Take a break every 2 hours of continuous driving.",
      },
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Driver Safety Server listening on port ${PORT}`);
  });
}

startServer();
