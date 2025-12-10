// server.js
// Cosmic Ludo backend: serves static files + stores / reads game runs.

const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- PATHS ----------

const PUBLIC_DIR = path.join(__dirname, "public");

// main data file (new)
const DATA_FILE = path.join(__dirname, "data", "runs.json");
// legacy file from older code (root)
const LEGACY_FILE = path.join(__dirname, "runs.json");

// ---------- DATA HELPERS ----------

function ensureDataFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), "utf8");
    return;
  }

  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    JSON.parse(raw);
  } catch (err) {
    console.error("runs.json was invalid JSON. Resetting file.");
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), "utf8");
  }
}

function readArrayFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    return [];
  }
}

// new + legacy merged
function loadAllGames() {
  ensureDataFile();
  const fromNew = readArrayFile(DATA_FILE);
  const fromLegacy = readArrayFile(LEGACY_FILE);

  const combined = [...fromNew, ...fromLegacy];

  // de-dupe by timestamp + initials
  const seen = new Set();
  const deduped = [];
  for (const g of combined) {
    const key = `${g.timestamp || ""}::${(g.initials || "").toUpperCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(g);
  }
  return deduped;
}

function saveGames(games) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(games, null, 2), "utf8");
}

// ---------- MIDDLEWARE ----------

app.use(express.json());
app.use(express.static(PUBLIC_DIR));

// ---------- API: SAVE A GAME RUN ----------

/**
 * POST /api/games
 * Body JSON:
 * {
 *   timestamp: Number,
 *   initials: String,
 *   lifePath: Number,
 *   musicKey: String,
 *   element: String,
 *   province: String,
 *   stepsTaken: Number,
 *   maxSteps: Number,
 *   directScore: Number,
 *   insightScore: Number,
 *   endedByKarma: Boolean,
 *   decisionNotes: [Number, ...]
 * }
 */
app.post("/api/games", (req, res) => {
  try {
    const body = req.body || {};

    if (!body.initials || !body.timestamp) {
      return res
        .status(400)
        .json({ error: "Missing required fields: initials or timestamp." });
    }

    const games = loadAllGames();

    const game = {
      id: Date.now() + "_" + Math.floor(Math.random() * 1e6),
      timestamp: body.timestamp,
      initials: String(body.initials).toUpperCase(),
      lifePath: body.lifePath ?? null,
      musicKey: body.musicKey ?? "",
      element: body.element ?? "",
      province: body.province ?? "",
      stepsTaken: body.stepsTaken ?? 0,
      maxSteps: body.maxSteps ?? 888,
      directScore: body.directScore ?? 0,
      insightScore: body.insightScore ?? 0,
      endedByKarma: !!body.endedByKarma,
      decisionNotes: Array.isArray(body.decisionNotes)
        ? body.decisionNotes
        : [],
    };

    games.push(game);

    const MAX_SAVED = 200;
    if (games.length > MAX_SAVED) {
      games.splice(0, games.length - MAX_SAVED); // drop oldest
    }

    saveGames(games);

    return res.status(201).json({ ok: true, game });
  } catch (err) {
    console.error("Error in POST /api/games:", err);
    return res.status(500).json({ error: "Failed to save game run." });
  }
});

// ---------- API: LAST N RUNS (for gallery) ----------

/**
 * GET /api/games/latest?limit=8
 * Returns the most recent N runs, newest → oldest.
 */
app.get("/api/games/latest", (req, res) => {
  try {
    const limitParam = parseInt(req.query.limit, 10);
    const limit = Number.isNaN(limitParam) ? 8 : Math.max(1, limitParam);

    const games = loadAllGames();

    games.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    const slice = games.slice(0, limit);
    return res.json({ games: slice });
  } catch (err) {
    console.error("Error in GET /api/games/latest:", err);
    return res.status(500).json({ error: "Failed to load games." });
  }
});

// optional debug: GET /api/games → all runs
app.get("/api/games", (req, res) => {
  try {
    const games = loadAllGames();
    return res.json({ games });
  } catch (err) {
    console.error("Error in GET /api/games:", err);
    return res.status(500).json({ error: "Failed to load games." });
  }
});

// legacy route /api/runs just mirrors latest
app.get("/api/runs", (req, res) => {
  try {
    const games = loadAllGames();
    games.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    res.json(games.slice(0, 8));
  } catch (err) {
    console.error("Error in GET /api/runs:", err);
    return res.status(500).json({ error: "Failed to load runs." });
  }
});

// ---------- FALLBACK: non-API → index.html ----------

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) {
    return next();
  }
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// ---------- START SERVER ----------

app.listen(PORT, () => {
  console.log(`Cosmic Ludo server running on http://localhost:${PORT}`);
});
