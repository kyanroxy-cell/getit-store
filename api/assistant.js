export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({ error: "AI assistant is not configured yet. Add OPENAI_API_KEY in Vercel environment variables." });

  const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-8) : [];
  const safeMessages = messages
    .filter(m => ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, 1200) }));

  try {
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        messages: [
          { role: "system", content: "You are Getit Assist, a concise and helpful electronics-store assistant. Help compare consumer gadgets and explain general product features. Never invent live stock, prices, delivery promises, payment confirmations, or order status. Tell customers to confirm those details with Getit staff. Do not request passwords, card numbers, PINs, or one-time codes." },
          ...safeMessages
        ],
        temperature: 0.4,
        max_tokens: 350
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) return res.status(502).json({ error: "The assistant service is temporarily unavailable." });
    return res.status(200).json({ reply: data.choices?.[0]?.message?.content || "Please try again." });
  } catch {
    return res.status(502).json({ error: "The assistant service is temporarily unavailable." });
  }
}
