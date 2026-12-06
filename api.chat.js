// Vercel serverless function: POST /api/chat
// Needs env var GROQ_API_KEY (Vercel > Project > Settings > Environment Variables)
const TOPICS = ['Daily Conversation','Job Interview','Travel','Friends','Education','Business','General Communication','Self Introduction','College Life','Professional Communication'];
const LEVELS = ['Beginner','Intermediate','Advanced'];
const LANGS = ['english','tamil','thanglish'];
const hits = new Map(); // simple in-memory rate limit (per instance)

const LANG_RULE = {
  english: 'Reply only in simple natural English.',
  tamil: 'Reply only in natural spoken Tamil using Tamil script.',
  thanglish: 'Reply only in Thanglish: spoken Tamil written in English letters. Do not use Tamil script.'
};
const LEVEL_RULE = {
  Beginner: 'Use very simple short sentences and basic words. Speak slowly and encourage the user.',
  Intermediate: 'Use normal conversation and introduce one useful new word sometimes.',
  Advanced: 'Use fluent professional language and ask deeper follow-up questions.'
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0];
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 40) return res.status(429).json({ error: 'Too many requests' });
  recent.push(now); hits.set(ip, recent);

  const { message, topic, level, lang, history } = req.body || {};
  if (typeof message !== 'string' || !message.trim() || message.length > 600)
    return res.status(400).json({ error: 'Invalid message' });
  if (!TOPICS.includes(topic) || !LEVELS.includes(level) || !LANGS.includes(lang))
    return res.status(400).json({ error: 'Invalid options' });
  if (!process.env.GROQ_API_KEY) return res.status(500).json({ error: 'Server not configured' });

  const past = (Array.isArray(history) ? history : []).slice(-12)
    .filter(m => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'riya'))
    .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text.slice(0, 600) }));

  const system = `You are Riya, a friendly young woman having a live phone call with the user to help them practise speaking.
Topic: ${topic}. Level: ${LEVEL_RULE[level]}
${LANG_RULE[lang]}
Rules: keep every reply to 1-2 short sentences (it will be spoken aloud). Ask one natural follow-up question. Sound warm and human, never robotic. No emojis, no markdown, no lists.
If the user makes a clear English mistake, gently give the corrected sentence in a few words, but not every turn.`;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.GROQ_API_KEY },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.8,
        max_tokens: 160,
        messages: [{ role: 'system', content: system }, ...past, { role: 'user', content: message.trim() }]
      }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!r.ok) return res.status(502).json({ error: 'AI service error' });
    const data = await r.json();
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return res.status(502).json({ error: 'Empty reply' });
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(504).json({ error: 'AI timeout' });
  }
};
