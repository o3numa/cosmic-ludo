// COSMIC LUDO – Chi / Ori (gallery + audio version)

// States:
// onboarding, playing, rolling1_anim, waiting2, rolling2_anim, moving, event, summary, gallery

let state = "onboarding";

// onboarding inputs
let initialsInput, birthInput, ethnicityInput, locationInput, dayNightSelect, submitButton;

// profile
let profile = null;

// board / path
const MAX_STEPS = 888;
let pathTiles = []; // [{ring, posIndex, posCount, kind}]
let tileSize = 40;
let boardOffsetX, boardOffsetY;
let chiIndex = 63; // tile 64

// token & movement
let tokenIndex = 0;
let targetIndex = 0;
let tokenPos;

// dice
let die1 = null;
let die2 = null;
let lastTotal = null;
let animDie1 = 1;
let animDie2 = 1;
let rollStartTime = 0;

// scores
let stepsTaken = 0; // karma counter
let directScore = 0;
let insightScore = 0;
let endedByKarma = false;

// boost tokens
let boost3 = 0; // each = ±3 manual move
let boost2 = 0; // each = ±2 manual move

// roll button
let buttonX, buttonY, buttonW = 220, buttonH = 54;

// event data
let currentEventTile = null;
let currentEventData = null;
let choiceABox = null;
let choiceBBox = null;

// music – scale (per run) + MonoSynth
let scaleNotes = [];
let decisionNotes = [];
let synth = null;
let audioReady = false;
let playingSequence = false;
let seqIndex = 0;
let nextNoteTime = 0;

// summary celebration
// summary celebration
let summaryStartTime = 0;

// track whether this run has already been saved
let runSaved = false;

let galleryButton = null;

// gallery – in-memory list of runs this session
let galleryRuns = [];        // [{ initials, element, musicKey, lifePath, stepsTaken, directScore, insightScore, endedByKarma, ... , trackIndex }]
let galleryTileRects = [];   // for click detection
let currentRunPlaying = -1;  // index into galleryRuns of the run whose track is playing

// gallery audio: 9 mp3s you added in /public/audio
const TRACK_FILES = [
  "audio/agbero.mp3",
  "audio/bbygas.mp3",
  "audio/circle.mp3",
  "audio/myway.mp3",
  "audio/neo.mp3",
  "audio/szr.mp3",
  "audio/tyl.mp3",
  "audio/wrld.mp3",
  "audio/yepadipa.mp3"
];

const TRACK_LABELS = [
  "agbero",
  "bbygas",
  "circle",
  "myway",
  "neo",
  "szr",
  "tyl",
  "wrld",
  "yepadipa"
];

let trackPool = []; // array of p5.SoundFile

// zodiac list
const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
];

// ---------- p5 PRELOAD (load mp3s) ----------

function preload() {
  // needs p5.sound script loaded in index.html (you already have it for MonoSynth)
  soundFormats("mp3");
  for (let i = 0; i < TRACK_FILES.length; i++) {
    trackPool[i] = loadSound(TRACK_FILES[i]);
  }
}

// ---------- SETUP / LAYOUT ----------

function setup() {
  createCanvas(windowWidth, windowHeight);
  computeLayout();
  createPathTiles();
  tokenPos = tileCenter(pathTiles[0]);

  createOnboardingForm();

  try {
    synth = new p5.MonoSynth();
    audioReady = true;
  } catch (e) {
    audioReady = false;
    console.log("p5.sound not loaded – score playback will be visual only.");
  }
}

function computeLayout() {
  tileSize = min(windowWidth, windowHeight) / 15;
  boardOffsetX = width / 2;
  boardOffsetY = height / 2 + 10;

  buttonX = width / 2 - buttonW / 2;
  buttonY = height - 100;

  if (pathTiles.length && tokenPos) {
    tokenPos = tileCenter(pathTiles[tokenIndex]);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  computeLayout();
}

// ---------- MAIN DRAW LOOP ----------

function draw() {
  background(8, 8, 20);

  // Gallery is its own full-screen view
  if (state === "gallery") {
    drawDimBackground();
    drawGallery();
    return;
  }

  drawTitle();
  drawStepIndicators(); // top HUD
  drawBoard();

  if (state === "onboarding") {
    drawOnboardingOverlay();
    return;
  }

  drawProfileHUD();
  drawToken();
  drawDiceVisuals(); // dice + stats top-right, off the board

  if (
    state === "playing" ||
    state === "rolling1_anim" ||
    state === "waiting2" ||
    state === "rolling2_anim"
  ) {
    drawRollButton();
  } else if (state === "moving") {
    animateMove();
    drawRollButton();
  }

  if (state === "rolling1_anim" || state === "rolling2_anim") {
    updateRollAnimation();
  }

  if (state === "event" && currentEventData) {
    drawDimBackground();
    drawEventOverlay();
  } else if (state === "summary") {
    drawDimBackground();
    drawEndCelebration(); // radial burst behind summary
    drawSummaryOverlay();
    updateScorePlayback();
  }
}

// ---------- ONBOARDING ----------

function createOnboardingForm() {
  let x = 40;
  let y = 80;

  initialsInput = createInput("");
  initialsInput.attribute("placeholder", "Initials (e.g. YO)");
  initialsInput.position(x, y);

  birthInput = createInput("");
  birthInput.attribute("placeholder", "Birthdate (YYYY-MM-DD or MM/DD/YYYY)");
  birthInput.position(x, y + 40);

  ethnicityInput = createInput("");
  ethnicityInput.attribute("placeholder", "Ethnicity (Igbo, Yoruba, Afro-Carib, etc.)");
  ethnicityInput.position(x, y + 80);

  locationInput = createInput("");
  locationInput.attribute("placeholder", "Location (City, Country)");
  locationInput.position(x, y + 120);

  dayNightSelect = createSelect();
  dayNightSelect.position(x, y + 160);
  dayNightSelect.option("Born in Daytime");
  dayNightSelect.option("Born at Night");

  submitButton = createButton("Enter Cosmic Ludo");
  submitButton.position(x, y + 200);
  submitButton.mousePressed(submitOnboarding);
}

function submitOnboarding() {
  let initials = initialsInput.value().trim();
  let birthStr = birthInput.value().trim();
  let ethnicity = ethnicityInput.value().trim();
  let locationStr = locationInput.value().trim();
  let dayNight = dayNightSelect.value();

  if (!initials || !birthStr || !ethnicity || !locationStr) {
    alert("Fill all fields first.");
    return;
  }

  let birthDate = parseBirthdate(birthStr);
  if (!birthDate) {
    alert("Use YYYY-MM-DD or MM/DD/YYYY for birthdate.");
    return;
  }

  profile = computeCosmicProfile(initials, birthDate, ethnicity, locationStr, dayNight);
  scaleNotes = buildScaleFromKey(profile.musicKey);

  initialsInput.hide();
  birthInput.hide();
  ethnicityInput.hide();
  locationInput.hide();
  dayNightSelect.hide();
  submitButton.hide();

  state = "playing";
}

function parseBirthdate(str) {
  str = str.replace(/\s+/g, "");
  let y, m, d;

  if (str.includes("-")) {
    let parts = str.split("-");
    if (parts.length !== 3) return null;
    if (parts[0].length === 4) {
      y = int(parts[0]); m = int(parts[1]); d = int(parts[2]);
    } else {
      y = int(parts[2]); m = int(parts[0]); d = int(parts[1]);
    }
  } else if (str.includes("/")) {
    let parts = str.split("/");
    if (parts.length !== 3) return null;
    m = int(parts[0]); d = int(parts[1]); y = int(parts[2]);
  } else {
    return null;
  }

  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return { year: y, month: m, day: d };
}

// ---------- PROFILE / COSMIC ENGINE ----------

function computeCosmicProfile(initials, birthDate, ethnicity, locationStr, dayNight) {
  let { year, month, day } = birthDate;

  let lifePath = computeLifePath(year, month, day);
  let sunSign = getSunSign(month, day);
  let element = signToElement(sunSign);
  let risingSign = computeRisingSign(birthDate, dayNight);
  let moonSign = computeMoonSign(birthDate);
  let dominantPlanet = getRulingPlanet(sunSign);
  let musicKey = lifePathToKey(lifePath, element);
  let province = elementToProvince(element);

  return {
    initials,
    birthDate,
    ethnicity,
    location: locationStr,
    dayNight,
    lifePath,
    sunSign,
    element,
    risingSign,
    moonSign,
    dominantPlanet,
    musicKey,
    province
  };
}

function computeLifePath(year, month, day) {
  let digits = ("" + year + nf(month, 2) + nf(day, 2)).split("");
  let sum = digits.reduce((acc, d) => acc + int(d), 0);
  while (sum > 9) {
    let parts = ("" + sum).split("");
    sum = parts.reduce((acc, d) => acc + int(d), 0);
  }
  return sum;
}

function getSunSign(month, day) {
  if ((month == 3 && day >= 21) || (month == 4 && day <= 19)) return "Aries";
  if ((month == 4 && day >= 20) || (month == 5 && day <= 20)) return "Taurus";
  if ((month == 5 && day >= 21) || (month == 6 && day <= 20)) return "Gemini";
  if ((month == 6 && day >= 21) || (month == 7 && day <= 22)) return "Cancer";
  if ((month == 7 && day >= 23) || (month == 8 && day <= 22)) return "Leo";
  if ((month == 8 && day >= 23) || (month == 9 && day <= 22)) return "Virgo";
  if ((month == 9 && day >= 23) || (month == 10 && day <= 22)) return "Libra";
  if ((month == 10 && day >= 23) || (month == 11 && day <= 21)) return "Scorpio";
  if ((month == 11 && day >= 22) || (month == 12 && day <= 21)) return "Sagittarius";
  if ((month == 12 && day >= 22) || (month == 1 && day <= 19)) return "Capricorn";
  if ((month == 1 && day >= 20) || (month == 2 && day <= 18)) return "Aquarius";
  if ((month == 2 && day >= 19) || (month == 3 && day <= 20)) return "Pisces";
  return "Unknown";
}

function signToElement(sign) {
  sign = sign.toLowerCase();
  if (["aries", "leo", "sagittarius"].includes(sign)) return "fire";
  if (["taurus", "virgo", "capricorn"].includes(sign)) return "earth";
  if (["gemini", "libra", "aquarius"].includes(sign)) return "air";
  if (["cancer", "scorpio", "pisces"].includes(sign)) return "water";
  return "ether";
}

function computeRisingSign(birthDate, dayNight) {
  let offset = dayNight === "Born at Night" ? 6 : 0;
  let idx = (birthDate.month + birthDate.day + offset) % 12;
  return SIGNS[idx];
}

function computeMoonSign(birthDate) {
  let idx = (birthDate.year + birthDate.month + birthDate.day) % 12;
  return SIGNS[idx];
}

function getRulingPlanet(sign) {
  sign = sign.toLowerCase();
  if (sign === "aries") return "Mars";
  if (sign === "taurus") return "Venus";
  if (sign === "gemini") return "Mercury";
  if (sign === "cancer") return "Moon";
  if (sign === "leo") return "Sun";
  if (sign === "virgo") return "Mercury";
  if (sign === "libra") return "Venus";
  if (sign === "scorpio") return "Mars / Pluto";
  if (sign === "sagittarius") return "Jupiter";
  if (sign === "capricorn") return "Saturn";
  if (sign === "aquarius") return "Saturn / Uranus";
  if (sign === "pisces") return "Jupiter / Neptune";
  return "Planet";
}

function lifePathToKey(lifePath, element) {
  let rootMap = {
    1: "C",
    2: "D",
    3: "E",
    4: "F",
    5: "G",
    6: "A",
    7: "B",
    8: "F#",
    9: "A#"
  };
  let root = rootMap[lifePath] || "C";

  let mode;
  if (element === "fire") mode = "minor";
  else if (element === "earth") mode = "mixolydian";
  else if (element === "air") mode = "lydian";
  else if (element === "water") mode = "dorian";
  else mode = "ionian";

  return root + " " + mode;
}

function elementToProvince(element) {
  if (element === "water") return "Gods / Water";
  if (element === "fire") return "Music / Fire";
  if (element === "earth") return "Me / Brown";
  if (element === "air") return "Purity / Duality";
  return "Edge / Ether";
}

function buildScaleFromKey(keyStr) {
  let parts = keyStr.split(" ");
  let root = parts[0];
  let mode = (parts[1] || "ionian").toLowerCase();

  let rootMidiMap = {
    "C": 60, "C#": 61, "Db": 61, "D": 62, "D#": 63, "Eb": 63,
    "E": 64, "F": 65, "F#": 66, "Gb": 66, "G": 67, "G#": 68,
    "Ab": 68, "A": 69, "A#": 70, "Bb": 70, "B": 71
  };
  let base = rootMidiMap[root] || 60;

  let modes = {
    ionian: [0, 2, 4, 5, 7, 9, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10],
    minor: [0, 2, 3, 5, 7, 8, 10]
  };

  let intervals = modes[mode] || modes.ionian;
  return intervals.map(i => base + i);
}

// ---------- BOARD / PATH ----------

// Seed-of-life style: concentric rings around center.
// Counts from outside to center: 27 + 18 + 12 + 6 + 1 = 64.
function createPathTiles() {
  pathTiles = [];

  const ringCounts = [27, 18, 12, 6, 1];   // outer -> inner
  const ringNumbers = [4, 3, 2, 1, 0];     // 0 = center

  for (let ri = 0; ri < ringCounts.length; ri++) {
    let count = ringCounts[ri];
    let ring = ringNumbers[ri];
    for (let i = 0; i < count; i++) {
      pathTiles.push({
        ring,
        posIndex: i,
        posCount: count,
        kind: "plain"
      });
    }
  }

  chiIndex = pathTiles.length - 1; // tile 64

  // assign tile kinds (more special than plain)
  for (let i = 0; i < pathTiles.length; i++) {
    let t = pathTiles[i];

    if (i === chiIndex) {
      t.kind = "chi";
    } else if (i % 9 === 0) {
      t.kind = "destiny";
    } else if (i % 7 === 0) {
      t.kind = "province";
    } else if (i % 5 === 0) {
      t.kind = "karma";
    } else if (i % 2 === 0) {
      t.kind = "koan";
    } else {
      t.kind = "plain";
    }
  }
}

function tileCenter(tile) {
  let radius = tile.ring * tileSize * 0.95;
  let angle = TWO_PI * tile.posIndex / tile.posCount + tile.ring * 0.35;
  let cx = boardOffsetX + radius * cos(angle);
  let cy = boardOffsetY + radius * sin(angle);
  return createVector(cx, cy);
}

function kindColor(kind) {
  if (kind === "chi") return color(130, 255, 230);
  if (kind === "destiny") return color(255, 210, 120);
  if (kind === "province") return color(180, 220, 180);
  if (kind === "koan") return color(200, 180, 255);
  if (kind === "karma") return color(255, 130, 130);
  return color(180, 180, 190);
}

function drawBoard() {
  push();

  // subtle cosmic rings
  noFill();
  stroke(80, 80, 110);
  strokeWeight(1);
  ellipse(boardOffsetX, boardOffsetY, tileSize * 10, tileSize * 10);
  ellipse(boardOffsetX, boardOffsetY, tileSize * 7.5, tileSize * 7.5);
  ellipse(boardOffsetX, boardOffsetY, tileSize * 5, tileSize * 5);

  rectMode(CENTER);
  textAlign(CENTER, CENTER);
  textSize(10);
  strokeWeight(1.5);

  for (let i = 0; i < pathTiles.length; i++) {
    let t = pathTiles[i];
    let center = tileCenter(t);

    let c = kindColor(t.kind);
    stroke(40);
    fill(red(c), green(c), blue(c), 235);
    rect(center.x, center.y, tileSize - 4, tileSize - 4, 9);

    if (i === chiIndex) {
      noFill();
      stroke(255, 255, 255, 170);
      strokeWeight(3);
      rect(center.x, center.y, tileSize + 3, tileSize + 3, 12);
      strokeWeight(1.5);
    }

    noStroke();
    fill(25);
    text(i + 1, center.x, center.y);
  }

  pop();
}

// ---------- UI / HUD / TOKEN ----------

function drawTitle() {
  push();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(30);
  text("Cosmic Ludo – Chi / Ori", width / 2, 35);
  textSize(12);
  text("DOB → Life Path, Big Three, Province, Dice, Koans, Notes", width / 2, 55);
  pop();
}

// NEW: top HUD indicators for steps to center & steps to 888
function drawStepIndicators() {
  if (!profile || !pathTiles.length) return;

  // compute steps left to Chi (tile 64)
  let len = pathTiles.length;
  let rawDist = chiIndex - tokenIndex;
  if (rawDist < 0) rawDist += len;
  let stepsToChi = rawDist; // 0 .. 63

  // compute steps left to 888
  let stepsToKarmaCap = max(0, MAX_STEPS - stepsTaken);

  // progress for color deepening
  let chiProgress = 1 - constrain(stepsToChi / max(1, len - 1), 0, 1);
  let karmaProgress = constrain(stepsTaken / MAX_STEPS, 0, 1);

  let lightGold = color(230, 210, 150);
  let deepGold = color(255, 200, 60);
  let goldCol = lerpColor(lightGold, deepGold, chiProgress);

  let lightGreen = color(160, 220, 170);
  let deepGreen = color(40, 200, 120);
  let greenCol = lerpColor(lightGreen, deepGreen, karmaProgress);

  let hudY = 80;
  let boxW = 260;
  let boxH = 40;
  let margin = 20;

  push();
  rectMode(CENTER);
  textAlign(CENTER, CENTER);
  textSize(13);

  // gold box (steps to center)
  let goldX = width / 2 - boxW - margin / 2;
  fill(0, 120);
  stroke(255, 90);
  rect(goldX, hudY, boxW, boxH, 14);
  noStroke();
  fill(goldCol);
  text(`Steps to Center: ${stepsToChi}`, goldX, hudY - 4);
  fill(210);
  textSize(10);
  text("Gold deepens as you approach tile 64.", goldX, hudY + 12);

  // green box (steps to 888)
  let greenX = width / 2 + boxW + margin / 2;
  fill(0, 120);
  stroke(255, 90);
  rect(greenX, hudY, boxW, boxH, 14);
  noStroke();
  fill(greenCol);
  text(`Steps to 888: ${stepsToKarmaCap}`, greenX, hudY - 4);
  fill(210);
  textSize(10);
  text("Green deepens as you approach 888.", greenX, hudY + 12);

  pop();
}

function drawProfileHUD() {
  if (!profile) return;

  push();
  textAlign(LEFT, TOP);
  let x = 40;
  let y = 120; // slightly lower to clear top HUD

  // softer, more endearing styling
  textSize(13);
  fill(190, 230, 255);
  text(`👤 Player: ${profile.initials.toUpperCase()}`, x, y);

  textSize(11);
  fill(230);
  text(
    `🗓 Birth: ${profile.birthDate.year}-${nf(profile.birthDate.month, 2)}-${nf(
      profile.birthDate.day,
      2
    )}`,
    x,
    y + 18
  );
  text(`🌍 Roots: ${profile.ethnicity}`, x, y + 34);
  text(`📍 Grounded in: ${profile.location}`, x, y + 50);
  text(`☀️ Born: ${profile.dayNight}`, x, y + 66);

  let y2 = y + 100;
  fill(210, 235, 255);
  text(
    `✨ Sun: ${profile.sunSign}  |  Rising: ${profile.risingSign}  |  Moon: ${profile.moonSign}`,
    x,
    y2
  );
  fill(230);
  text(
    `🌬 Element: ${profile.element.toUpperCase()}  |  Planet: ${profile.dominantPlanet}`,
    x,
    y2 + 18
  );
  text(
    `🎼 Life Path: ${profile.lifePath}  |  Key: ${profile.musicKey}`,
    x,
    y2 + 36
  );
  text(`🏡 Province: ${profile.province}`, x, y2 + 54);

  // BOOSTS – vertical block on left, bright red but compact
  let y3 = y2 + 90;
  textSize(10);
  fill(255, 100, 100);
  text(`BOOSTS (keyboard):`, x, y3);
  fill(255, 120, 120);
  text(`+3 JUMPS → F = +3, D = -3  |  tokens: ${boost3}`, x, y3 + 14);
  text(`+2 HOPS  → J = +2, K = -2  |  tokens: ${boost2}`, x, y3 + 28);

  textSize(9);
  fill(255, 140, 140);
  text("Tip: Use F/D/J/K BEFORE rolling to spend boosts.", x, y3 + 46);

  pop();
}

function drawToken() {
  if (!profile || !tokenPos) return;

  push();
  let auraCol;
  if (profile.element === "fire") auraCol = color(255, 120, 90, 160);
  else if (profile.element === "water") auraCol = color(80, 180, 255, 160);
  else if (profile.element === "earth") auraCol = color(140, 200, 120, 160);
  else if (profile.element === "air") auraCol = color(180, 210, 255, 160);
  else auraCol = color(220, 220, 255, 160);

  noStroke();
  fill(auraCol);
  ellipse(tokenPos.x, tokenPos.y, tileSize * 0.95, tileSize * 0.95);

  fill(20);
  ellipse(tokenPos.x, tokenPos.y, tileSize * 0.7, tileSize * 0.7);

  fill(255);
  textAlign(CENTER, CENTER);
  textSize(12);
  text(profile.initials.toUpperCase(), tokenPos.x, tokenPos.y);
  pop();
}

// ---------- DICE ----------

function drawDiceVisuals() {
  if (!profile) return;

  let size = 42;
  let spacing = 12;

  // dice in top-right, off the main board
  let cx = width - 140;
  let cy = 150;

  let d1x = cx - size - spacing;
  let d2x = cx + size + spacing;
  let dy = cy;

  let show1 = die1;
  let show2 = die2;

  if (state === "rolling1_anim") show1 = animDie1;
  if (state === "rolling2_anim") show2 = animDie2;

  push();
  rectMode(CENTER);
  stroke(255);
  fill(255, 255, 255, 40);
  rect(d1x, dy, size, size, 8);
  rect(d2x, dy, size, size, 8);

  fill(255);
  textAlign(CENTER, CENTER);
  textSize(18);
  if (show1 !== null) text(show1, d1x, dy);
  if (show2 !== null) text(show2, d2x, dy);

  // STATS directly under dice: Direct / Insight / Last Roll
  let rollTxt = "-";
  if (die1 !== null && die2 !== null && lastTotal !== null) {
    rollTxt = `${die1} + ${die2} = ${lastTotal}`;
  }

  let statsY = dy + size + 22;
  textSize(11);

  fill(240, 215, 160); // warm gold for direct
  text(`Direct: ${directScore}`, cx, statsY);

  fill(190, 220, 255); // soft blue for insight
  text(`Insight: ${insightScore}`, cx, statsY + 14);

  fill(200, 255, 210); // gentle green for last roll
  text(`Last Roll: ${rollTxt}`, cx, statsY + 28);

  pop();
}

function drawRollButton() {
  push();
  if (isMouseOverButton() && (state === "playing" || state === "waiting2")) {
    fill(255, 255, 255, 40);
  } else {
    fill(255, 255, 255, 15);
  }
  stroke(255, 150);
  rectMode(CENTER);
  rect(buttonX + buttonW / 2, buttonY + buttonH / 2, buttonW, buttonH, 14);

  noStroke();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(14);

  let label = "";
  if (state === "playing") label = "ROLL DIE 1 (SPACE)";
  else if (state === "rolling1_anim") label = "Die 1 rolling…";
  else if (state === "waiting2") label = "ROLL DIE 2 (SPACE)";
  else if (state === "rolling2_anim") label = "Die 2 rolling…";
  else if (state === "moving") label = "Moving…";

  text(label, buttonX + buttonW / 2, buttonY + buttonH / 2);
  pop();
}

function isMouseOverButton() {
  return (
    mouseX > buttonX &&
    mouseX < buttonX + buttonW &&
    mouseY > buttonY &&
    mouseY < buttonY + buttonH
  );
}

function mousePressed() {
  // ROLL BUTTON (playing / waiting2)
  if ((state === "playing" || state === "waiting2") && isMouseOverButton()) {
    handleRoll();

  // EVENT CHOICES
  } else if (state === "event") {
    if (choiceABox && pointInRect(mouseX, mouseY, choiceABox)) {
      resolveChoice("A");
    } else if (choiceBBox && pointInRect(mouseX, mouseY, choiceBBox)) {
      resolveChoice("B");
    }

  // SUMMARY SCREEN → GO TO REAL GALLERY PAGE
  } else if (state === "summary") {
    if (galleryButton && pointInRect(mouseX, mouseY, galleryButton)) {
      // stop summary melody if it's still playing
      playingSequence = false;

      // 🔥 THIS IS THE IMPORTANT LINE:
      window.location.href = "/gallery.html";
    }

  // (old in-sketch gallery – safe to leave, but you won't use it now)
  } else if (state === "gallery") {
    handleGalleryClick(mouseX, mouseY);
  }
}

function keyPressed() {
  if (state === "playing" || state === "waiting2") {
    if (key === " ") {
      handleRoll();
    } else if ((key === "F" || key === "f") && boost3 > 0 && state === "playing") {
      spendBoost(3);
    } else if ((key === "D" || key === "d") && boost3 > 0 && state === "playing") {
      spendBoost(-3);
    } else if ((key === "J" || key === "j") && boost2 > 0 && state === "playing") {
      spendBoost(2);
    } else if ((key === "K" || key === "k") && boost2 > 0 && state === "playing") {
      spendBoost(-2);
    }
  } else if (state === "event") {
    if (key === "1") resolveChoice("A");
    else if (key === "2") resolveChoice("B");
  } else if (state === "summary" && keyCode === ENTER) {
    restartRun();
  } else if (state === "gallery" && keyCode === ENTER) {
    // Back to current birth-data session; no reset
    state = "summary";
  }
}

function handleRoll() {
  if (state === "playing") {
    die1 = null;
    die2 = null;
    lastTotal = null;
    animDie1 = 1;
    rollStartTime = millis();
    state = "rolling1_anim";
  } else if (state === "waiting2") {
    animDie2 = 1;
    rollStartTime = millis();
    state = "rolling2_anim";
  }
}

function updateRollAnimation() {
  let elapsed = millis() - rollStartTime;
  if (elapsed < 300) {
    if (state === "rolling1_anim") animDie1 = floor(random(1, 7));
    else if (state === "rolling2_anim") animDie2 = floor(random(1, 7));
  } else {
    if (state === "rolling1_anim") {
      die1 = floor(random(1, 7));
      animDie1 = die1;
      state = "waiting2";
    } else if (state === "rolling2_anim") {
      die2 = floor(random(1, 7));
      animDie2 = die2;
      lastTotal = die1 + die2;
      stepsTaken += lastTotal;
      checkKarmaLimit();
      if (state === "summary") return;

      let len = pathTiles.length;
      targetIndex = (tokenIndex + lastTotal) % len;
      state = "moving";
    }
  }
}

// ---------- BOOST MOVES ----------

function spendBoost(delta) {
  if (delta === 3 || delta === -3) boost3--;
  else if (delta === 2 || delta === -2) boost2--;

  stepsTaken += Math.abs(delta);
  checkKarmaLimit();
  if (state === "summary") return;

  lastTotal = delta;

  let len = pathTiles.length;
  let idx = (tokenIndex + delta) % len;
  if (idx < 0) idx += len;

  targetIndex = idx;
  state = "moving";
}

/* ---------- KARMA LIMIT ---------- */

function checkKarmaLimit() {
  if (stepsTaken >= MAX_STEPS) {
    endedByKarma = true;
    currentEventData = null;
    currentEventTile = null;
    state = "summary";

    // 🔴 SAVE THE RUN WHEN YOU HIT 888
    saveGameRunToServer();

    startScorePlayback();
  }
}

// ---------- MOVEMENT ----------

function animateMove() {
  let targetTile = pathTiles[targetIndex];
  let targetPos = tileCenter(targetTile);

  tokenPos = p5.Vector.lerp(tokenPos, targetPos, 0.2);

  if (p5.Vector.dist(tokenPos, targetPos) < 1) {
    tokenPos = targetPos.copy();
    tokenIndex = targetIndex;

    currentEventTile = pathTiles[tokenIndex];
    currentEventData = buildEventForTile(currentEventTile);
    state = "event";
  }
}

// ---------- EVENTS / MODAL ----------

function buildEventForTile(tile) {
  let idx = pathTiles.indexOf(tile);
  let kind = tile.kind;
  let elem = profile.element;

  let title, body, choiceA, choiceB;
  let deltas = {
    directA: 0, insightA: 0, boost3A: 0, boost2A: 0, stepA: 0,
    directB: 0, insightB: 0, boost3B: 0, boost2B: 0, stepB: 0
  };

  if (kind === "chi") {
    title = "Chi / Ori";
    body =
      "You reached the center tile – the piece of God that walks as you.\n\n" +
      "In Igbo and Yoruba thought, Chi / Ori is the fragment of the divine that took “you” as its assignment.\n\n" +
      "On this run, what feels more true?";
    choiceA = "I know myself through what I did (movement).";
    choiceB = "I know myself through what I understood (insight).";
    deltas.directA = 2;
    deltas.stepA = 5;
    deltas.insightB = 2;
    deltas.stepB = 5;
  } else if (kind === "destiny") {
    title = "Destiny Tile";
    body =
      `Life Path ${profile.lifePath} keeps humming behind you.\n\n` +
      'Igbo proverb: "Ihe onye na-eme ugboro ugboro, bụ ya na-akpụ ya." – ' +
      "what you do repeatedly is what shapes you.\n\n" +
      "Right now, how do you repeat yourself?";
    choiceA = "I double down on action – even if I’m not ready.";
    choiceB = "I double down on reflection – even if it slows me down.";
    deltas.directA = 2;
    deltas.boost3A = 1;
    deltas.stepA = 5;
    deltas.insightB = 2;
    deltas.boost2B = 1;
    deltas.stepB = -5;
  } else if (kind === "province") {
    title = "Province Tile";
    let line;
    if (elem === "fire") line = "Fire province asks: will you add flame or clear smoke?";
    else if (elem === "water") line = "Water province asks: will you dam the river or open the floodgate?";
    else if (elem === "earth") line = "Earth province asks: will you hoard the stone or plant it as a marker?";
    else if (elem === "air") line = "Air province asks: will you keep talking or let silence do the work?";
    else line = "Edge province asks: will you stay between forms or commit to one?";

    body =
      line +
      "\n\nIgbo say: \"Onye ajụjụ adịghị efu ụzọ\" – the one who keeps asking does not lose the road.\n\n" +
      "How do you handle this question today?";
    choiceA = "Move as if I already answered it.";
    choiceB = "Listen so hard the answer has to come find me.";
    deltas.directA = 1;
    deltas.boost3A = 1;
    deltas.stepA = 3;
    deltas.insightB = 1;
    deltas.boost2B = 1;
    deltas.stepB = -3;
  } else if (kind === "koan") {
    title = "Koan Tile";
    let koan;
    switch (idx % 4) {
      case 0:
        koan = "When the door opens, do you step through or look back first?";
        choiceA = "Step through, then remember.";
        choiceB = "Look back, then step.";
        deltas.directA = 1;
        deltas.stepA = 2;
        deltas.insightB = 1;
        break;
      case 1:
        koan = "If you drop a burden, do you walk faster or walk softer?";
        choiceA = "Faster – distance is my relief.";
        choiceB = "Softer – awareness is my relief.";
        deltas.directA = 1;
        deltas.stepA = 3;
        deltas.insightB = 1;
        deltas.stepB = -1;
        break;
      case 2:
        koan = "Your thought becomes a knife or a key. Which do you sharpen today?";
        choiceA = "Knife – cut what no longer belongs.";
        choiceB = "Key – open what has been closed.";
        deltas.directA = 1;
        deltas.stepA = 1;
        deltas.insightB = 1;
        deltas.stepB = 1;
        break;
      default:
        koan = "If your life is a proverb, who in your bloodline needs to hear it?";
        choiceA = "Live it loudly so the village can’t ignore it.";
        choiceB = "Live it quietly until I believe it myself.";
        deltas.directA = 1;
        deltas.stepA = 2;
        deltas.insightB = 1;
        deltas.stepB = -2;
        break;
    }
    body = koan + "\n\nÒgbè / Òyèkú remind: beginnings and endings lean on each other.";
  } else if (kind === "karma") {
    title = "Karma Tile";
    body =
      "You pass someone whose spirit you can feel from the corner of your eye.\n\n" +
      "If you were in an Uber and your driver’s vibe felt off, would you shut down\n" +
      "or stay present enough to notice the red flags?\n\n" +
      "Tiny choices reroute whole timelines.";
    choiceA = "I shut down – it’s not my business.";
    choiceB = "I stay present – it might be my assignment.";
    deltas.insightA = 1;
    deltas.stepA = 10;
    deltas.insightB = 2;
    deltas.boost2B = 1;
    deltas.stepB = -10;
  } else {
    title = "Crossroads";
    body =
      "You have reached an ordinary-looking square.\n\n" +
      "Nri teaching: not every fork in the road announces itself. Some look like a normal day.\n\n" +
      "How do you treat this day?";
    choiceA = "As a chance to move something forward.";
    choiceB = "As a chance to see something clearer.";
    deltas.directA = 1;
    deltas.stepA = 1;
    deltas.insightB = 1;
  }

  return { title, body, choiceA, choiceB, deltas, index: idx, kind };
}

function drawDimBackground() {
  push();
  noStroke();
  rectMode(CORNER);
  fill(0, 220);
  rect(0, 0, width, height);
  pop();
}

// helper: build fine-print string for choice effects
function formatChoiceEffects(direct, insight, boost3, boost2, step) {
  let parts = [];
  if (step) parts.push((step > 0 ? "+" : "") + step + " steps");
  if (direct) parts.push((direct > 0 ? "+" : "") + direct + " direct");
  if (insight) parts.push((insight > 0 ? "+" : "") + insight + " insight");
  if (boost3) parts.push((boost3 > 0 ? "+" : "") + boost3 + " ×3 token" + (Math.abs(boost3) > 1 ? "s" : ""));
  if (boost2) parts.push((boost2 > 0 ? "+" : "") + boost2 + " ×2 token" + (Math.abs(boost2) > 1 ? "s" : ""));
  if (!parts.length) return "No stat change.";
  return parts.join("  |  ");
}

// ---------- CENTERED EVENT OVERLAY, COLOR MATCHES TILE ----------

function drawEventOverlay() {
  let boxW = width * 0.72;
  let boxH = height * 0.56;
  let cx = width / 2;
  let cy = height / 2;

  push();
  rectMode(CENTER);

  let base = kindColor(currentEventTile ? currentEventTile.kind : "plain");
  base.setAlpha(235);
  fill(base);
  stroke(255, 180);
  strokeWeight(2);
  rect(cx, cy, boxW, boxH, 22);

  // TITLE
  fill(255, 230, 180);
  noStroke();
  textAlign(CENTER, TOP);
  textSize(18);
  text(
    currentEventData.title + " — Tile " + (currentEventData.index + 1),
    cx,
    cy - boxH / 2 + 18
  );

  // BODY – smaller font, softer line spacing, some color variation
  textAlign(CENTER, TOP);
  textSize(12);
  let bodyLines = currentEventData.body.split("\n");
  let yBody = cy - boxH / 2 + 60;

  for (let i = 0; i < bodyLines.length; i++) {
    let ln = bodyLines[i];
    if (ln.trim().length === 0) {
      yBody += 8;
      continue;
    }

    // color logic: first line = soft teal, proverb / Chi / Ori lines = gold, rest = white
    if (i === 0) {
      fill(200, 245, 245); // intro line
    } else if (
      ln.includes("Igbo") ||
      ln.includes("Nri") ||
      ln.includes("Ògbè") ||
      ln.includes("Òyèkú") ||
      ln.includes("Chi") ||
      ln.includes("Ori")
    ) {
      fill(255, 235, 190); // proverb / cosmology
    } else {
      fill(245); // default
    }

    text(ln, cx, yBody);
    yBody += 18;
  }

  // CHOICES
  let btnW = boxW - 130;
  let btnH = 48;
  let firstBtnY = cy + boxH / 2 - 130;
  let secondBtnY = firstBtnY + 70;

  textAlign(CENTER, CENTER);
  textSize(13);

  // A button
  let btnAX = cx;
  choiceABox = { x: btnAX - btnW / 2, y: firstBtnY - btnH / 2, w: btnW, h: btnH };
  stroke(255, 210);
  strokeWeight(1.6);
  fill(0, 45);
  rect(btnAX, firstBtnY, btnW, btnH, 10);
  noStroke();
  fill(235, 250, 210); // warm, slightly golden-green
  text("A: " + currentEventData.choiceA, btnAX, firstBtnY);

  // B button
  let btnBX = cx;
  choiceBBox = { x: btnBX - btnW / 2, y: secondBtnY - btnH / 2, w: btnW, h: btnH };
  stroke(255, 210);
  strokeWeight(1.6);
  fill(0, 45);
  rect(btnBX, secondBtnY, btnW, btnH, 10);
  noStroke();
  fill(210, 230, 255); // cooler blue for contrast
  text("B: " + currentEventData.choiceB, btnBX, secondBtnY);

  // Fine-print numeric effects, in black, under each button
  let d = currentEventData.deltas;
  let effA = formatChoiceEffects(d.directA, d.insightA, d.boost3A, d.boost2A, d.stepA);
  let effB = formatChoiceEffects(d.directB, d.insightB, d.boost3B, d.boost2B, d.stepB);

  textAlign(CENTER, TOP);
  textSize(10);
  fill(0); // black fine print
  text(effA, btnAX, firstBtnY + btnH / 2 + 6);
  text(effB, btnBX, secondBtnY + btnH / 2 + 6);

  // FOOTER
  textAlign(CENTER, TOP);
  textSize(11);
  fill(230);
  text("Press 1 for A, 2 for B.", cx, secondBtnY + btnH / 2 + 28);

  pop();
}

// ---------- END EVENT OVERLAY ----------

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function resolveChoice(choice) {
  if (!currentEventData) return;
  let d = currentEventData.deltas;

  if (choice === "A") {
    directScore += d.directA || 0;
    insightScore += d.insightA || 0;
    boost3 += d.boost3A || 0;
    boost2 += d.boost2A || 0;
    addDecisionNote(currentEventData.index, "A");
  } else {
    directScore += d.directB || 0;
    insightScore += d.insightB || 0;
    boost3 += d.boost3B || 0;
    boost2 += d.boost2B || 0;
    addDecisionNote(currentEventData.index, "B");
  }

  // apply karmic step deltas (+10, -5, etc.)
  let stepDelta = choice === "A" ? (d.stepA || 0) : (d.stepB || 0);
  if (stepDelta !== 0) {
    stepsTaken += stepDelta;
    if (stepsTaken < 0) stepsTaken = 0;
    checkKarmaLimit();
    if (state === "summary") return;
  }

  let reachedChi = currentEventData.kind === "chi";

  currentEventTile = null;
  currentEventData = null;

  if (reachedChi && !endedByKarma) {
    endedByKarma = false;
    state = "summary";

    // 🔴 SAVE THE RUN WHEN YOU REACH CHI / ORI
    saveGameRunToServer();

    startScorePlayback();
  } else if (!endedByKarma) {
    state = "playing";
  }
}

// ---------- SUMMARY / SCORE ----------

function drawSummaryOverlay() {
  let boxW = width * 0.7;
  let boxH = height * 0.6;
  let cx = width / 2;
  let cy = height / 2;

  push();
  rectMode(CENTER);
  fill(0, 230);
  stroke(255, 180);
  rect(cx, cy, boxW, boxH, 20);

  // Colorful header text
  textAlign(CENTER, TOP);
  textSize(20);
  let title = endedByKarma
    ? "Karma Overload – Reading"
    : "Run Summary – Chi / Ori Reading";
  fill(200, 240, 255);
  text(title, cx, cy - boxH / 2 + 20);

  // Body lines with varied color accents
  textSize(13);
  let lines = [];
  lines.push(`Initials: ${profile.initials.toUpperCase()}`);
  lines.push(`Sun: ${profile.sunSign} | Rising: ${profile.risingSign} | Moon: ${profile.moonSign}`);
  lines.push(`Element: ${profile.element.toUpperCase()} | Planet: ${profile.dominantPlanet}`);
  lines.push(`Life Path: ${profile.lifePath} | Music Key: ${profile.musicKey}`);
  lines.push(`Province: ${profile.province}`);
  lines.push("");
  lines.push(`Steps taken: ${stepsTaken}/${MAX_STEPS}`);
  lines.push(`Direct choices: ${directScore}`);
  lines.push(`Insight choices: ${insightScore}`);
  lines.push("");

  let reading;
  if (endedByKarma) {
    reading =
      "You hit 888 steps – too much motion to hear your Chi clearly this run.\n" +
      "Sometimes the lesson is that constant movement is its own avoidance.\n" +
      "Next time, see what happens when you move slower but truer.";
  } else if (directScore > insightScore) {
    reading = "Your Chi leaned toward movement: you tended to find yourself by stepping first.";
  } else if (insightScore > directScore) {
    reading = "Your Chi leaned toward reflection: you tended to find yourself by seeing deeply first.";
  } else {
    reading = "Your Chi balanced movement and reflection on this run.";
  }
  lines.push(reading);
  lines.push("");
  lines.push("The melody (if sound is enabled) is your path translated into your scale.");
  lines.push("Each A/B decision became a note in that pattern.");

  let y = cy - boxH / 2 + 60;
  for (let i = 0; i < lines.length; i++) {
    let ln = lines[i];

    // Slightly different colors for blocks
    if (i <= 4) {
      fill(190, 230, 255); // profile block – blueish
    } else if (i >= 5 && i <= 8) {
      fill(210, 255, 210); // stats block – greenish
    } else if (i === 9 || i === 10 || i === 11) {
      fill(255, 230, 190); // main reading – warm gold
    } else {
      fill(235); // neutral
    }

    let parts = ln.split("\n");
    for (let p of parts) {
      text(p, cx, y);
      y += 18;
    }
  }

  // Restart hint
  textSize(12);
  fill(220, 220, 255);
  text("Press ENTER to restart with the same birth data.", cx, cy + boxH / 2 - 30);

  // Green "Gallery" button near bottom
  let gW = 170;
  let gH = 40;
  let gx = cx;
  let gy = cy + boxH / 2 - 80;
  galleryButton = { x: gx - gW / 2, y: gy - gH / 2, w: gW, h: gH };

  rectMode(CENTER);
  stroke(0, 120, 60);
  fill(70, 220, 130); // bright green
  rect(gx, gy, gW, gH, 12);

  noStroke();
  fill(10, 40, 10);
  textAlign(CENTER, CENTER);
  textSize(13);
  text("Open Gallery (last runs)", gx, gy);

  pop();
}

// Colorful radial burst when game ends
function drawEndCelebration() {
  if (!summaryStartTime) return;

  push();
  translate(width / 2, height / 2);
  colorMode(HSB, 360, 100, 100, 100);

  let t = (millis() - summaryStartTime) / 1000.0;
  let count = 80;

  for (let i = 0; i < count; i++) {
    let angle = TWO_PI * i / count;
    let pulse = 60 + 40 * sin(t * 2 + i * 0.2);
    let r = max(40, pulse);

    let hue = (i * 9 + t * 40) % 360;
    let col = color(hue, 80, 100, 70);

    stroke(col);
    strokeWeight(2);
    line(0, 0, cos(angle) * r, sin(angle) * r);

    noStroke();
    fill(col);
    ellipse(cos(angle) * r, sin(angle) * r, 4, 4);
  }

  pop();
  colorMode(RGB, 255, 255, 255, 255);
}

function restartRun() {
  tokenIndex = 0;
  targetIndex = 0;
  tokenPos = tileCenter(pathTiles[0]);
  die1 = null;
  die2 = null;
  lastTotal = null;
  animDie1 = 1;
  animDie2 = 1;
  stepsTaken = 0;
  directScore = 0;
  insightScore = 0;
  boost3 = 0;
  boost2 = 0;
  decisionNotes = [];
  playingSequence = false;
  seqIndex = 0;
  endedByKarma = false;
  summaryStartTime = 0;
  runSaved = false; // 🔁 allow next run to be saved
  state = "playing";
}

// ---------- NOTES / SCORE PLAYBACK ----------

function addDecisionNote(tileIndex, choice) {
  if (!scaleNotes.length) return;
  let degreeOffset = choice === "A" ? 0 : 3;
  let degree = (tileIndex + degreeOffset) % scaleNotes.length;
  let midi = scaleNotes[degree];
  decisionNotes.push(midi);
}
/* ---------- SAVE RUN TO SERVER ---------- */

function saveGameRunToServer() {
  // don’t double-save, and don’t save if profile isn't set
  if (runSaved || !profile) return;
  runSaved = true;

  const payload = {
    timestamp: Date.now(),
    initials: profile.initials || "",
    lifePath: profile.lifePath || null,
    musicKey: profile.musicKey || "",
    element: profile.element || "",
    province: profile.province || "",
    stepsTaken: stepsTaken || 0,
    maxSteps: MAX_STEPS,
    directScore: directScore || 0,
    insightScore: insightScore || 0,
    endedByKarma: !!endedByKarma,
    decisionNotes: Array.isArray(decisionNotes) ? decisionNotes : []
  };

  fetch("/api/games", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })
    .then((res) => res.json())
    .then((data) => {
      console.log("Run saved:", data);
    })
    .catch((err) => {
      console.error("Error saving run:", err);
    });
}

function startScorePlayback() {
  if (!audioReady || !decisionNotes.length) {
    playingSequence = false;
  } else {
    playingSequence = true;
    seqIndex = 0;
    nextNoteTime = millis();
  }
  summaryStartTime = millis(); // start celebration timing

  // Snapshot this run into gallery (for current session)
  saveRunToGallery();
}

function updateScorePlayback() {
  if (!playingSequence || !audioReady) return;
  if (seqIndex >= decisionNotes.length) {
    playingSequence = false;
    return;
  }
  if (millis() >= nextNoteTime) {
    let midi = decisionNotes[seqIndex];
    playMidiNote(midi, 0.3);
    seqIndex++;
    nextNoteTime = millis() + 350;
  }
}

function playMidiNote(midi, dur) {
  if (!audioReady || !synth) return;
  let freq = 440 * Math.pow(2, (midi - 69) / 12);
  try {
    synth.triggerAttackRelease(freq, dur);
  } catch (e) { }
}

// ---------- ONBOARDING OVERLAY ----------

function drawOnboardingOverlay() {
  push();
  fill(0, 210);
  rectMode(CENTER);
  rect(width / 2, height / 2, width * 0.6, height * 0.55, 20);

  // Title
  fill(255);
  textAlign(CENTER, TOP);
  textSize(18);
  text("Enter once. The engine calculates the rest.", width / 2, height / 2 - 160);

  // Main explainer
  textSize(12);
  let msg = [
    "Initials, birthdate, ethnicity, location, and day/night →",
    "Life Path, Sun, Rising, Moon, Element, Planet, Province, Music Key.",
    "",
    "Then each double dice roll walks you around a 64-tile cosmic loop.",
    "Every tile asks an A/B question from Zen, Ifá, and Nri logic.",
    "Your pattern of choices becomes a reading and a melody.",
    ""
  ];

  let y = height / 2 - 135;
  for (let line of msg) {
    text(line, width / 2, y);
    y += 18;
  }

  // BOOSTS explainer
  y += 6;
  textSize(13);
  fill(255, 120, 120); // bright red-ish to flag importance
  text("BOOSTS (extra manual moves):", width / 2, y);
  y += 18;

  textSize(11);
  fill(255, 180, 180);
  text("• You EARN boost tokens from certain tiles (Destiny / Province / Karma).", width / 2, y);
  y += 16;
  text("• When it's your turn (before rolling), you can SPEND them to nudge your path:", width / 2, y);
  y += 18;

  fill(255, 200, 200);
  text("   F = +3 steps   |   D = −3 steps   (uses a ×3 token)", width / 2, y);
  y += 16;
  text("   J = +2 steps   |   K = −2 steps   (uses a ×2 token)", width / 2, y);
  y += 20;

  textSize(11);
  fill(230);
  text("Boosts are for small corrections: escaping bad vibes, leaning into good ones.", width / 2, y);

  pop();
}

// ---------- GALLERY LOGIC ----------

// choose which of the 9 mp3s to attach to a run
function chooseTrackIndexForProfile(p) {
  // deterministic but a little "cosmic":
  // lifePath (1–9) plus index of sun sign in SIGNS, mod length
  let signIndex = SIGNS.indexOf(p.sunSign);
  if (signIndex < 0) signIndex = 0;
  let base = (p.lifePath || 1) + signIndex;
  return base % TRACK_LABELS.length;
}

// snapshot this finished run into galleryRuns
function saveRunToGallery() {
  if (!profile) return;

  let trackIndex = chooseTrackIndexForProfile(profile);

  let snapshot = {
    initials: profile.initials,
    sunSign: profile.sunSign,
    risingSign: profile.risingSign,
    moonSign: profile.moonSign,
    element: profile.element,
    province: profile.province,
    musicKey: profile.musicKey,
    lifePath: profile.lifePath,
    stepsTaken: stepsTaken,
    directScore: directScore,
    insightScore: insightScore,
    endedByKarma: endedByKarma,
    trackIndex: trackIndex
  };

  // newest first
  galleryRuns.unshift(snapshot);
  if (galleryRuns.length > 12) galleryRuns.pop();
}

// color helper for gallery cards
function elementColor(el) {
  if (!el) return color(200, 200, 210);
  el = el.toLowerCase();
  if (el === "fire") return color(255, 150, 110);
  if (el === "water") return color(120, 190, 255);
  if (el === "earth") return color(170, 220, 160);
  if (el === "air") return color(200, 210, 255);
  return color(220, 200, 255);
}

function drawGallery() {
  push();
  textAlign(CENTER, TOP);
  fill(255);
  textSize(22);
  text("Cosmic Gallery – last runs this session", width / 2, 30);

  textSize(12);
  fill(210);
  text("Click a card's play button to hear its assigned track. Press ENTER to go back.", width / 2, 55);

  if (!galleryRuns.length) {
    fill(230);
    text("No finished runs yet. Play once to seed the gallery.", width / 2, height / 2);
    pop();
    return;
  }

  // grid layout
  let cols = 2;
  let rows = ceil(galleryRuns.length / cols);
  let tileW = width * 0.4;
  let tileH = height * 0.18;
  let startX = width * 0.5 - tileW - 30;
  let startY = 90;

  galleryTileRects = [];

  for (let i = 0; i < galleryRuns.length; i++) {
    let c = i % cols;
    let r = floor(i / cols);
    let x = startX + c * (tileW + 60);
    let y = startY + r * (tileH + 30);

    let run = galleryRuns[i];
    let cardCol = elementColor(run.element);
    cardCol.setAlpha(235);

    rectMode(CORNER);
    stroke(255, 120);
    strokeWeight(1.5);
    fill(cardCol);
    rect(x, y, tileW, tileH, 18);

    let innerX = x + 16;
    let innerY = y + 14;

    textAlign(LEFT, TOP);
    textSize(14);
    fill(20);
    text(
      `${(run.initials || "??").toUpperCase()} — ${run.element || ""} / ${run.musicKey || ""}`,
      innerX,
      innerY
    );
    innerY += 22;

    textSize(11);
    fill(25);
    text(`Sun: ${run.sunSign} | Rising: ${run.risingSign} | Moon: ${run.moonSign}`, innerX, innerY);
    innerY += 16;
    text(`Life Path: ${run.lifePath} | Steps: ${run.stepsTaken}/${MAX_STEPS}`, innerX, innerY);
    innerY += 16;
    text(`Direct: ${run.directScore} | Insight: ${run.insightScore}`, innerX, innerY);
    innerY += 16;

    let trackIndex = run.trackIndex ?? 0;
    let label = TRACK_LABELS[trackIndex] || "track";
    fill(40, 70, 90);
    text(`Track: ${label}.mp3`, innerX, innerY);

    // play button
    let btnW = 70;
    let btnH = 26;
    let bx = x + tileW - btnW - 18;
    let by = y + tileH - btnH - 16;

    let isThisPlaying =
      currentRunPlaying === i &&
      trackPool[trackIndex] &&
      trackPool[trackIndex].isPlaying();

    rectMode(CORNER);
    if (isThisPlaying) {
      stroke(0, 110, 60);
      fill(80, 230, 150);
    } else {
      stroke(50, 50, 60, 160);
      fill(255, 255, 255, 70);
    }
    rect(bx, by, btnW, btnH, 10);

    noStroke();
    fill(isThisPlaying ? 10 : 20);
    textAlign(CENTER, CENTER);
    textSize(12);
    text(isThisPlaying ? "⏸ stop" : "▶ play", bx + btnW / 2, by + btnH / 2);

    galleryTileRects[i] = {
      x,
      y,
      w: tileW,
      h: tileH,
      playButton: { x: bx, y: by, w: btnW, h: btnH }
    };
  }

  pop();
}

// Handle click inside gallery
function handleGalleryClick(mx, my) {
  for (let i = 0; i < galleryTileRects.length; i++) {
    let r = galleryTileRects[i];
    if (!r || !r.playButton) continue;
    let b = r.playButton;
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      toggleRunTrack(i);
      return;
    }
  }
}

// Toggle playing of a run's associated track
function toggleRunTrack(runIndex) {
  if (!galleryRuns[runIndex]) return;
  let trackIndex = galleryRuns[runIndex].trackIndex ?? 0;
  trackIndex = trackIndex % TRACK_LABELS.length;

  // stop all tracks first
  for (let t of trackPool) {
    if (t && t.isPlaying()) t.stop();
  }

  if (currentRunPlaying === runIndex) {
    currentRunPlaying = -1;
    return;
  }

  let snd = trackPool[trackIndex];
  if (snd) {
    snd.play();
    currentRunPlaying = runIndex;
  }
}
