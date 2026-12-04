
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "AI service is not configured"
      });
    }

    const { message, topic, level } = req.body || {};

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

    const safeTopic = allowedTopics.includes(topic)
      ? topic
      : "Daily Conversation";

    const allowedLevels = [
      "Beginner",
      "Intermediate",
      "Advanced"
    ];

    const safeLevel = allowedLevels.includes(level)
      ? level
      : "Beginner";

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
          messages: [
            {
              role: "system",
              content: `
You are CallMate AI, a friendly English speaking partner.

Topic: ${safeTopic}
Student level: ${safeLevel}

Rules:
- Speak naturally and warmly.
- Use simple English for beginners.
- Keep replies short and conversational.
- Ask one helpful follow-up question.
- Gently correct grammar when useful.
- Show a better sentence when the user makes a mistake.
- Never shame or discourage the learner.
- Stay focused on English speaking practice.
- Do not pretend to be a human.
`
            },
            {
              role: "user",
              content: message.trim()
            }
          ],
          temperature: 0.7,
          max_completion_tokens: 300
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

    if (!reply) {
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
