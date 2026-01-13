const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

export async function getAiRules() {
  const res = await fetch(`${API_URL}/api/ai-rules`);
  return res.json();
}

export async function createAiRule(data: any) {
  await fetch(`${API_URL}/api/ai-rules`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
}

export async function sendChat(message: string, contextData?: any) {
  const res = await fetch(`${API_URL}/api/ai-chat/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, contextData })
  });

  return res.json();
}
