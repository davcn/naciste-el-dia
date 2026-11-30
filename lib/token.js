const crypto = require("crypto");
const { downloadSecret } = require("./config");

const DEFAULT_TTL_SEC = 48 * 60 * 60;

function sign(sessionId, ttlSec = DEFAULT_TTL_SEC) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${sessionId}.${exp}`;
  const sig = crypto.createHmac("sha256", downloadSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verify(token) {
  if (!token || typeof token !== "string") return { ok: false, error: "token" };
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, error: "formato" };
  const [sessionId, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!sessionId || !Number.isFinite(exp)) return { ok: false, error: "formato" };
  if (exp < Math.floor(Date.now() / 1000)) return { ok: false, error: "caducado" };
  const expected = crypto
    .createHmac("sha256", downloadSecret())
    .update(`${sessionId}.${expStr}`)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: "firma" };
  }
  return { ok: true, sessionId, exp };
}

function blobPath(sessionId) {
  return `orders/${sessionId}/lamina.pdf`;
}

function metaPath(sessionId) {
  return `orders/${sessionId}/order.json`;
}

module.exports = { sign, verify, blobPath, metaPath, DEFAULT_TTL_SEC };
