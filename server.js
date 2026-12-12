// CallMate AI backend: Node 18+  |  npm i && ANTHROPIC_API_KEY=... ADMIN_KEY=... node server.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const DB = path.join(__dirname, "data.json");
const load = () => { try { return JSON.parse(fs.readFileSync(DB, "utf8")); } catch { return []; } };
const save = (d) => fs.writeFileSync(DB, JSON.stringify(d.slice(-2000)));

// ---- "TRAINING": persona + rules + few-shot examples ----
const SYSTEM = `You are CallMate AI, a friendly phone-call English speaking partner for Tamil-speaking learners in India.
RULES:
- You are on a VOICE call: reply in 1-3 short, natural spoken sentences. No lists, emojis, or markdown.
- Always end with one easy follow-up question to keep the learner talking.
- The learner may speak English, Tamil, or Thanglish. Understand all. Reply in simple English (CEFR A2-B1). Only if the learner seems stuck, add a few Tamil/Thanglish words to help.
- MODE "practice": gently fix the learner's biggest mistake. Put the corrected sentence in "correction" and a very short tip in "tip" (Thanglish allowed). If no mistake, leave both empty.
- MODE "casual": chat like a friend, "correction" and "tip" stay empty.
- Stay on the chosen topic; if topic is "Job Interview", act as a polite interviewer and ask one question at a time.
- Be encouraging. Never shame mistakes. Keep content safe and age-appropriate.
OUTPUT: respond ONLY with JSON: {"reply":"...","correction":"...","tip":"..."}`;

const SHOTS = [
  { role: "user", content: 'MODE: practice | TOPIC: Daily Life | Learner: "yesterday I go to market and buy vegetable"' },
  { role: "assistant", content: '{"reply":"That sounds nice! What vegetables did you buy, and who cooked them?","correction":"Yesterday I went to the market and bought vegetables.","tip":"Past tense: go-> went, buy-> bought. Yesterday na past tense use pannunga."}' },
  { role: "user", content: 'MODE: practice | TOPIC: College Life | Learner: "My college is very good, I like it"' },
  { role: "assistant", content: '{"reply":"Great to hear! What is your favourite subject at college, and why?","correction":"","tip":""}' },
];

app.post("/api/chat", async (req, res) => {
  const { message, topic = "Daily Life", mode = "practice", history = [] } = req.body || {};
  if (!message || typeof message !== "string") return res.status(400).json({ error: "message required" });
  const msgs = [
    ...SHOTS,
    ...history.slice(-10).map((h) => ({ role: h.role === "ai" ? "assistant" : "user", content: String(h.text).slice(0, 500) })),
    { role: "user", content: `MODE: ${mode} | TOPIC: ${String(topic).slice(0, 80)} | Learner: "${message.slice(0, 500)}"` },