if (sessionId) fetch("/api/chat/end", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ sessionId })
}).catch(() => {});