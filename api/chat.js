export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY is missing in Vercel environment variables" });
    }

    const { message, messages, image, web_search } = req.body || {};
    const parts = [];

    if (image && typeof image === "string" && image.startsWith("data:")) {
      const match = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        });
      }
    }

    const historyText = Array.isArray(messages) && messages.length
      ? messages
          .slice(-10)
          .map((m) => `${m.role === "assistant" ? "المساعد" : "المستخدم"}: ${m.content || ""}`)
          .join("\n")
      : "";

    const promptBody = [
      historyText ? `سياق المحادثة السابقة:\n${historyText}` : "",
      message ? `الطلب الحالي:\n${message}` : "حلّل المرفق المرسل وأجب باللغة العربية.",
      web_search ? "ملاحظة: راعِ الدقة والحداثة في الإجابة." : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    parts.push({ text: promptBody });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || "Gemini API error",
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "لم يرد النموذج بأي نص.";

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Internal server error" });
  }
}
