// ------------------------------------------------
//  -- ---- --  |  EK DEKHI DAS  - v2 light
//
//  HOW TO USE:
//  1. Go to editor.p5js.org
//  2. Replace ALL of sketch.js with this file
//  3. Click the "<>" icon, open index.html
//  4. Add inside <head>:
//     <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;700&display=swap" rel="stylesheet">
//  5. Run - allow camera + microphone
//  6. Just speak. No button needed.
//  7. SPACE = simulate correct word for testing
// ------------------------------------------------

const WORDS = [
  { np:"एक",   roman:"Ek",     n:1  },
  { np:"दुई",  roman:"Dui",    n:2  },
  { np:"तीन",  roman:"Teen",   n:3  },
  { np:"चार",  roman:"Char",   n:4  },
  { np:"पाँच", roman:"Paanch", n:5  },
  { np:"छ",    roman:"Chha",   n:6  },
  { np:"सात",  roman:"Saat",   n:7  },
  { np:"आठ",   roman:"Aath",   n:8  },
  { np:"नौ",   roman:"Nau",    n:9  },
  { np:"दस",   roman:"Das",    n:10 },
];

const MATCHES = [
  ["एक","ek","aik","ak","one","1","iik","aek","eak"],
  ["दुई","dui","do","two","2","doo","dwee","du","dooee"],
  ["तीन","teen","tin","three","3","theen","tine","tien"],
  ["चार","char","four","4","chaar","chur","cha"],
  ["पाँच","paanch","panch","five","5","paunch","punch","panche"],
  ["छ","chha","cha","six","6","chhah","chah","cca"],
  ["सात","saat","sat","seven","7","saath","sath"],
  ["आठ","aath","ath","eight","8","aat","atta","aata","ate"],
  ["नौ","nau","naw","nine","9","now","nou","nao"],
  ["दस","das","ten","10","dass","daas","duss","dhas"],
];

// -- STATE ----------------------------------------
let current       = 0;
let done          = new Array(10).fill(false);
let recog         = null;
let isActive      = true;
let successLock   = false;
let lastSuccessAt = 0;
let wordState     = "idle"; // idle | listening | success

// -- VISUALS --------------------------------------
let leaves       = [];
let ripples      = [];
let cam          = null;
let camReady     = false;
let cardScale    = 1;
let cardScaleTarget = 1;
let ringPhase    = 0;
let showComplete = false;

// Subtle particle motes - light dust floating up
let motes = [];

// ------------------------------------------------
function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont("'Noto Sans Devanagari', serif");

  cam = createCapture(VIDEO, () => { camReady = true; });
  cam.size(width, height);
  cam.hide();

  // Pre-scatter leaves and motes
  for (let i = 0; i < 18; i++) leaves.push(makeLeaf(random(width), random(height)));
  for (let i = 0; i < 40; i++) motes.push(makeMote(random(width), random(height)));

  initSpeech();
}

// ------------------------------------------------
function draw() {
  // Very light near-white background so camera pops
  background(245, 242, 235);

  // -- CAMERA - full bleed, bright, mirrored -----
  if (camReady) {
    // Sharp and bright when listening, blurred and dimmed on success
    if (wordState === "success") {
      drawingContext.filter = "blur(10px) brightness(0.7)";
    } else {
      drawingContext.filter = "none";
    }
    push();
    translate(width, 0);
    scale(-1, 1);
    image(cam, 0, 0, width, height);
    pop();
    drawingContext.filter = "none";
  }

  // -- VERY LIGHT NATURE OVERLAYS -----------------
  drawSoftVignette();
  drawMotes();
  drawLeaves();
  drawRipples();
  drawListenRing();

  // -- PROGRESS BAR -------------------------------
  drawProgressBar();

  // -- WORD CARD - bottom of screen ---------------
  drawWordCard();

  // -- DOTS ---------------------------------------
  drawDots();

  // -- NAV ----------------------------------------
  drawNavArrows();

  // -- COMPLETE -----------------------------------
  if (showComplete) drawCompleteScreen();

  // Ease card scale
  cardScale = lerp(cardScale, cardScaleTarget, 0.1);
  if (abs(cardScale - cardScaleTarget) < 0.003 && cardScaleTarget !== 1) {
    cardScaleTarget = 1;
  }
}

// ------------------------------------------------
//  SOFT VIGNETTE - barely-there, warm at edges only
// ------------------------------------------------
function drawSoftVignette() {
  noStroke();
  // Thin warm gradient at bottom to ground the card
  for (let i = 0; i < 4; i++) {
    let t = i / 4;
    fill(230, 220, 200, 30 * (1-t));
    rect(0, height*(0.78 + t*0.055), width, height*0.055);
  }
}

// ------------------------------------------------
//  MOTES - tiny bright pollen-like dots floating up
// ------------------------------------------------
function makeMote(x, y) {
  return {
    x: x !== undefined ? x : random(width),
    y: y !== undefined ? y : random(height),
    r:  random(1, 3.5),
    vy: random(-0.35, -0.08),
    vx: random(-0.18, 0.18),
    al: random(0.04, 0.18),
    wb: random(1000),
  };
}

function drawMotes() {
  let t = millis() * 0.001;
  noStroke();
  for (let m of motes) {
    let wob = sin(t*0.8 + m.wb) * 0.3;
    m.x += m.vx + wob;
    m.y += m.vy;
    fill(200, 185, 130, m.al * 255);
    ellipse(m.x, m.y, m.r*2, m.r*2);
    if (m.y < -10 || m.x < -10 || m.x > width+10) Object.assign(m, makeMote(random(width), height+10));
  }
}

// ------------------------------------------------
//  LEAVES - fewer, lighter, more translucent
// ------------------------------------------------
function makeLeaf(x, y) {
  return {
    x:    x !== undefined ? x : random(width),
    y:    y !== undefined ? y : height + 20,
    sz:   random(4, 14),
    vx:   random(-0.4, 0.4),
    vy:   random(-0.55, -0.12),
    ang:  random(TWO_PI),
    spin: random(-0.016, 0.016),
    al:   random(0.06, 0.19), // lower alpha — more translucent
    warm: random() > 0.5,     // warm sage vs warm amber
    wb:   random(1000),
  };
}

function drawLeaves() {
  let t = millis() * 0.001;
  noStroke();
  for (let l of leaves) {
    let wob = sin(t*1.1 + l.wb) * 0.45;
    l.x  += l.vx + wob;
    l.y  += l.vy;
    l.ang += l.spin;

    let fade = l.y < 80 ? l.al * (l.y/80) : l.al;

    // Warm sage green or amber - light, not dark forest
    let r2 = l.warm ? 130 : 175;
    let g2 = l.warm ? 165 : 148;
    let b2 = l.warm ?  85 :  48;

    push();
    translate(l.x, l.y);
    rotate(l.ang);
    fill(r2, g2, b2, fade * 255);
    beginShape();
    vertex(0, -l.sz);
    bezierVertex( l.sz*.65, -l.sz*.4,  l.sz*.65,  l.sz*.4, 0,  l.sz);
    bezierVertex(-l.sz*.65,  l.sz*.4, -l.sz*.65, -l.sz*.4, 0, -l.sz);
    endShape(CLOSE);
    stroke(r2*0.7, g2*0.7, b2*0.7, fade*100);
    strokeWeight(0.55);
    line(0, -l.sz*.75, 0, l.sz*.75);
    pop();

    if (l.y < -30 || l.x < -40 || l.x > width+40) Object.assign(l, makeLeaf());
  }
}

// ------------------------------------------------
//  RIPPLES
// ------------------------------------------------
function addRipple(x, y, success) {
  ripples.push({ x, y, r:0, al:0.45, success });
}

function drawRipples() {
  ripples = ripples.filter(r => r.al > 0.01);
  for (let r of ripples) {
    r.r  += 2.8;
    r.al *= 0.948;
    noFill();
    strokeWeight(1.1);
    stroke(
      r.success ? color(100, 175, 80, r.al*255)
                : color(140, 175, 100, r.al*140)
    );
    ellipse(r.x, r.y, r.r*2, r.r*0.58);
  }
}

// ------------------------------------------------
//  LISTENING RING - upper body area, very subtle
// ------------------------------------------------
function drawListenRing() {
  if (wordState !== "listening") return;
  ringPhase += 0.028;
  // Ring centered at ~upper third - frames the person's face/body
  let cx = width / 2;
  let cy = height * 0.35;
  let r  = min(width, height) * (0.28 + sin(ringPhase)*0.04);
  noFill();
  stroke(140, 185, 100, 38);
  strokeWeight(1.2);
  ellipse(cx, cy, r*2, r*2);
  stroke(140, 185, 100, 15);
  strokeWeight(0.8);
  ellipse(cx, cy, r*2.18, r*2.18);
}

// ------------------------------------------------
//  PROGRESS BAR
// ------------------------------------------------
function drawProgressBar() {
  let pct = done.filter(Boolean).length / 10;
  noStroke();
  fill(255, 255, 255, 50);
  rect(0, 0, width, 4);
  for (let i = 0; i < width*pct; i++) {
    let t = pct > 0 ? i/(width*pct) : 0;
    stroke(lerp(120,190,t), lerp(175,155,t), lerp(70,55,t), 200);
    line(i, 0, i, 4);
  }
}

// ------------------------------------------------
//  WORD CARD - bottom of screen
//  Very frosted, barely opaque so person sees themselves
// ------------------------------------------------
function drawWordCard() {
  let cw  = min(width * 0.88, 680);
  let ch  = min(height * 0.22, 155);
  let cx  = width / 2;
  // Anchor card near bottom - leaves upper 75% as pure mirror
  let cy  = height - ch/2 - height*0.055;

  push();
  translate(cx, cy);
  scale(cardScale);

  // Card - frosted glass, very low opacity
  noStroke();
  fill(255, 252, 245, wordState === "success" ? 52 : 40);
  rect(-cw/2, -ch/2, cw, ch, 18);

  // Subtle border
  noFill();
  strokeWeight(1);
  if (wordState === "success") {
    stroke(110, 180, 80, 130);
  } else if (wordState === "listening") {
    stroke(140, 175, 100, 75);
  } else {
    stroke(180, 175, 155, 45);
  }
  rect(-cw/2, -ch/2, cw, ch, 18);

  // -- Nepali word - large, grounded --------------
  textAlign(CENTER, CENTER);
  let ws = min(ch * 0.58, 95);
  textSize(ws);
  noStroke();

  if (wordState === "success") {
    fill(60, 140, 50, 255);
  } else if (wordState === "listening") {
    fill(40, 50, 30, 230);
  } else {
    fill(50, 55, 40, 200);
  }
  text(WORDS[current].np, 0, -ch*0.06);

  // -- Roman + number - right side, compact -------
  let rightX = cw*0.3;
  textAlign(LEFT, CENTER);

  textSize(min(ch*0.17, 22));
  fill(wordState === "success" ? color(60,140,50,210) : color(80,90,60,170));
  text(WORDS[current].roman, rightX, -ch*0.12);

  textSize(min(ch*0.13, 15));
  fill(120, 130, 100, 130);
  text(WORDS[current].n + " / 10", rightX, ch*0.14);

  // -- Status line - small, below word ------------
  textAlign(CENTER, CENTER);
  textSize(min(ch*0.13, 14));
  if (wordState === "success") {
    fill(60, 140, 50, 230);
    text("राम्रो! ✓", 0, ch*0.36);
  } else if (wordState === "listening") {
    fill(100, 120, 75, 180);
    text("सुन्दैछ...", 0, ch*0.36);
  } else {
    fill(130, 130, 110, 120);
    text("सुन्दैछ...", 0, ch*0.36);
  }

  pop();
}

// ------------------------------------------------
//  DOTS - just above card
// ------------------------------------------------
function drawDots() {
  let ch  = min(height * 0.22, 155);
  let dy  = height - ch - height*0.055 - 18;
  let dr  = min(width*0.013, 5);
  let gap = dr * 3.6;
  let sx  = width/2 - (9*gap)/2;

  for (let i = 0; i < 10; i++) {
    let x = sx + i*gap;
    noStroke();
    if (done[i]) {
      fill(90, 155, 65, 210);
    } else if (i === current) {
      fill(175, 140, 50, 230);
    } else {
      fill(100, 100, 80, 90);
    }
    ellipse(x, dy, dr*2, dr*2);

    if (i === current) {
      noFill();
      stroke(175, 140, 50, 60);
      strokeWeight(0.8);
      ellipse(x, dy, dr*3.5, dr*3.5);
    }
  }
}

// ------------------------------------------------
//  NAV ARROWS - slim, translucent, mid-screen
// ------------------------------------------------
function drawNavArrows() {
  let br  = min(width*0.048, 30);
  let pad = br * 1.7;
  let cy  = height * 0.42; // Upper area next to face, not blocking body

  if (current > 0) {
    noStroke(); fill(255, 252, 245, 55);
    ellipse(pad, cy, br*2, br*2);
    noFill(); stroke(120, 150, 90, 90); strokeWeight(0.9);
    ellipse(pad, cy, br*2, br*2);
    noStroke(); fill(80, 100, 55, 160);
    triangle(pad-br*.28, cy, pad+br*.2, cy-br*.33, pad+br*.2, cy+br*.33);
  }
  if (current < 9) {
    noStroke(); fill(255, 252, 245, 55);
    ellipse(width-pad, cy, br*2, br*2);
    noFill(); stroke(120, 150, 90, 90); strokeWeight(0.9);
    ellipse(width-pad, cy, br*2, br*2);
    noStroke(); fill(80, 100, 55, 160);
    triangle(width-pad+br*.28, cy, width-pad-br*.2, cy-br*.33, width-pad-br*.2, cy+br*.33);
  }
}

// ------------------------------------------------
//  COMPLETE SCREEN - light, warm
// ------------------------------------------------
function drawCompleteScreen() {
  // Very light wash - camera still slightly visible
  noStroke(); fill(240, 235, 220, 190);
  rect(0, 0, width, height);

  textAlign(CENTER, CENTER);

  textSize(min(width*0.15, 115));
  fill(70, 150, 55, 255);
  text("शाबास!", width/2, height*0.36);

  textSize(min(width*0.026, 17));
  fill(90, 100, 65, 180);
  text("SHABASH  .  WELL DONE", width/2, height*0.5);

  // Restart button
  let bw = min(width*0.4, 240), bh = 48;
  let bx = width/2-bw/2, by = height*0.62-bh/2;
  noFill(); stroke(100, 155, 75, 140); strokeWeight(1.1);
  rect(bx, by, bw, bh, bh/2);
  noStroke(); fill(80, 110, 55, 200);
  textSize(min(width*0.022, 14));
  text("फेरि गर्नुस्  /  AGAIN", width/2, height*0.62);
}

// ------------------------------------------------
//  SPEECH
// ------------------------------------------------
function initSpeech() {
  let SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    wordState = "idle";
    console.warn("No Speech API — press SPACE to simulate.");
    return;
  }
  startListening("ne-NP");
}

function startListening(lang) {
  if (!isActive) return;
  let SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  recog = new SR();
  recog.lang            = lang || "ne-NP";
  recog.continuous      = true;
  recog.interimResults  = true;
  recog.maxAlternatives = 8;

  recog.onstart  = () => { wordState = "listening"; };

  recog.onresult = (e) => {
    if (successLock) return;
    let res   = e.results[e.results.length-1];
    let heard = [];
    for (let i = 0; i < res.length; i++) heard.push(res[i].transcript.trim().toLowerCase());
    if (tryMatch(heard)) triggerSuccess();
  };

  recog.onerror = (e) => {
    if (e.error === "no-speech" || e.error === "aborted") { schedRestart(lang); return; }
    if (e.error === "language-not-supported")             { schedRestart("en-US"); return; }
    schedRestart(lang);
  };

  recog.onend = () => { if (isActive && !successLock) schedRestart(lang); };

  try { recog.start(); } catch(e) { schedRestart(lang); }
}

function schedRestart(lang) {
  if (!isActive) return;
  setTimeout(() => {
    if (!isActive) return;
    try { if (recog) recog.stop(); } catch(e) {}
    recog = null;
    startListening(lang);
  }, 260);
}

function lev(a, b) {
  let m=a.length, n=b.length, d=[];
  for (let i=0;i<=m;i++) d[i]=[i];
  for (let j=0;j<=n;j++) d[0][j]=j;
  for (let i=1;i<=m;i++)
    for (let j=1;j<=n;j++)
      d[i][j]=a[i-1]===b[j-1] ? d[i-1][j-1] : 1+Math.min(d[i-1][j],d[i][j-1],d[i-1][j-1]);
  return d[m][n];
}

function tryMatch(heard) {
  if (Date.now()-lastSuccessAt < 2200) return false;
  for (let h of heard) {
    let clean = h.replace(/[,.!?\s]/g,"").toLowerCase();
    if (!clean || clean.length < 1) continue;
    for (let t of MATCHES[current]) {
      let tl = t.toLowerCase();
      if (clean.includes(tl) || tl.includes(clean)) return true;
      if (clean.length>=2 && tl.length>=2 && lev(clean,tl)<=2) return true;
    }
  }
  return false;
}

function triggerSuccess() {
  if (successLock) return;
  successLock     = true;
  lastSuccessAt   = Date.now();
  done[current]   = true;
  wordState       = "success";
  cardScaleTarget = 1.06;

  // Ripples near the card / bottom area
  let cx = width/2;
  let cy = height * 0.75;
  for (let i=0;i<7;i++) {
    setTimeout(() => addRipple(cx+random(-120,120), cy+random(-60,60), true), i*80);
  }
  // A few celebratory leaves from lower screen
  for (let i=0;i<6;i++) {
    let l = makeLeaf(cx+random(-100,100), height*0.7);
    l.vy  = random(-1.2, -0.4);
    l.al  = 0.22;
    leaves.push(l);
  }

  setTimeout(() => {
    cardScaleTarget = 1;
    successLock     = false;
    if (current < 9) {
      current++;
      wordState = "listening";
    } else {
      isActive     = false;
      showComplete = true;
      wordState    = "idle";
      try { if (recog) recog.stop(); } catch(e) {}
    }
  }, 1900);
}

// ------------------------------------------------
//  INPUT
// ------------------------------------------------
function mousePressed() {
  if (showComplete) {
    let bw=min(width*0.4,240), bh=48;
    let bx=width/2-bw/2, by=height*0.62-bh/2;
    if (mouseX>bx&&mouseX<bx+bw&&mouseY>by&&mouseY<by+bh) { doRestart(); return; }
  }
  let br=min(width*0.048,30), pad=br*1.7, cy=height*0.42;
  if (current>0 && dist(mouseX,mouseY,pad,cy)<br) { current--; return; }
  if (current<9 && dist(mouseX,mouseY,width-pad,cy)<br) { current++; return; }

  // Dot tap
  let ch=min(height*0.22,155);
  let dy=height-ch-height*0.055-18;
  let dr=min(width*0.013,5), gap=dr*3.6, sx=width/2-(9*gap)/2;
  for (let i=0;i<10;i++) {
    if (dist(mouseX,mouseY,sx+i*gap,dy)<dr*3) { current=i; return; }
  }
}

function keyPressed() {
  if (key===" ") { if (!successLock) triggerSuccess(); }
  if (keyCode===RIGHT_ARROW&&current<9) current++;
  if (keyCode===LEFT_ARROW&&current>0)  current--;
}

function doRestart() {
  done=[...new Array(10)].map(()=>false);
  current=0; successLock=false; lastSuccessAt=0;
  isActive=true; showComplete=false; wordState="listening";
  cardScale=1; cardScaleTarget=1;
  leaves=[]; motes=[];
  for (let i=0;i<18;i++) leaves.push(makeLeaf(random(width),random(height)));
  for (let i=0;i<40;i++) motes.push(makeMote(random(width),random(height)));
  initSpeech();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
