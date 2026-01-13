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

// Memory per session
const sessionMemory: Record<string, any[]> = {};

// Safe JSON parse
function safeJSONParse(str: string) {
  try { return JSON.parse(str); } catch { return null; }
}

// Unit conversion
function convertUnit(value: number, from: string, to: string) {
  from = from.toLowerCase(); to = to.toLowerCase();
  if (from === "yards" && to === "meter") return value * 0.9144;
  if (from === "meter" && to === "yards") return value / 0.9144;
  if (from === "spools" && to === "meter") return value * 110;
  if (from === "meter" && to === "spools") return value / 110;
  return value;
}

// Normalize DB row
function normalizeMaterial(row: any) {
  return { name: row.name, unit: row.unit, quantity: row.quantity, description: row.description || "" };
}

// Format product list as numbered list
function formatProductList(rows: any[]) {
  if (!rows.length) return "Tidak ada produk.";
  return rows.map((r, i) => `${i + 1}. ${r.name}`).join("\n");
}

// Detect check_stock subtype
function detectCheckStockSubtype(prompt: string) {
  const lower = prompt.toLowerCase();
  const fullKeywords = ["ada?", "adakah", "ada tidak", "stok ada", "apakah ada","tersedia?", "apakah tersedia","ada ketersediaan","apakah barang tersedia","barang ada","barang tersedia"];
  for (const kw of fullKeywords) if (lower.includes(kw)) return "full";
  const valueKeywords = ["sisa berapa", "jumlah stok", "stok tersisa", "berapa stock","berapa stok", "stok sekarang", "tersisa berapa","stock quantity", "sisa quantity", "stock left"];
  for (const kw of valueKeywords) if (lower.includes(kw)) return "value";
  return "full";
}

// Call LLM
async function callLLM(prompt: string) {
  const resp = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({ model: MODEL, input: prompt }),
  });

  if (!resp.ok) throw new Error(`LLM request failed: ${resp.statusText}`);
  const data = await resp.json();
  let outputText = "";
  if (Array.isArray(data.output)) {
    for (const item of data.output) {
      if (Array.isArray(item.content)) {
        for (const c of item.content) if (c.type === "output_text" && c.text) outputText += c.text;
      }
    }
  }
  return outputText.trim();
}

aiRouter.post("/chat", async (req: Request, res: Response) => {
  try {
    const { prompt, sessionId } = req.body;
    if (!prompt || !sessionId) return res.status(400).json({ error: "Prompt & sessionId required" });

    sessionMemory[sessionId] = sessionMemory[sessionId] || [];
    const history = sessionMemory[sessionId];
    const context = history.map(h => `User: ${h.user}\nBot: ${h.bot}`).join("\n");
    const promptWithContext = context ? context + `\nUser: ${prompt}` : prompt;

    // ===== Step 1: Intent detection =====
    const intentPrompt = `
You are an assistant that detects if user asks about material stock (full check or value only), unit conversion, multi-criteria filter, same stock query, last material, or list all products.
Return JSON only:
{
  "action": "check_stock" | "convert_units" | "general_chat" | "filter_query" | "same_stock" | "last_material" | "list_products",
  "subtype": "full" | "value" | "",
  "material": "",
  "from_unit": "",
  "to_unit": "",
  "filter_field": "",
  "filter_operator": "",
  "filter_value": ""
}
User: ${promptWithContext}
`;
    const intentText = await callLLM(intentPrompt);
    const intentJSON = safeJSONParse(intentText);
    if (!intentJSON) return res.json({ generated_text: "Maaf, saya tidak paham maksud Anda." });

    // ===== Step 2: Determine material =====
    let materialName = intentJSON.material?.trim();
    if (!materialName && history.length > 0) {
      const lastMaterial = [...history].reverse().find(h => h.material);
      if (lastMaterial) materialName = lastMaterial.material;
    }

    let materialRow;
    if (materialName) {
      const rows = await db.select().from(materials).where(sql`${materials.name} ILIKE ${"%" + materialName + "%"}`).limit(1);
      if (rows.length > 0) materialRow = rows[0];
    }

    // ===== Step 3: Override check_stock subtype =====
    if (intentJSON.action === "check_stock") intentJSON.subtype = detectCheckStockSubtype(prompt);

    // ===== Step 4: Backend processing =====
    let rawReply = "";

    if (intentJSON.action === "list_products") {
      const rows = await db.select().from(materials);
      rawReply = formatProductList(rows.map(normalizeMaterial));
    } else if (intentJSON.action === "last_material" && materialRow) {
      rawReply = materialRow.name;
    } else if (intentJSON.action === "check_stock" && materialRow) {
      rawReply = `${materialRow.name}|${materialRow.quantity}|${materialRow.unit}`;
    } else if (intentJSON.action === "convert_units") {
      const unitMatch = prompt.match(/(\d+\.?\d*)\s*(yards|meter|spools)/i);
      const toUnitMatch = prompt.match(/ke\s*(yards|meter|spools)/i);
      if (unitMatch && toUnitMatch && materialRow) {
        const userValue = parseFloat(unitMatch[1]);
        const fromUnit = unitMatch[2].toLowerCase();
        const toUnit = toUnitMatch[1].toLowerCase();
        const converted = convertUnit(userValue, fromUnit, toUnit);
        rawReply = `${userValue} ${fromUnit} ≈ ${converted.toFixed(2)} ${toUnit}`;
      }
    } else if (intentJSON.action === "filter_query" && intentJSON.filter_field) {
      let field: any;
      switch (intentJSON.filter_field.toLowerCase()) {
        case "harga": case "unit_price": field = materials.unit_price; break;
        case "quantity": case "stok": field = materials.quantity; break;
        case "total_value": case "nilai_total": field = materials.total_value; break;
        default: field = null;
      }
      if (field) {
        const operator = intentJSON.filter_operator || "<";
        const value = parseFloat(intentJSON.filter_value || "0");
        const rows = await db.select().from(materials).where(sql`${field} ${sql.raw(operator)} ${value}`);
        rawReply = formatProductList(rows.map(normalizeMaterial));
      }
    } else if (intentJSON.action === "same_stock" && materialRow) {
      const sameStockRows = await db.select().from(materials).where(sql`${materials.quantity} = ${materialRow.quantity}`).where(sql`${materials.name} != ${materialRow.name}`);
      rawReply = formatProductList(sameStockRows.map(normalizeMaterial));
    }

    // ===== Step 5: Normalisasi jawaban =====
    let finalReply = rawReply;
    if (rawReply) {
      let normalizePrompt = "";
      switch (intentJSON.action) {
        case "check_stock":
          if (intentJSON.subtype === "full") normalizePrompt = `Buat jawaban natural untuk user dari data berikut: ${rawReply}. Jawaban format: "Ada. {nama} saat ini memiliki jumlah stok sebanyak {qty} {unit}"`;
          else if (intentJSON.subtype === "value") {
            const [name, qty, unit] = rawReply.split("|");
            finalReply = `${name}: ${qty} ${unit}`;
          }
          break;
        case "last_material":
          normalizePrompt = `Buat jawaban natural untuk user dari data berikut: ${rawReply}. Jawaban format: "Anda baru saja menanyakan {nama}"`;
          break;
        case "list_products":
          normalizePrompt = `Buat jawaban natural berupa list dengan numbering dari data berikut:\n${rawReply}\nHanya nama produk dengan numbering.`;
          break;
        default: normalizePrompt = rawReply;
      }

      if (normalizePrompt && intentJSON.subtype !== "value") {
        try { finalReply = await callLLM(normalizePrompt); } catch (e) { console.error("Normalisasi LLM gagal, pakai rawReply", e); }
      }
    } else {
      finalReply = await callLLM(promptWithContext);
    }

    // ===== Step 6: Simpan session & kirim ke user =====
    sessionMemory[sessionId].push({ user: prompt, bot: finalReply, material: materialRow?.name });

    return res.json({ generated_text: finalReply });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal Server Error" });
  }
});

export default aiRouter;
