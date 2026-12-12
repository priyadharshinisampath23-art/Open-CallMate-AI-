// npm i express  |  Node 18+
// ANTHROPIC_API_KEY=... ADMIN_KEY=... node server.js
const express = require("express");
const crypto = require("crypto");
const path = require("path");
const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const MAX_TURNS = 12;          // messages kept per call
const SESSION_TTL = 30 * 60e3; // drop idle sessions after 30 min

// ---------- TRAINING: persona + rules + examples ----------
const SYSTEM = `You are CallMate AI, a friendly phone-call English speaking partner for Tamil-speaking learners.
RULES:
- This is a VOICE call: reply in 1-3 short spoken sentences. No lists, emojis, markdown.
- Always end with ONE easy follow-up question.
- Understand English, Tamil and Thanglish. Reply in simple English (A2-B1). If the learner is stuck, add a few Thanglish words.
- Mode "practice": fix the learner's single biggest mistake. Put the corrected sentence in "correction" and a short Thanglish tip in "tip". No mistake = both empty.
- Mode "casual": chat like a friend; "correction" and "tip" stay empty.
- Topic "Job Interview": act as a polite interviewer, one question at a time.
- If the message is unclear or empty, politely ask them to repeat.
- Be encouraging, never shame mistakes. Keep everything safe and age-appropriate.
OUTPUT ONLY JSON: {"reply":"...","correction":"...","tip":"..."}`;

const SHOTS = [
  { role: "user", content: '[practice|Daily Life] yesterday I go to market and buy vegetable' },
  { role: "assistant", content: '{"reply":"Nice! What vegetables did you buy, and who cooked them?","correction":"Yesterday I went to the market and bought vegetables.","tip":"go-> went, buy-> bought. Yesterday na past tense use pannunga."}' },
  { role: "user", content: '[practice|College Life] My college is very good, I like it' },
  { role: "assistant", content: '{"reply":"Great to hear! What is your favourite subject, and why?","correction":"","tip":""}' },
];

// ---------- SESSION STORE (in memory) ----------
const sessions = new Map();
function getSession(id, topic, mode) {
  let s = id && sessions.get(id);
  if (!s) {
    id = crypto.randomUUID();
    s = { id, topic, mode, msgs: [], turns: 0, mistakes: 0, last: Date.now() };
    sessions.set(id, s);
  }
  s.last = Date.now();
  return s;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, s] of sessions) if (now - s.last > SESSION_TTL) sessions.delete(k);
}, 60e3);

// ---------- helpers ----------
function parseAI(text) {
  const clean = text.replace(/```json|```/g, "").trim();
  try {
    const o = JSON.parse(clean);
    return { reply: String(o.reply || ""), correction: String(o.correction || ""), tip: String(o.tip || "") };
  } catch {
    const m = clean.match(/\{[\s\S]*\}/);           // JSON hidden inside text
    if (m) { try { return parseAI(m[0]); } catch {} }
    return { reply: clean.slice(0, 300), correction: "", tip: "" };
  }
}

async function callAI(messages, tries = 2) {
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: MODEL, max_tokens: 300, system: SYSTEM, messages }),
      });
      if (!r.ok) throw new Error("upstream " + r.status);
      const d = await r.json();
      return (d.content || []).map((c) => c.text || "").join("");
    } catch (e) {
      if (i === tries - 1) throw e;
    } finally { clearTimeout(t); }
  }
}

// simple per-IP rate limit: 30 req/min
const hits = new Map();
function limited(ip) {
  const now = Date.now(), a = (hits.get(ip) || []).filter((x) => now - x < 60e3);
  a.push(now); hits.set(ip, a);
  return a.length > 30;
}

// ---------- CHAT ENDPOINT ----------
app.post("/api/chat", async (req, res) => {
  if (limited(req.ip)) return res.status(429).json({ error: "slow down" });
  let { sessionId, message, topic = "Daily Life", mode = "practice" } = req.body || {};
  message = String(message || "").trim().slice(0, 500);
  if (!message) return res.status(400).json({ error: "message required" });
  mode = mode === "casual" ? "casual" : "practice";
  topic = String(topic).slice(0, 80);

  const s = getSession(sessionId, topic, mode);
  const userMsg = { role: "user", content: `[${mode}|${topic}] ${message}` };

  // keep history alternating user/assistant and starting with user
  let hist = s.msgs.slice(-MAX_TURNS);
  while (hist.length && hist[0].role !== "user") hist.shift();

  try {
    const raw = await callAI([...SHOTS, ...hist, userMsg]);
    const out = parseAI(raw);
    if (!out.reply) out.reply = "Sorry, could you say that again?";
    s.msgs.push(userMsg, { role: "assistant", content: JSON.stringify(out) });
    s.msgs = s.msgs.slice(-MAX_TURNS * 2);
    s.turns++;
    if (out.correction) s.mistakes++;
    res.json({ sessionId: s.id, ...out, turns: s.turns, mistakes: s.mistakes });
  } catch (e) {
    console.error("chat error:", e.message);
    res.status(502).json({ error: "AI unavailable", sessionId: s.id });
  }
});

// end of call: free memory
app.post("/api/chat/end", (req, res) => {
  sessions.delete(req.body && req.body.sessionId);
  res.json({ ok: true });
});

app.listen(process.env.PORT || 3000, () => console.log("CallMate AI on :" + (process.env.PORT || 3000)));