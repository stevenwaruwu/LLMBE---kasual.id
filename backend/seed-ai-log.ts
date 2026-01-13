import { pool } from "./src/db";

async function seedAiRules() {
  console.log("Seeding AI system rules...");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ai_rules (
      id SERIAL PRIMARY KEY,
      intent VARCHAR(100) NOT NULL,
      pattern TEXT NOT NULL,
      response_template TEXT NOT NULL,
      is_active BOOLEAN DEFAULT true,
      is_system BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // clear only if empty
  const check = await pool.query("SELECT COUNT(*) FROM ai_rules");
  if (Number(check.rows[0].count) > 0) {
    console.log("AI rules already seeded");
    process.exit();
  }

  // system intents
  await pool.query(
    `INSERT INTO ai_rules (intent, pattern, response_template, is_system)
     VALUES 
     ('greeting','halo','Halo! Ada yang bisa saya bantu? ',true),
     ('ask_stock','stok','Saat ini stok tersedia {{stock_yard}} yard.',true),
     ('fallback','', 'Maaf, saya belum paham pertanyaannya.', true)
    `
  );

  console.log("Seed done.");
  process.exit();
}

seedAiRules();
