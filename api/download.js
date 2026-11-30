const { get } = require("@vercel/blob");
const { verify, blobPath } = require("../lib/token");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Método no permitido." });
    return;
  }
  const checked = verify(String(req.query.token || ""));
  if (!checked.ok) {
    const msg = checked.error === "caducado"
      ? "Este enlace de descarga ha caducado."
      : "Enlace de descarga no válido.";
    res.status(403).json({ error: msg });
    return;
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    res.status(503).json({ error: "Falta BLOB_READ_WRITE_TOKEN." });
    return;
  }
  try {
    const result = await get(blobPath(checked.sessionId), { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) {
      res.status(404).json({ error: "El PDF aún no está disponible." });
      return;
    }
    const buf = Buffer.from(await new Response(result.stream).arrayBuffer());
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="el-dia-que-naciste.pdf"`
    );
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).send(buf);
  } catch (err) {
    console.error("download", err);
    res.status(404).json({ error: "El PDF aún no está disponible." });
  }
};
