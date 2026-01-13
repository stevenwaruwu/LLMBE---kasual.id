import 'dotenv/config';
import { Router, Request, Response } from "express";
import fetch from "node-fetch";
import { db } from "../db";
import { materials } from "../../shared/schema";
import { sql } from "drizzle-orm";

const aiRouter = Router();

// Ambil dari .env
const API_KEY = process.env.GROQ_API_KEY!;
const API_URL = process.env.GROQ_API_URL!;
const MODEL = process.env.GROQ_MODEL!;

// Memory sederhana per session
const sessionMemory: Record<string, any[]> = {};

function safeJSONParse(str: string) {
  try { return JSON.parse(str); } catch { return null; }
}

// Konversi unit
function convertUnit(value: number, from: string, to: string) {
  from = from.toLowerCase(); to = to.toLowerCase();
  if (from === "yards" && to === "meter") return value * 0.9144;
  if (from === "spools" && to === "meter") return value * 110;
  return value; // unit sama
}

aiRouter.post("/chat", async (req: Request, res: Response) => {
  try {
    const { prompt, sessionId } = req.body;
    if (!prompt || !sessionId)
      return res.status(400).json({ error: "Prompt & sessionId required" });

    const history = sessionMemory[sessionId] || [];
    const context = history.map(h => `User: ${h.user}\nBot: ${h.bot}`).join("\n");
    const promptWithContext = context ? context + `\nUser: ${prompt}` : prompt;

    // ===== 1. Detect intent =====
    const intentPrompt = `
You are an assistant that detects if user asks about material stock or unit conversion.
Return JSON only:
{"action": "check_stock" | "convert_units" | "general_chat", "material": "", "from_unit": "", "to_unit": ""}
User: ${promptWithContext}
`;

    const intentResp = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({ model: MODEL, input: intentPrompt }),
    });

    if (!intentResp.ok) return res.status(intentResp.status).json({ error: await intentResp.text() });

    const intentData = await intentResp.json();
    let intentText = "";
    if (Array.isArray(intentData.output)) {
      for (const item of intentData.output) {
        if (Array.isArray(item.content)) {
          for (const c of item.content) if (c.type === "output_text" && c.text) intentText += c.text;
        }
      }
    }

    const intentJSON = safeJSONParse(intentText);
    if (!intentJSON) return res.json({ generated_text: "Maaf, saya tidak paham maksud Anda." });

    // ===== Material terakhir dari session =====
    let materialName = intentJSON.material?.trim();
    if (!materialName && history.length > 0) {
      const lastMaterial = [...history].reverse().find(h => h.material);
      if (lastMaterial) materialName = lastMaterial.material;
    }

    // ===== Ambil stok dari DB =====
    let materialRow;
    if (materialName) {
      const rows = await db.select().from(materials).where(sql`${materials.name} ILIKE ${materialName}`);
      if (rows.length > 0) materialRow = rows[0];
    }

    // ===== Konfirmasi angka =====
    const confirmMatch = prompt.match(/(\d+\.?\d*)\s*(yards|meter|spools)/i);
    if (confirmMatch && materialRow) {
      const userValue = parseFloat(confirmMatch[1]);
      const userUnit = confirmMatch[2].toLowerCase();
      const stock = materialRow.quantity;
      const stockUnit = materialRow.unit.toLowerCase();
      const stockInUserUnit = convertUnit(stock, stockUnit, userUnit);

      const reply = Math.abs(userValue - stockInUserUnit) < 0.01
        ? "Iya, benar."
        : `Bukan. Saat ini stok ${materialRow.name} ada ${stock} ${materialRow.unit}`;

      sessionMemory[sessionId] = sessionMemory[sessionId] || [];
      sessionMemory[sessionId].push({ user: prompt, bot: reply, material: materialName });
      return res.json({ generated_text: reply });
    }

    // ===== Check stock =====
    if (intentJSON.action === "check_stock" && materialRow) {
      let reply = `Stok ${materialRow.name} saat ini: ${materialRow.quantity} ${materialRow.unit}`;
      if (materialRow.unit.toLowerCase() === "yards" && prompt.toLowerCase().includes("meter")) {
        const converted = convertUnit(materialRow.quantity, "yards", "meter");
        reply += ` (≈ ${converted.toFixed(2)} meter)`;
      }

      sessionMemory[sessionId] = sessionMemory[sessionId] || [];
      sessionMemory[sessionId].push({ user: prompt, bot: reply, material: materialRow.name });
      return res.json({ generated_text: reply });
    }

    // ===== Convert units =====
    if (intentJSON.action === "convert_units" && intentJSON.from_unit && intentJSON.to_unit && materialRow) {
      const converted = convertUnit(materialRow.quantity, intentJSON.from_unit, intentJSON.to_unit);
      const reply = `${materialRow.quantity} ${intentJSON.from_unit} ≈ ${converted.toFixed(2)} ${intentJSON.to_unit}`;
      sessionMemory[sessionId] = sessionMemory[sessionId] || [];
      sessionMemory[sessionId].push({ user: prompt, bot: reply, material: materialName });
      return res.json({ generated_text: reply });
    }

    // ===== General chat fallback =====
    const generalResp = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({ model: MODEL, input: promptWithContext }),
    });

    const generalData = await generalResp.json();
    let outputText = "";
    if (Array.isArray(generalData.output)) {
      for (const item of generalData.output) {
        if (Array.isArray(item.content)) {
          for (const c of item.content) if (c.type === "output_text" && c.text) outputText += c.text;
        }
      }
    }

    sessionMemory[sessionId] = sessionMemory[sessionId] || [];
    sessionMemory[sessionId].push({ user: prompt, bot: outputText });

    return res.json({ generated_text: outputText });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});

export default aiRouter;
