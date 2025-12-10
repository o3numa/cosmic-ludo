// public/gallery.js
// Cosmic Gallery – show last 8 saved runs (anyone) with audio per card.

document.addEventListener("DOMContentLoaded", () => {
  // ---------- ROOT ----------

  let root = document.getElementById("gallery-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "gallery-root";
    document.body.innerHTML = "";
    document.body.appendChild(root);
  }

  root.innerHTML = `
    <main id="gallery-main">
      <h1 id="gallery-title">Cosmic Gallery – last runs on this server</h1>
      <p id="gallery-subtitle">
        Up to the last eight Chi / Ori readings saved to <code>runs.json</code> (any player).
      </p>
      <p><a id="back-link" href="/">← back to game</a></p>
      <div id="gallery-cards"></div>
      <p id="gallery-status"></p>
    </main>
  `;

  const cardsContainer = document.getElementById("gallery-cards");
  const statusEl = document.getElementById("gallery-status");

  // ---------- YOUR 9 TRACKS ----------

  const AUDIO_FILES = [
    "agbero.mp3",
    "bbygas.mp3",
    "circle.mp3",
    "myway.mp3",
    "neo.mp3",
    "szr.mp3",
    "tyl.mp3",
    "wrld.mp3",
    "yepadipa.mp3"
  ];

  let currentAudio = null;
  let currentButton = null;

  function stopCurrent() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    }
    if (currentButton) currentButton.textContent = "play";
    currentAudio = null;
    currentButton = null;
  }

  function makeCard(game, index) {
    const card = document.createElement("div");
    card.className = "gallery-card";

    const ts = game.timestamp ? new Date(game.timestamp) : null;
    const timestampStr = ts ? ts.toLocaleString() : "";

    const lifePath = game.lifePath ?? "?";
    const element = (game.element || "ether").toUpperCase();
    const musicKey = game.musicKey || "?";
    const province = game.province || "—";

    const direct = game.directScore ?? 0;
    const insight = game.insightScore ?? 0;
    const steps = game.stepsTaken ?? 0;

    // deterministic audio pick
    const hash = (lifePath || 1) + index * 7;
    const trackIndex = Math.abs(hash) % AUDIO_FILES.length;
    const trackFile = AUDIO_FILES[trackIndex];
    const trackUrl = `/audio/${trackFile}`;

    card.innerHTML = `
      <div class="g-header">
        <div class="g-title-line">
          <span class="g-name">${(game.initials || "Player").toUpperCase()}</span>
          <span class="g-timestamp">${timestampStr}</span>
        </div>
        <div class="g-line">Life Path ${lifePath} · Key ${musicKey}</div>
        <div class="g-line">Element ${element} · Province ${province}</div>
      </div>
      <div class="g-pills">
        <span class="g-pill g-pill-direct">Direct: ${direct}</span>
        <span class="g-pill g-pill-insight">Insight: ${insight}</span>
        <span class="g-pill g-pill-steps">Steps: ${steps}/888</span>
      </div>
      <div class="g-footer">
        <button class="g-play" type="button">play</button>
        <span class="g-track-label">Track: ${trackFile}</span>
      </div>
    `;

    const btn = card.querySelector(".g-play");
    btn.addEventListener("click", () => {
      if (currentButton === btn && currentAudio && !currentAudio.paused) {
        currentAudio.pause();
        btn.textContent = "play";
        return;
      }

      stopCurrent();

      const audio = new Audio(trackUrl);
      currentAudio = audio;
      currentButton = btn;
      btn.textContent = "pause";

      audio
        .play()
        .catch((err) => {
          console.error("Audio play error:", err);
          btn.textContent = "play";
          currentAudio = null;
          currentButton = null;
        });

      audio.addEventListener("ended", () => {
        if (currentButton === btn) {
          btn.textContent = "play";
          currentAudio = null;
          currentButton = null;
        }
      });
    });

    return card;
  }

  // ---------- STYLES ----------

  const style = document.createElement("style");
  style.textContent = `
    body {
      margin: 0;
      background: #050715;
      font-family: system-ui,-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;
      color: #f5f5ff;
    }
    #gallery-main {
      max-width: 1100px;
      margin: 40px auto;
      padding: 0 20px 80px;
    }
    #gallery-title {
      text-align: center;
      font-size: 32px;
      margin-bottom: 4px;
    }
    #gallery-subtitle {
      text-align: center;
      font-size: 14px;
      color: #a4acc8;
      margin-top: 0;
      margin-bottom: 12px;
    }
    #back-link {
      display: block;
      text-align: center;
      margin-bottom: 24px;
      color: #9bb7ff;
      text-decoration: none;
    }
    #back-link:hover { text-decoration: underline; }
    #gallery-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 20px;
    }
    .gallery-card {
      background: linear-gradient(135deg, #15182a, #101426);
      border-radius: 18px;
      padding: 16px 18px 14px;
      border: 1px solid rgba(200,210,255,0.15);
      box-shadow: 0 16px 40px rgba(0,0,0,0.6);
    }
    .g-title-line {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 4px;
    }
    .g-name {
      font-weight: 650;
      letter-spacing: 0.08em;
      font-size: 14px;
    }
    .g-timestamp {
      font-size: 11px;
      color: #9aa4c5;
    }
    .g-line {
      font-size: 12px;
      color: #dde5ff;
    }
    .g-line + .g-line { margin-top: 2px; }
    .g-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 10px 0;
    }
    .g-pill {
      font-size: 11px;
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.14);
      background: rgba(0,0,0,0.25);
    }
    .g-pill-direct {
      background: rgba(246,208,138,0.18);
      border-color: rgba(246,208,138,0.6);
      color: #ffe3b0;
    }
    .g-pill-insight {
      background: rgba(143,181,255,0.18);
      border-color: rgba(143,181,255,0.6);
      color: #d7e4ff;
    }
    .g-pill-steps {
      background: rgba(127,224,164,0.18);
      border-color: rgba(127,224,164,0.6);
      color: #c9ffe0;
    }
    .g-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .g-play {
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.7);
      background: rgba(0,0,0,0.4);
      color: #f5f5ff;
      font-size: 13px;
      padding: 6px 18px;
      cursor: pointer;
    }
    .g-play:hover {
      background: rgba(255,255,255,0.1);
    }
    .g-track-label {
      font-size: 11px;
      color: #a4acc8;
      text-align: right;
      flex: 1;
    }
    #gallery-status {
      text-align: center;
      margin-top: 28px;
      color: #9aa4c5;
      font-size: 12px;
    }
  `;
  document.head.appendChild(style);

  // ---------- LOAD DATA FROM SERVER ----------

  statusEl.textContent = "Loading recent runs…";

  fetch("/api/games/latest?limit=8")
    .then((res) => res.json())
    .then((data) => {
      const games = data.games || [];
      cardsContainer.innerHTML = "";

      if (!games.length) {
        statusEl.textContent =
          'No runs saved yet. Finish a game and hit "Save to Gallery" to seed the archive.';
        return;
      }

      games.forEach((g, i) => {
        cardsContainer.appendChild(makeCard(g, i));
      });

      statusEl.textContent =
        "Click any play button to hear that run’s assigned track.";
    })
    .catch((err) => {
      console.error("Error loading games for gallery", err);
      statusEl.textContent = "Error loading gallery.";
    });

  // ENTER = back to game
  window.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      window.location.href = "/";
    }
  });
});
