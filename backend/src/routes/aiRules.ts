import { Router } from "express";
import { pool } from "../db";

const router = Router();

// intents allowed in MVP
const ALLOWED_INTENTS = [
  "greeting",
  "ask_stock",
  "ask_price",
  "ask_color"
];

// get all
router.get("/", async (_, res) => {
  const result = await pool.query(
    "SELECT * FROM ai_rules ORDER BY id DESC"
  );
  res.json(result.rows);
});

// create user rule
router.post("/", async (req, res) => {
  const { intent, pattern, response_template } = req.body;

  if (!ALLOWED_INTENTS.includes(intent)) {
    return res.status(400).json({ error: "Invalid intent" });
  }

  await pool.query(
    `INSERT INTO ai_rules (intent, pattern, response_template, is_system)
     VALUES ($1,$2,$3,false)`,
    [intent, pattern.toLowerCase(), response_template]
  );

  res.json({ success: true });
});

// update user rule (system rules protected)
router.put("/:id", async (req, res) => {
  const { pattern, response_template, is_active } = req.body;

  await pool.query(
    `UPDATE ai_rules 
     SET pattern=$1, response_template=$2, is_active=$3
     WHERE id=$4 AND is_system=false`,
    [pattern.toLowerCase(), response_template, is_active, req.params.id]
  );

  res.json({ success: true });
});

// delete user rule only
router.delete("/:id", async (req, res) => {
  await pool.query(
    "DELETE FROM ai_rules WHERE id=$1 AND is_system=false",
    [req.params.id]
  );

  res.json({ success: true });
});

export default router;
