require("dotenv").config();

const express = require("express");
const path = require("path");

const { createPlaylist, getPlaylist, initDb, listPlaylists } = require("./lib/db");

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.get("/api/health", async (_req, res) => {
  try {
    await initDb();
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/playlists", async (_req, res) => {
  try {
    const playlists = await listPlaylists();
    res.json({ playlists });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/playlists/:id", async (req, res) => {
  try {
    const playlist = await getPlaylist(req.params.id);

    if (!playlist) {
      res.status(404).json({ error: "Playlist not found." });
      return;
    }

    res.json({ playlist });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/playlists", async (req, res) => {
  try {
    const playlist = await createPlaylist(req.body?.name, req.body?.tracks);
    res.status(201).json({ playlist });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

initDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`Musicall server running on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize Neon database:", error.message);
    process.exit(1);
  });
