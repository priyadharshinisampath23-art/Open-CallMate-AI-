
const TOPICS = [
  "Daily Conversation", "Job Interview", "Travel", "Friends",
  "Education", "Business", "General Communication",
  "Self Introduction", "College Life", "Professional Communication"
];

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const LANGS = ["english", "tamil", "thanglish"];

const LANG_RULES = {
  english: "Reply only in simple, natural English.",
  tamil: "Reply only in natural spoken Tamil using Tamil script.",
  thanglish: "Reply only in Thanglish, spoken Tamil written in English letters."
};

const LEVEL_RULES = {
  Beginner: "Use simple short sentences. Be patient and encouraging.",
  Intermediate: "Use natural everyday conversation and occasional useful vocabulary.",
  Advanced: "Use fluent, natural and professional language."
};

const hits = new Map();

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const ip = String(req.headers["x-forwarded-for"] || "unknown")
    .split(",")[0].trim();

  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);

  if (recent.length >= 30) {
    return res.status(429).json({
      error: "Too many requests. Please wait a moment."
    });
  }

  recent.push(now);
  hits.set(ip, recent);

  const { message, topic, level, lang, history } = req.body || {};

  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 600
  ) {
    return res.status(400).json({ error: "Invalid message" });
  }

  if (
    !TOPICS.includes(topic) ||
    !LEVELS.includes(level) ||
    !LANGS.includes(lang)
  ) {
    return res.status(400).json({ error: "Invalid conversation settings" });
  }

  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "Server configuration error. Check GROQ_API_KEY in Vercel."
    });
  }

  const safeHistory = (Array.isArray(history) ? history : [])
    .slice(-10)
    .filter(m =>
      m &&
      typeof m.text === "string" &&
      ["user", "riya"].includes(m.role)
    )
    .map(m => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.text.slice(0, 600)
    }));

  const systemPrompt = `
You are Riya, a friendly and natural phone-call conversation partner.

Topic: ${topic}
Difficulty: ${LEVEL_RULES[level]}
Language: ${LANG_RULES[lang]}

Speak naturally, warmly and conversationally.
Keep replies short: 1 to 3 sentences.
Ask one relevant follow-up question.
Do not use markdown, lists or emojis.
If the user makes an English mistake, gently correct it sometimes.
Never claim that you heard something you did not hear.
`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          temperature: 0.7,
          max_tokens: 180,
          messages: [
            { role: "system", content: systemPrompt },
            ...safeHistory,
            { role: "user", content: message.trim() }
          ]
        }),
        signal: controller.signal
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Groq API error:", response.status, errorText);

      return res.status(502).json({
        error: "AI service unavailable. Please try again."
      });
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return res.status(502).json({
        error: "AI returned an empty response."
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("Chat API error:", error);

    return res.status(
      error.name === "AbortError" ? 504 : 500
    ).json({
      error: error.name === "AbortError"
        ? "AI response timed out. Please try again."
        : "Unable to connect to the AI service."
    });

  } finally {
    clearTimeout(timeout);
  }
};
