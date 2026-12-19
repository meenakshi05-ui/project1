import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Audio transcription and TTS require v1beta.
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const LANGUAGE_META: Record<string, { name: string; bcp47: string }> = {
  en: { name: "English", bcp47: "en-US" },
  hi: { name: "Hindi (Devanagari script)", bcp47: "hi-IN" },
  te: { name: "Telugu (Telugu script)", bcp47: "te-IN" },
  ta: { name: "Tamil (Tamil script)", bcp47: "ta-IN" },
  kn: { name: "Kannada (Kannada script)", bcp47: "kn-IN" },
  es: { name: "Spanish", bcp47: "es-ES" },
};

function parseDataUrl(dataUrl?: string | null): { mimeType: string; data: string } | null {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  let mimeType = match[1].trim().toLowerCase();
  if (mimeType === "image/jpg" || mimeType === "image/jfif") mimeType = "image/jpeg";
  return { mimeType, data: match[2] };
}

function safeJsonParse<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

function isRateLimitError(err: unknown): boolean {
  const anyErr = err as { status?: number; code?: number; message?: string; body?: string };
  const combined = `${anyErr?.message || ""} ${anyErr?.body || ""}`;
  return (
    anyErr?.status === 429 ||
    anyErr?.code === 429 ||
    /RESOURCE_EXHAUSTED|too_many_requests|rate.?limit|quota|\b429\b/i.test(combined)
  );
}

function setBoundedCache<K, V>(map: Map<K, V>, key: K, value: V, maxSize: number): void {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > maxSize) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

const translationCache = new Map<string, Record<string, unknown>>();
const ttsCache = new Map<string, { audioBase64: string; mimeType: string; spokenText: string }>();

function hashKey(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 24);
}

interface TextInteractionResult {
  output_text?: string;
}

async function createTextInteractionWithFallback(
  params: Record<string, unknown>,
  modelOrder: ReadonlyArray<"gemini-helium" | "gemini-3.5-flash-lite">
): Promise<TextInteractionResult> {
  let lastError: unknown;
  for (let i = 0; i < modelOrder.length; i++) {
    const model = modelOrder[i];
    try {
      const nextParams: Record<string, unknown> = { ...params, model };
      if (model === "gemini-3.5-flash-lite" && nextParams.generation_config) {
        const cfg = nextParams.generation_config as Record<string, unknown>;
        if (cfg.thinking_level && cfg.thinking_level !== "minimal" && cfg.thinking_level !== "low") {
          nextParams.generation_config = { ...cfg, thinking_level: "low" };
        }
      }
      const result = await ai.interactions.create(
        nextParams as Parameters<typeof ai.interactions.create>[0]
      );
      return result as TextInteractionResult;
    } catch (err) {
      lastError = err;
      if (isRateLimitError(err) && i < modelOrder.length - 1) {
        console.warn(`Rate limit on ${model}; retrying with ${modelOrder[i + 1]}`);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function extractApiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; message?: string; code?: number; body?: string };
  const raw = `${anyErr?.message || "Unexpected Gemini API error."}`;
  const status =
    typeof anyErr?.status === "number"
      ? anyErr.status
      : typeof anyErr?.code === "number" && anyErr.code >= 400 && anyErr.code < 600
        ? anyErr.code
        : 500;
  if (/API_KEY_INVALID|PERMISSION_DENIED|api key/i.test(raw)) {
    return {
      status: status === 500 ? 403 : status,
      message: "Please check your GEMINI_API_KEY in the Settings > Secrets panel.",
    };
  }
  if (isRateLimitError(err)) {
    return {
      status: 429,
      message:
        "Free-tier Gemini API rate limit reached. Please retry later or select a billing-enabled API key in Settings > Secrets.",
    };
  }
  return { status, message: raw };
}

const app = express();
app.use(express.json({ limit: "45mb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// 1. Generate structured Vastu Report + 3D floor-plan layout
app.post("/api/vastu-report", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const { config, language = "en", layoutImage, homePhoto, roomMediaSummaries } = req.body ?? {};
    if (!config) {
      res.status(400).json({ error: "Missing home configuration." });
      return;
    }

    const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
    const isDoubleFloor =
      String(config.homeType || "").toLowerCase().includes("double") ||
      String(config.customHomeType || "").toLowerCase().includes("double") ||
      String(config.customHomeType || "").toLowerCase().includes("duplex");

    const promptText = `
You are an expert Vastu Shastra architect and modern residential interior planner.
Generate a comprehensive, practical, structured Vastu Shastra architectural report and a 3D-ready room layout plan for the following home.

IMPORTANT LANGUAGE REQUIREMENT:
Write ALL user-facing prose (headline, summary, voiceSummary, entranceAnalysis, windowsAnalysis, room notes/remedies, elements notes, styleRecommendations, remedies, and room display labels) strictly in ${langInfo.name}.
Keep enum values ("ideal", "neutral", "attention", roomType keys, directionZone codes like "N", "NE", "E", "SE", "S", "SW", "W", "NW", "CENTER") in English exactly as specified by the JSON schema.

HOME CONFIGURATION:
- Building type: ${config.customHomeType?.trim() || config.homeType || "Single floor"}
- Plot / floor dimensions: ${config.length} ft (East-West or North-South depth) x ${config.width} ft
- Total floors to plan: ${isDoubleFloor ? "2 floors (floor 0 = Ground, floor 1 = First)" : "1 floor (floor 0 = Ground)"}
- Main door direction: ${config.mainDoorDirection}
- Window positions: ${(config.windows || []).join(", ") || "None specified"}
- Required rooms: Bedrooms=${config.rooms?.bedroom ?? 1}, Bathrooms=${config.rooms?.bathroom ?? 1}, Kitchen=${config.rooms?.kitchen ?? 1}, Hall=${config.rooms?.hall ?? 1}${config.customRooms?.length ? `, Custom Rooms: ${config.customRooms.join(", ")}` : ""}
- User-selected room direction allocations (Indian Vastu): ${JSON.stringify(config.roomAllocations || {})}
- Furniture requested: ${[...(config.furniture || []), ...(config.customFurniture || [])].join(", ") || "Standard essentials"}
- User-selected furniture direction allocations (Indian Vastu): ${JSON.stringify(config.furnitureAllocations || {})}
- Interior style preference: ${config.style || "Modern"}
${layoutImage ? "- An existing layout image/document is attached. Inspect it carefully and factor any visible room arrangement into your guidance." : ""}
${homePhoto ? "- A photo of the home/interior is attached. Observe lighting, colors, finishes, or clutter and include specific suggestions in your report." : ""}
${roomMediaSummaries ? `- Room-by-room photo/video analysis already observed: ${JSON.stringify(roomMediaSummaries)}. Incorporate those findings naturally into your report and remedies.` : ""}

IMPORTANT: Respect each room's user-allocated direction when placing it in the normalized 3D floor-plan grid and honestly evaluate whether that chosen direction is "ideal", "neutral", or "attention" according to authentic Indian Vastu Shastra, giving a practical remedy if any room or furniture item is in a non-ideal direction.

FLOOR-PLAN COORDINATE RULES (CRITICAL for 3D rendering):
- Use normalized floor coordinates from 0.0 to 1.0 inside each floor slab:
  - x = 0.0 is WEST edge, x = 1.0 is EAST edge
  - z = 0.0 is NORTH edge, z = 1.0 is SOUTH edge
- Every room box has top-left (northwest) corner "x" and "z", plus "w" (east-west width) and "d" (north-south depth).
- Ensure x >= 0, z >= 0, x + w <= 1.0, z + d <= 1.0, and rooms on the same floor tile cleanly with minimal or zero overlap while leaving realistic circulation.
- Follow authentic Vastu Shastra placement rules:
  - Kitchen -> SE (Agni) preferred, or NW fallback
  - Master Bedroom -> SW preferred
  - Other Bedrooms -> W, NW, or S
  - Living / Hall -> N, NE, E, or CENTER
  - Bathroom / Toilet -> NW or W (avoid NE and SW)
  - Pooja / Prayer -> NE preferred
  - Study / Office -> W, N, or NE
  - Dining -> W or E near kitchen
  - Staircase (if 2 floors) -> S, SW, or W
- Set "roomType" to one of: "hall", "bedroom", "master_bedroom", "kitchen", "bathroom", "dining", "pooja", "study", "balcony", "staircase", "office", "shop", "other".
- Keep "voiceSummary" rich and natural (4 to 6 warm, clear sentences summarizing the entrance, room placements, and top remedies, suitable for voiceover playback in ${langInfo.name}).
- Set "overallScore" between 45 and 98 reflecting authentic Vastu compliance of the inputs (main door, windows, dimensions ratio, and room mix).
`;

    const contentBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
      | { type: "document"; mime_type: string; data: string }
    > = [];

    const layoutAsset = parseDataUrl(layoutImage);
    if (layoutAsset) {
      if (layoutAsset.mimeType === "application/pdf") {
        contentBlocks.push({
          type: "document",
          mime_type: "application/pdf",
          data: layoutAsset.data,
        });
      } else {
        contentBlocks.push({
          type: "image",
          mime_type: layoutAsset.mimeType,
          data: layoutAsset.data,
        });
      }
    }

    const photoAsset = parseDataUrl(homePhoto);
    if (photoAsset && photoAsset.mimeType.startsWith("image/")) {
      contentBlocks.push({
        type: "image",
        mime_type: photoAsset.mimeType,
        data: photoAsset.data,
      });
    }

    contentBlocks.push({ type: "text", text: promptText });

    const interaction = await createTextInteractionWithFallback(
      {
        input: contentBlocks,
        store: false,
        generation_config: { thinking_level: "low" },
        response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            headline: { type: "string" },
            overallScore: { type: "integer" },
            summary: { type: "string" },
            voiceSummary: { type: "string" },
            entranceAnalysis: {
              type: "object",
              properties: {
                direction: { type: "string" },
                status: { type: "string", enum: ["ideal", "neutral", "attention"] },
                title: { type: "string" },
                detail: { type: "string" },
              },
              required: ["direction", "status", "title", "detail"],
            },
            windowsAnalysis: { type: "string" },
            dimensionRatioNote: { type: "string" },
            elements: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  element: { type: "string" },
                  direction: { type: "string" },
                  balance: { type: "string", enum: ["ideal", "neutral", "attention"] },
                  note: { type: "string" },
                },
                required: ["element", "direction", "balance", "note"],
              },
            },
            rooms: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  roomType: {
                    type: "string",
                    enum: [
                      "hall",
                      "bedroom",
                      "master_bedroom",
                      "kitchen",
                      "bathroom",
                      "dining",
                      "pooja",
                      "study",
                      "balcony",
                      "staircase",
                      "office",
                      "shop",
                      "other",
                    ],
                  },
                  floor: { type: "integer" },
                  x: { type: "number" },
                  z: { type: "number" },
                  w: { type: "number" },
                  d: { type: "number" },
                  directionZone: {
                    type: "string",
                    enum: ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "CENTER"],
                  },
                  status: { type: "string", enum: ["ideal", "neutral", "attention"] },
                  vastuNote: { type: "string" },
                  remedy: { type: "string" },
                },
                required: [
                  "id",
                  "name",
                  "roomType",
                  "floor",
                  "x",
                  "z",
                  "w",
                  "d",
                  "directionZone",
                  "status",
                  "vastuNote",
                  "remedy",
                ],
              },
            },
            remedies: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  priority: { type: "string", enum: ["high", "medium", "low"] },
                  description: { type: "string" },
                },
                required: ["title", "priority", "description"],
              },
            },
            styleRecommendations: {
              type: "object",
              properties: {
                palette: { type: "array", items: { type: "string" } },
                materials: { type: "array", items: { type: "string" } },
                lightingNote: { type: "string" },
                furnitureNote: { type: "string" },
              },
              required: ["palette", "materials", "lightingNote", "furnitureNote"],
            },
          },
          required: [
            "headline",
            "overallScore",
            "summary",
            "voiceSummary",
            "entranceAnalysis",
            "windowsAnalysis",
            "dimensionRatioNote",
            "elements",
            "rooms",
            "remedies",
            "styleRecommendations",
          ],
        },
      },
      },
      ["gemini-helium", "gemini-3.5-flash-lite"]
    );

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: "Empty response from Gemini API." });
      return;
    }

    const report = safeJsonParse(jsonText);
    res.json({ report, language });
  } catch (err) {
    const mapped = extractApiError(err);
    console.error("Error in /api/vastu-report:", err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 2. Voice command parser + optional Gemini audio transcription
app.post("/api/voice-command", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const {
      transcript: rawTranscript,
      audioBase64,
      mimeType,
      imageDataUrl,
      currentConfig,
      language = "en",
    } = req.body ?? {};
    let transcript = typeof rawTranscript === "string" ? rawTranscript.trim() : "";

    const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
    const attachedPhoto = parseDataUrl(imageDataUrl);

    if (!transcript && audioBase64) {
      const transcribeInteraction = await audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: audioBase64,
            mime_type: mimeType || "audio/webm",
          },
          {
            type: "text",
            text: `Transcribe the spoken audio strictly in ${langInfo.name} (${langInfo.bcp47}). Preserve native script when the speaker uses ${langInfo.name}.`,
          },
        ],
        store: false,
      });
      transcript = transcribeInteraction.output_text?.trim() || "";
    }

    if (!transcript && attachedPhoto) {
      transcript = "Analyze this uploaded photo according to Indian Vastu Shastra and suggest practical updates.";
    }

    if (!transcript) {
      res.status(400).json({ error: "No speech, text, or photo provided. Please try again." });
      return;
    }

    const systemInstruction = `You are the voice and vision assistant inside VastuZen Home Designer, an architectural Vastu & 3D floor-plan app.
Interpret the user's spoken/typed request and any attached photo (floor plan, room photo, or exterior photo). Update the app configuration if requested, trigger UI actions if requested, and reply concisely (1-3 friendly natural sentences) in the active response language.
If the user attached a photo, inspect what is visible (rooms, lighting, furniture, colors, entrance, or layout) and give specific Indian Vastu observations or extract room counts/style/directions into updates.
If the user explicitly asks to switch the app language (e.g., to Hindi, Telugu, Tamil, Kannada, Spanish, or English), set updates.language to the matching code ("en", "hi", "te", "ta", "kn", "es") and reply in THAT new language. Otherwise reply in ${langInfo.name}.
Allowed directions: "North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West".
Allowed homeType: "Apartment", "Single floor", "Double floor", "Office", "Shop".
Allowed style: "Modern", "Minimalist", "Traditional", "Luxury".
Allowed furniture: "Bed", "Sofa", "Wardrobe", "Table", "TV Unit", "Desk", "Chair".
Only include fields inside "updates" that the user actually asked to change or that are clearly visible in the photo. Omit unchanged fields completely.
If the user asks to allocate/auto-place everything according to Indian Vastu, set action="auto_allocate_vastu".
If the user places a specific room (keys like "hall_1", "kitchen_1", "bedroom_1", "bedroom_2", "bathroom_1", or "custom_<name>") in a direction, set updates.roomAllocations.
If the user places a specific furniture item (e.g. "Bed", "Sofa", "Wardrobe", "Table", "TV Unit", "Desk", "Chair") in a direction, set updates.furnitureAllocations.
If the user asks a general Vastu question (like "where should the kitchen be?"), answer accurately with action="none" and updates={}.`;

    const inputBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
    > = [];
    if (attachedPhoto && attachedPhoto.mimeType.startsWith("image/")) {
      inputBlocks.push({
        type: "image",
        mime_type: attachedPhoto.mimeType,
        data: attachedPhoto.data,
      });
    }
    inputBlocks.push({
      type: "text",
      text: `Current app config JSON: ${JSON.stringify(currentConfig)}\n\nUser said: "${transcript}"`,
    });

    const interaction = await createTextInteractionWithFallback(
      {
        system_instruction: systemInstruction,
        input: inputBlocks,
        store: false,
        generation_config: { thinking_level: "minimal" },
        response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            reply: { type: "string" },
            action: {
              type: "string",
              enum: [
                "none",
                "generate_report",
                "view_3d",
                "view_report",
                "view_compass",
                "camera_iso",
                "camera_top",
                "camera_front",
                "toggle_explode",
                "auto_allocate_vastu",
                "reset_form",
              ],
            },
            updates: {
              type: "object",
              properties: {
                language: { type: "string", enum: ["en", "hi", "te", "ta", "kn", "es"] },
                homeType: {
                  type: "string",
                  enum: ["Apartment", "Single floor", "Double floor", "Office", "Shop"],
                },
                customHomeType: { type: "string" },
                length: { type: "number" },
                width: { type: "number" },
                mainDoorDirection: {
                  type: "string",
                  enum: [
                    "North",
                    "North-East",
                    "East",
                    "South-East",
                    "South",
                    "South-West",
                    "West",
                    "North-West",
                  ],
                },
                addWindows: { type: "array", items: { type: "string" } },
                removeWindows: { type: "array", items: { type: "string" } },
                bedroomCount: { type: "integer" },
                bathroomCount: { type: "integer" },
                kitchenCount: { type: "integer" },
                hallCount: { type: "integer" },
                addCustomRooms: { type: "array", items: { type: "string" } },
                addFurniture: { type: "array", items: { type: "string" } },
                addCustomFurniture: { type: "array", items: { type: "string" } },
                style: {
                  type: "string",
                  enum: ["Modern", "Minimalist", "Traditional", "Luxury"],
                },
                roomAllocations: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      roomKey: { type: "string" },
                      direction: {
                        type: "string",
                        enum: [
                          "North",
                          "North-East",
                          "East",
                          "South-East",
                          "South",
                          "South-West",
                          "West",
                          "North-West",
                        ],
                      },
                    },
                    required: ["roomKey", "direction"],
                  },
                },
                furnitureAllocations: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      item: { type: "string" },
                      direction: {
                        type: "string",
                        enum: [
                          "North",
                          "North-East",
                          "East",
                          "South-East",
                          "South",
                          "South-West",
                          "West",
                          "North-West",
                        ],
                      },
                    },
                    required: ["item", "direction"],
                  },
                },
              },
            },
          },
          required: ["reply", "action", "updates"],
        },
      },
      },
      ["gemini-3.5-flash-lite", "gemini-helium"]
    );

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: "Empty response from Gemini API." });
      return;
    }

    const parsed = JSON.parse(jsonText);
    // Convert allocation arrays into maps cleanly
    const rawUpdates = parsed.updates || {};
    const normalizedUpdates = { ...rawUpdates };
    if (Array.isArray(rawUpdates.roomAllocations)) {
      const map: Record<string, string> = {};
      rawUpdates.roomAllocations.forEach((entry: { roomKey: string; direction: string }) => {
        if (entry?.roomKey && entry?.direction) map[entry.roomKey] = entry.direction;
      });
      normalizedUpdates.roomAllocations = map;
    }
    if (Array.isArray(rawUpdates.furnitureAllocations)) {
      const map: Record<string, string> = {};
      rawUpdates.furnitureAllocations.forEach((entry: { item: string; direction: string }) => {
        if (entry?.item && entry?.direction) map[entry.item] = entry.direction;
      });
      normalizedUpdates.furnitureAllocations = map;
    }

    res.json({
      transcript,
      reply: parsed.reply,
      action: parsed.action || "none",
      updates: normalizedUpdates,
    });
  } catch (err) {
    const mapped = extractApiError(err);
    console.error("Error in /api/voice-command:", err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 3. Text-to-Speech via Gemini 3.8 Flash Lite TTS
app.post("/api/tts", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const { text, language = "en", sourceLanguage } = req.body ?? {};
    const rawText = typeof text === "string" ? text.trim().slice(0, 1800) : "";
    if (!rawText) {
      res.status(400).json({ error: "Text is required for speech synthesis." });
      return;
    }

    const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
    const rawCacheKey = hashKey(`${language}|${sourceLanguage || ""}|${rawText}`);
    const cachedRaw = ttsCache.get(rawCacheKey);
    if (cachedRaw) {
      res.json({
        audioBase64: cachedRaw.audioBase64,
        mimeType: cachedRaw.mimeType,
        spokenText: cachedRaw.spokenText,
        language,
      });
      return;
    }

    let spokenText = rawText;

    // Ensure audio is spoken strictly in the user's currently selected language
    if (sourceLanguage && sourceLanguage !== language) {
      const translateRes = await createTextInteractionWithFallback(
        {
          input: `Translate the following Vastu summary naturally and accurately into ${langInfo.name}. Output only the translated spoken text, with no quotes or preamble.\n\n${rawText}`,
          generation_config: { thinking_level: "minimal" },
          store: false,
        },
        ["gemini-3.5-flash-lite", "gemini-helium"]
      );
      if (translateRes.output_text?.trim()) {
        spokenText = translateRes.output_text.trim().slice(0, 1800);
      }
    }

    const spokenCacheKey = hashKey(`${language}|${spokenText}`);
    const cachedSpoken = ttsCache.get(spokenCacheKey);
    if (cachedSpoken) {
      setBoundedCache(ttsCache, rawCacheKey, cachedSpoken, 40);
      res.json({
        audioBase64: cachedSpoken.audioBase64,
        mimeType: cachedSpoken.mimeType,
        spokenText: cachedSpoken.spokenText,
        language,
      });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: spokenText,
          annotations: [
            {
              type: "speech_metadata",
              style: `Warm, calm, clear architectural advisor speaking naturally in ${langInfo.name}`,
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: langInfo.bcp47,
            voice: "Kore",
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "No audio returned by TTS model." });
      return;
    }

    const payload = {
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      spokenText,
    };
    setBoundedCache(ttsCache, rawCacheKey, payload, 40);
    setBoundedCache(ttsCache, spokenCacheKey, payload, 40);

    res.json({
      audioBase64: payload.audioBase64,
      mimeType: payload.mimeType,
      spokenText: payload.spokenText,
      language,
    });
  } catch (err) {
    const mapped = extractApiError(err);
    console.error("Error in /api/tts:", err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 4. Individual Room 3D Furniture Placement using Photo + Video (or keyframes) + Indian Vastu
app.post("/api/room-layout", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const {
      config,
      roomSlot,
      roomDirection,
      selectedItems = [],
      itemAllocations = {},
      roomPhoto,
      roomVideo,
      videoKeyframes = [],
      language = "en",
    } = req.body ?? {};

    if (!roomSlot || !Array.isArray(selectedItems) || selectedItems.length === 0) {
      res.status(400).json({ error: "Please select a room and at least one furniture item." });
      return;
    }

    const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
    const inputBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
      | { type: "video"; mime_type: string; data: string }
    > = [];

    const photoAsset = parseDataUrl(roomPhoto);
    if (photoAsset && photoAsset.mimeType.startsWith("image/")) {
      inputBlocks.push({
        type: "image",
        mime_type: photoAsset.mimeType,
        data: photoAsset.data,
      });
    }

    const videoAsset = parseDataUrl(roomVideo);
    if (videoAsset && videoAsset.mimeType.startsWith("video/")) {
      inputBlocks.push({
        type: "video",
        mime_type: videoAsset.mimeType,
        data: videoAsset.data,
      });
    } else if (Array.isArray(videoKeyframes) && videoKeyframes.length > 0) {
      videoKeyframes.slice(0, 4).forEach((frameUrl: string) => {
        const kf = parseDataUrl(frameUrl);
        if (kf && kf.mimeType.startsWith("image/")) {
          inputBlocks.push({
            type: "image",
            mime_type: kf.mimeType,
            data: kf.data,
          });
        }
      });
    }

    const promptText = `
You are an expert Indian Vastu Shastra interior architect.
Plan the optimal 3D placement for every selected item inside this specific room, inspecting any attached room photo and room video/keyframes carefully.

LANGUAGE REQUIREMENT:
Write summary, mediaInsights, placement notes, and remedies strictly in ${langInfo.name}.
Keep item names, direction strings ("North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West"), directionZone codes ("N", "NE", "E", "SE", "S", "SW", "W", "NW", "CENTER"), and status ("ideal", "neutral", "attention") in English.

BUILDING & ROOM CONTEXT:
- Building type: ${config?.customHomeType?.trim() || config?.homeType || "Single floor"} (${config?.length || 40} ft x ${config?.width || 30} ft)
- Main door direction: ${config?.mainDoorDirection || "East"}
- Interior style: ${config?.style || "Modern"}
- Room: ${roomSlot.label} (type: ${roomSlot.roomType})
- Room's compass zone in home: ${roomDirection || "South-West"}
- Selected items to place inside this room: ${JSON.stringify(selectedItems)}
- User's current direction preference per item: ${JSON.stringify(itemAllocations)}
- Uploaded photo attached: ${photoAsset ? "YES" : "NO"}
- Uploaded video/frames attached: ${videoAsset || (videoKeyframes?.length ?? 0) > 0 ? "YES" : "NO"}

NORMALIZED 3D ROOM COORDINATE SYSTEM:
- x = 0.0 is WEST wall, x = 1.0 is EAST wall
- z = 0.0 is NORTH wall, z = 1.0 is SOUTH wall
- Keep every item safely inside x in [0.14, 0.86] and z in [0.14, 0.86], well-spaced so items do NOT overlap!
- Set "rotationDeg" so the item faces naturally into the room according to Indian Vastu:
  - 0 = faces South (+Z) / headboard against North wall
  - 180 = faces North (-Z) / headboard against South wall
  - 90 = faces East (+X) / back against West wall
  - -90 = faces West (-X) / back against East wall
- Authentic Indian Vastu rules to enforce:
  - Bed: SW corner, headboard against South (180) or West (90) wall
  - Wardrobe: SW/S/W heavy wall, opening toward North (180) or East (90)
  - Stove: SE corner, cook faces East
  - Sink: NE or North corner, away from stove
  - Fridge: SE or NW
  - Sofa: SW/W/S walls, seating facing North (180) or East (90)
  - TV Unit: SE or East wall
  - Pooja Altar / Brass Lamps: NE corner
  - Desk / Chair: Sit facing North or East
  - Mirror: North or East wall (avoid opposite Bed)
  - Aquarium / Water: NE or North
  - Shoe Rack: W or NW
- In "mediaInsights", briefly describe what you observed in the uploaded room photo/video (lighting, wall color, current layout, clutter, window glow). If no media was attached, state a concise room orientation guideline based on ${roomDirection}.
`;

    inputBlocks.push({ type: "text", text: promptText });

    const callRoomLayout = async (blocks: typeof inputBlocks) => {
      return createTextInteractionWithFallback(
        {
          input: blocks,
          store: false,
          generation_config: { thinking_level: "low" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                mediaInsights: { type: "string" },
                placements: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      item: { type: "string" },
                      x: { type: "number" },
                      z: { type: "number" },
                      rotationDeg: { type: "number" },
                      direction: {
                        type: "string",
                        enum: [
                          "North",
                          "North-East",
                          "East",
                          "South-East",
                          "South",
                          "South-West",
                          "West",
                          "North-West",
                        ],
                      },
                      directionZone: {
                        type: "string",
                        enum: ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "CENTER"],
                      },
                      status: { type: "string", enum: ["ideal", "neutral", "attention"] },
                      note: { type: "string" },
                    },
                    required: [
                      "item",
                      "x",
                      "z",
                      "rotationDeg",
                      "direction",
                      "directionZone",
                      "status",
                      "note",
                    ],
                  },
                },
                remedies: { type: "array", items: { type: "string" } },
              },
              required: ["summary", "mediaInsights", "placements", "remedies"],
            },
          },
        },
        ["gemini-helium", "gemini-3.5-flash-lite"]
      );
    };

    let interaction;
    try {
      interaction = await callRoomLayout(inputBlocks);
    } catch (videoErr) {
      // Fallback: if raw inline video failed decoding on Gemini, retry with extracted JPEG keyframes
      const hasInlineVideo = inputBlocks.some((b) => b.type === "video");
      if (hasInlineVideo && Array.isArray(videoKeyframes) && videoKeyframes.length > 0) {
        const fallbackBlocks = inputBlocks.filter((b) => b.type !== "video");
        const frameBlocks: typeof inputBlocks = [];
        videoKeyframes.slice(0, 4).forEach((frameUrl: string) => {
          const kf = parseDataUrl(frameUrl);
          if (kf && kf.mimeType.startsWith("image/")) {
            frameBlocks.push({
              type: "image",
              mime_type: kf.mimeType,
              data: kf.data,
            });
          }
        });
        interaction = await callRoomLayout([...frameBlocks, ...fallbackBlocks]);
      } else {
        throw videoErr;
      }
    }

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: "Empty response from Gemini API." });
      return;
    }

    const parsed = safeJsonParse<{
      summary?: string;
      mediaInsights?: string;
      placements?: Array<{
        item: string;
        x: number;
        z: number;
        rotationDeg: number;
        direction: string;
        directionZone: string;
        status: string;
        note: string;
      }>;
      remedies?: string[];
    }>(jsonText);

    const safePlacements = (Array.isArray(parsed.placements) ? parsed.placements : []).map((p) => ({
      ...p,
      x: Math.max(0.14, Math.min(0.86, Number(p.x) || 0.5)),
      z: Math.max(0.14, Math.min(0.86, Number(p.z) || 0.5)),
      rotationDeg: Number.isFinite(Number(p.rotationDeg)) ? Number(p.rotationDeg) : 0,
    }));

    res.json({
      layout: {
        roomKey: roomSlot.key,
        roomLabel: roomSlot.label,
        roomDirection: roomDirection || "South-West",
        summary: parsed.summary || "",
        mediaInsights: parsed.mediaInsights || "",
        placements: safePlacements,
        remedies: Array.isArray(parsed.remedies) ? parsed.remedies : [],
        generatedAt: Date.now(),
        language,
      },
    });
  } catch (err) {
    const mapped = extractApiError(err);
    console.error("Error in /api/room-layout:", err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 5. Translate an existing Vastu Report strictly into the newly selected language
app.post("/api/translate-report", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const { report, targetLanguage = "en", sourceLanguage } = req.body ?? {};
    if (!report) {
      res.status(400).json({ error: "Missing report to translate." });
      return;
    }

    if (sourceLanguage && sourceLanguage === targetLanguage) {
      res.json({ report, language: targetLanguage });
      return;
    }

    const langInfo = LANGUAGE_META[targetLanguage] ?? LANGUAGE_META.en;
    const cacheKey = hashKey(`${targetLanguage}|${JSON.stringify(report)}`);
    const cached = translationCache.get(cacheKey);
    if (cached) {
      res.json({ report: cached, language: targetLanguage });
      return;
    }

    const interaction = await createTextInteractionWithFallback(
      {
        input: `Translate ALL human-readable prose fields of the following Vastu architectural report JSON accurately and naturally into ${langInfo.name}.
Preserve EXACTLY all numeric fields (overallScore, floor, x, z, w, d), all IDs, and all enum values (status/balance: "ideal" | "neutral" | "attention", priority: "high" | "medium" | "low", roomType, directionZone).
Return valid JSON matching the exact same structure.

${JSON.stringify(report)}`,
        store: false,
        generation_config: { thinking_level: "minimal" },
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
      },
      ["gemini-3.5-flash-lite", "gemini-helium"]
    );

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: "Empty translation response from Gemini API." });
      return;
    }

    const translated = safeJsonParse<Record<string, unknown>>(jsonText);

    // Safely merge onto original report structure so no missing nested object or enum can break UI
    const merged = {
      ...report,
      headline: typeof translated.headline === "string" ? translated.headline : report.headline,
      summary: typeof translated.summary === "string" ? translated.summary : report.summary,
      voiceSummary:
        typeof translated.voiceSummary === "string"
          ? translated.voiceSummary
          : report.voiceSummary,
      windowsAnalysis:
        typeof translated.windowsAnalysis === "string"
          ? translated.windowsAnalysis
          : report.windowsAnalysis,
      dimensionRatioNote:
        typeof translated.dimensionRatioNote === "string"
          ? translated.dimensionRatioNote
          : report.dimensionRatioNote,
      entranceAnalysis: {
        ...report.entranceAnalysis,
        ...(translated.entranceAnalysis && typeof translated.entranceAnalysis === "object"
          ? {
              direction:
                (translated.entranceAnalysis as Record<string, unknown>).direction ??
                report.entranceAnalysis?.direction,
              title:
                (translated.entranceAnalysis as Record<string, unknown>).title ??
                report.entranceAnalysis?.title,
              detail:
                (translated.entranceAnalysis as Record<string, unknown>).detail ??
                report.entranceAnalysis?.detail,
              status: report.entranceAnalysis?.status || "neutral",
            }
          : {}),
      },
      elements: Array.isArray(report.elements)
        ? report.elements.map((orig: Record<string, unknown>, idx: number) => {
            const tEl = Array.isArray(translated.elements)
              ? (translated.elements[idx] as Record<string, unknown> | undefined)
              : undefined;
            return {
              ...orig,
              element: typeof tEl?.element === "string" ? tEl.element : orig.element,
              direction: typeof tEl?.direction === "string" ? tEl.direction : orig.direction,
              note: typeof tEl?.note === "string" ? tEl.note : orig.note,
              balance: orig.balance,
            };
          })
        : [],
      rooms: Array.isArray(report.rooms)
        ? report.rooms.map((orig: Record<string, unknown>, idx: number) => {
            const tRm = Array.isArray(translated.rooms)
              ? (translated.rooms[idx] as Record<string, unknown> | undefined)
              : undefined;
            return {
              ...orig,
              name: typeof tRm?.name === "string" ? tRm.name : orig.name,
              vastuNote: typeof tRm?.vastuNote === "string" ? tRm.vastuNote : orig.vastuNote,
              remedy: typeof tRm?.remedy === "string" ? tRm.remedy : orig.remedy,
            };
          })
        : [],
      remedies: Array.isArray(report.remedies)
        ? report.remedies.map((orig: Record<string, unknown>, idx: number) => {
            const tRem = Array.isArray(translated.remedies)
              ? (translated.remedies[idx] as Record<string, unknown> | undefined)
              : undefined;
            return {
              ...orig,
              title: typeof tRem?.title === "string" ? tRem.title : orig.title,
              description:
                typeof tRem?.description === "string" ? tRem.description : orig.description,
              priority: orig.priority,
            };
          })
        : [],
      styleRecommendations: {
        ...report.styleRecommendations,
        ...(translated.styleRecommendations && typeof translated.styleRecommendations === "object"
          ? {
              palette: Array.isArray(
                (translated.styleRecommendations as Record<string, unknown>).palette
              )
                ? (translated.styleRecommendations as Record<string, unknown>).palette
                : report.styleRecommendations?.palette,
              materials: Array.isArray(
                (translated.styleRecommendations as Record<string, unknown>).materials
              )
                ? (translated.styleRecommendations as Record<string, unknown>).materials
                : report.styleRecommendations?.materials,
              lightingNote:
                typeof (translated.styleRecommendations as Record<string, unknown>).lightingNote ===
                "string"
                  ? (translated.styleRecommendations as Record<string, unknown>).lightingNote
                  : report.styleRecommendations?.lightingNote,
              furnitureNote:
                typeof (translated.styleRecommendations as Record<string, unknown>).furnitureNote ===
                "string"
                  ? (translated.styleRecommendations as Record<string, unknown>).furnitureNote
                  : report.styleRecommendations?.furnitureNote,
            }
          : {}),
      },
    };

    setBoundedCache(translationCache, cacheKey, merged, 30);
    res.json({ report: merged, language: targetLanguage });
  } catch (err) {
    const mapped = extractApiError(err);
    console.error("Error in /api/translate-report:", err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`VastuZen server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
