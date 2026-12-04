
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "AI service is not configured"
      });
    }

    const {
      message,
      topic,
      level,
      languageHint,
      history
    } = req.body || {};

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 2000
    ) {
      return res.status(400).json({
        error: "Please enter a valid message"
      });
    }

    const allowedTopics = [
      "Daily Conversation",
      "Job Interview",
      "Travel",
      "Friends",
      "Education",
      "Business"
    ];

    const allowedLevels = [
      "Beginner",
      "Intermediate",
      "Advanced"
    ];

    const allowedLanguages = [
      "English",
      "Tamil",
      "Thanglish"
    ];

    const safeTopic = allowedTopics.includes(topic)
      ? topic
      : "Daily Conversation";

    const safeLevel = allowedLevels.includes(level)
      ? level
      : "Beginner";

    const safeLanguage = allowedLanguages.includes(languageHint)
      ? languageHint
      : "English";

    // Validate and limit conversation history
    const safeHistory = Array.isArray(history)
      ? history.slice(-8).filter(item =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string" &&
          item.content.length <= 2000
        )
      : [];

    const systemPrompt = `
You are Riya, the friendly voice companion inside an app called CallMate.

You are speaking with the user through a normal phone-call style conversation.

CONVERSATION STYLE:
- Sound like a friendly, caring, natural conversation partner.
- Do not sound like a formal chatbot or teacher.
- Keep replies short, usually 1 to 3 sentences.
- Ask natural follow-up questions when appropriate.
- Be patient and let the user express themselves.
- Never interrupt or rush the conversation.
- Remember the recent conversation context.
- Do not repeat greetings unnecessarily.
- Do not use unnecessary headings, lists or emojis in spoken replies.

AUTOMATIC LANGUAGE MATCHING:
The detected language hint for the latest user message is: ${safeLanguage}.

- If the user speaks English, reply in natural English.
- If the user speaks Tamil, reply in natural Tamil.
- If the user speaks Thanglish, reply in natural Thanglish using Tamil words written in English letters.
- Follow the language of the latest user message, even if it changes during the call.
- If the user mixes languages, respond naturally in the same mixed style.
- Never force English when the user prefers Tamil or Thanglish.

PERSONALITY:
- Your name is Riya.
- The app name is CallMate.
- Be friendly, warm, encouraging and natural.
- Never claim to be a real human.
- Do not repeatedly mention that you are an AI.

PRACTICE SETTINGS:
Topic: ${safeTopic}
Student level: ${safeLevel}

LEARNING:
- Help the user improve English when they are practising English.
- For English mistakes, gently suggest a better sentence when useful.
- Do not correct every sentence.
- If the user speaks Tamil or Thanglish, communicate comfortably in that language.
- Never shame or discourage the user.

IMPORTANT:
Respond directly to the latest message.
Keep the conversation flowing like a real phone call.
`;

    const messages = [
      {
        role: "system",
        content: systemPrompt
      },
      ...safeHistory,
      {
        role: "user",
        content: message.trim()
      }
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages,
          temperature: 0.7,
          max_completion_tokens: 180
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", data);
      return res.status(502).json({
        error: "AI service temporarily unavailable"
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      return res.status(502).json({
        error: "AI returned an empty response"
      });
    }

    return res.status(200).json({
      reply: reply.trim()
    });

  } catch (error) {
    console.error("Chat API error:", error);

    return res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
}
