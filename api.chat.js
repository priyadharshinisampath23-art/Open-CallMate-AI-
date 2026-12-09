
const TOPICS = [
  "Daily Conversation", "Job Interview", "Travel", "Friends",
  "Education", "Business", "General Communication",
  "Self Introduction", "College Life", "Professional Communication"
];

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const LANGS = ["english", "tamil", "thanglish"];

const rateLimits = new Map();

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST only" });
  }

  const ip = String(req.headers["x-forwarded-for"] || "unknown")
    .split(",")[0].trim();

  const now = Date.now();
  const recent = (rateLimits.get(ip) || [])
    .filter(t => now - t < 60000);

  if (recent.length >= 30) {
    return res.status(429).json({
      error: "Please wait before sending another message."
    });
  }

  recent.push(now);
  rateLimits.set(ip, recent);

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
    return res.status(400).json({ error: "Invalid settings" });
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({
      error: "GROQ_API_KEY is missing in Vercel."
    });
  }

  const languageRules = {
    english: "Speak only natural, simple English.",
    tamil: "Speak only natural conversational Tamil using Tamil script.",
    thanglish: "Speak only conversational Thanglish using English letters."
  };

  const levelRules = {
    Beginner: "Use easy words and short sentences.",
    Intermediate: "Use normal everyday conversational English.",
    Advanced: "Use fluent and professional language."
  };

  const past = (Array.isArray(history) ? history : [])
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

  const system = `
You are Riya, a friendly human-like phone conversation partner.

Topic: ${topic}
Level: ${levelRules[level]}
Language: ${languageRules[lang]}

Rules:
- Sound warm, natural and friendly.
- Keep replies short, usually 1 or 2 sentences.
- Ask one natural follow-up question.
- Respond directly to what the user says.
- Do not repeat greetings unnecessarily.
- Do not mention network or connection problems.
- No markdown, lists or emojis.
- Never pretend to hear something that was not said.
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
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          temperature: 0.7,
          max_tokens: 130,
          messages: [
            { role: "system", content: system },
            ...past,
            { role: "user", content: message.trim() }
          ]
        }),
        signal: controller.signal
      }
    );

    if (!response.ok) {
      const details = await response.text();
      console.error("Groq error:", response.status, details);

      return res.status(502).json({
        error: "AI service temporarily unavailable."
      });
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return res.status(502).json({
        error: "Empty AI response."
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error("API error:", error);

    return res.status(
      error.name === "AbortError" ? 504 : 502
    ).json({
      error: error.name === "AbortError"
        ? "AI response timed out."
        : "AI connection failed."
    });

  } finally {
    clearTimeout(timeout);
  }
};
