import { pool } from "../db";

const ALLOWED_PLACEHOLDERS = ["{{stock_yard}}"];

export async function processChat(message: string, contextData: any) {
  const msg = message.toLowerCase();

  const result = await pool.query(
    `SELECT * FROM ai_rules 
     WHERE is_active=true 
     ORDER BY is_system DESC, id ASC`
  );

  // match non-fallback first
  for (const rule of result.rows) {
    if (rule.intent === "fallback") continue;

    if (rule.pattern && msg.includes(rule.pattern)) {
      return buildResponse(rule.response_template, contextData);
    }
  }

  // fallback system rule
  const fallback = result.rows.find(r => r.intent === "fallback");
  return fallback
    ? fallback.response_template
    : "Maaf, saya belum paham pertanyaannya.";
}

function buildResponse(template: string, contextData: any) {
  let response = template;

  // allowed placeholder injection
  if (response.includes("{{stock_yard}}")) {
    response = response.replace(
      "{{stock_yard}}",
      String(contextData.stock_yard ?? "0")
    );
  }

  // strip unknown placeholders
  response = response.replace(/{{.*?}}/g, "");

  return response;
}
