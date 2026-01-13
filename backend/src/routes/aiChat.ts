import { Router } from "express";
import { processChat } from "../services/aiEngine";

const router = Router();

router.post("/chat", async (req, res) => {
  const { message, contextData } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Message required" });
  }

  const reply = await processChat(message, contextData || {});
  res.json({ reply });
});

export default router;
