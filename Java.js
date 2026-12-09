
r.onend = () => {
  if (rec !== r) return;

  rec = null;

  if (!S.call || S.hold || S.muted) return;

  if (S.state === "listening") {
    setState("idle");
  }

  if (buf.trim()) {
    clearTimeout(sendT);
    sendT = setTimeout(flush, 500);
  } else {
    scheduleRestart(
      Math.min(500 + netFails * 700, 4000)
    );
  }
};
