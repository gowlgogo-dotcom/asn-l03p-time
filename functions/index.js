const { onRequest } = require("firebase-functions/v2/https");
const run = require("./service");
exports.api = onRequest(
  { memory: "512MiB", timeoutSeconds: 60, maxInstances: 5 },
  async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      if (req.method !== "POST" || !req.is("application/json"))
        return res.sendStatus(415);
      res.json({ result: await run(req) });
    } catch (e) {
      res
        .status(400)
        .json({
          error: e.public
            ? e.message
            : "Operasi gagal. Periksa konfigurasi atau data.",
        });
    }
  },
);
