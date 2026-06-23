// Car Race game
const carCanvas = document.getElementById('carCanvas');
const carCtx = carCanvas.getContext('2d');
const carStartBtn = document.getElementById('carStartBtn');
const carSetup = document.getElementById('carSetup');
const carPlayerOneName = document.getElementById('carPlayerOneName');
const carPlayerTwoName = document.getElementById('carPlayerTwoName');
const carDifficultyGroup = document.getElementById('carDifficultyGroup');
const carEndActions = document.getElementById('carEndActions');
const carRestartBtn = document.getElementById('carRestartBtn');
const carModeButtons = document.querySelectorAll('[data-car-mode]');
const carDifficultyButtons = document.querySelectorAll('.pong-difficulty-btn');
let selectedCarDifficulty = 'easy';
carDifficultyButtons.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    selectedCarDifficulty = btn.dataset.pongDifficulty || btn.getAttribute('data-pong-difficulty') || 'easy';
    carDifficultyButtons.forEach(b=>b.classList.toggle('active', b===btn));
  });
});

// --- sprite assets (external SVG files in assets/images) ---
const playerCarImg1 = new Image(); playerCarImg1.src = 'assets/images/player_car_1.svg';
const playerCarImg2 = new Image(); playerCarImg2.src = 'assets/images/player_car_2.svg';
const obstacleCarImg = new Image(); obstacleCarImg.src = 'assets/images/obstacle_car.svg';
const busImg = new Image(); busImg.src = 'assets/images/bus.svg';
const truckImg = new Image(); truckImg.src = 'assets/images/truck.svg';
const boxImg = new Image(); boxImg.src = 'assets/images/box.svg';

const obstacleImageMap = { car: obstacleCarImg, bus: busImg, truck: truckImg, box: boxImg };


// wire up mode buttons (already present further down but ensure consistent behavior)

const carGameStatus = document.getElementById('carGameStatus');
const carLivesEl = document.getElementById('carLives');
const carLeftLabel = document.getElementById('carLeftLabel');
const carRightLabel = document.getElementById('carRightLabel');

let carAnimationId = null;
let carRunning = false;
let carMode = 'single';
const LANES = 5;
let displayWidth = 900;
let displayHeight = 700;
let laneWidth = displayWidth / LANES;
let dpr = window.devicePixelRatio || 1;

function resizeCanvas() {
  const parentWidth = carCanvas.parentElement ? carCanvas.parentElement.clientWidth : 0;
  displayWidth = parentWidth > 0 ? Math.min(900, parentWidth) : 900;
  displayHeight = 700;
  dpr = window.devicePixelRatio || 1;
  carCanvas.width = Math.floor(displayWidth * dpr);
  carCanvas.height = Math.floor(displayHeight * dpr);
  carCanvas.style.width = displayWidth + 'px';
  carCanvas.style.height = displayHeight + 'px';
  carCtx.setTransform(dpr,0,0,dpr,0,0);
  laneWidth = displayWidth / LANES;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function roundRect(ctx,x,y,w,h,r,fill,stroke){
  if (typeof r === 'undefined') r=5;
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// Players
function createPlayer(id, keys) {
  return {
    id,
    lane: Math.floor(LANES/2),
    x: 0,
    y: displayHeight - 80,
    lastMove: 0,
    aiLast: 0,
    speedX: 1,
    lives: 3,
    invincible: 0,
    name: id === 1 ? 'Player 1' : 'Player 2',
    keys,
    isBot: false,
    botLevel: 'easy'
  };
}

const player1 = createPlayer(1, {left:'ArrowLeft', right:'ArrowRight'});
const player2 = createPlayer(2, {left:'a', right:'d'});

let players = [player1];

// Obstacles
const obstacles = [];
let spawnTimer = 0;
let speedMultiplier = 1;
let lastTimestamp = null;
let elapsedTime = 0;

function spawnObstacle() {
  const lane = Math.floor(Math.random() * LANES);
  // prefer vehicle obstacles; at higher speed favor larger vehicles
  const r = Math.random();
  let type;
  if (r < 0.45) type = 'car';
  else if (r < 0.65) type = 'bus';
  else if (r < 0.8) type = 'truck';
  else type = 'box';

  // as speed increases, increase chance of bigger obstacles
  if (speedMultiplier >= 2 && Math.random() < 0.25) type = 'bus';
  if (speedMultiplier >= 2.5 && Math.random() < 0.35) type = 'truck';

  const widthFactor = type === 'truck' ? 1.1 : type === 'bus' ? 1.0 : type === 'car' ? 0.8 : 0.9;
  const width = laneWidth * widthFactor;
  const baseSpeed = 3 + Math.random() * 2;
  const height = type === 'truck' ? (60 + Math.random() * 30) : type === 'bus' ? (50 + Math.random() * 25) : (40 + Math.random() * 25);
  const img = obstacleImageMap[type] || boxImg;
  obstacles.push({ lane, y: -height - 20, type, speed: baseSpeed * speedMultiplier, w: width, h: height, img });
}

// Controls
const carKeys = {};
window.addEventListener('keydown', (e)=>{ carKeys[e.key] = true; });
window.addEventListener('keyup', (e)=>{ carKeys[e.key] = false; });

function updateAI(p) {
  const now = Date.now();
  const level = p.botLevel || 'easy';
  const reaction = level === 'easy' ? 450 : level === 'medium' ? 260 : 160;
  const lookAhead = level === 'hard' ? 520 : level === 'medium' ? 420 : 300;

  if (!p.aiLast || now - p.aiLast > reaction) {
    p.aiLast = now;

    const laneRatings = [];
    for (let l = 0; l < LANES; l++) {
      const laneObstacles = obstacles.filter((o) => o.lane === l && o.y > 0 && o.y < lookAhead);
      const closest = laneObstacles.reduce((best, o) => (o.y < best.y ? o : best), { y: Infinity });
      let score = 1000;

      if (closest.y !== Infinity) {
        score -= Math.max(0, 450 - closest.y) * (level === 'hard' ? 0.9 : level === 'medium' ? 0.8 : 0.7);
        score -= laneObstacles.length * (level === 'hard' ? 26 : level === 'medium' ? 20 : 14);
        if (closest.type === 'car') score -= 45;
      }

      if (l === p.lane) score += 40;
      if (Math.abs(l - p.lane) > 1) score -= 24;
      laneRatings.push({ lane: l, score });
    }

    laneRatings.sort((a, b) => b.score - a.score);
    const targetLane = laneRatings[0].lane;

    if (targetLane < p.lane) p.lane = Math.max(0, p.lane - 1);
    else if (targetLane > p.lane) p.lane = Math.min(LANES - 1, p.lane + 1);
  }
}

function updatePlayerFromInput(p, index){
  // bots handled separately
  if (p.isBot) { return updateAI(p); }
  const now = Date.now();
  if (!p.lastMove) p.lastMove = 0;
  // debounce rapid repeated inputs
  if (now - p.lastMove < 120) return;
  if (carKeys[p.keys.left]) { p.lane = Math.max(0, p.lane - 1); p.lastMove = now; }
  if (carKeys[p.keys.right]) { p.lane = Math.min(LANES-1, p.lane + 1); p.lastMove = now; }
}

function updatePhysics() {
  // players
  players.forEach((p)=>{
    // horizontal: lane center
    const targetX = p.lane*laneWidth + laneWidth/2;
    p.x += (targetX - p.x) * 0.4;
    if (p.invincible > 0) p.invincible -= 1;
  });

  // obstacles
  for (let i=obstacles.length-1;i>=0;i--) {
    const o = obstacles[i];
    o.y += o.speed;
    if (o.y > displayHeight + 100) obstacles.splice(i,1);
  }

  // spawn frequency scales with speed: faster -> more frequent spawns
  spawnTimer += 1;
  // base interval reduced as speedMultiplier grows; clamp to a reasonable minimum
  const spawnInterval = Math.max(12, Math.round(60 / Math.max(1, speedMultiplier)));
  if (spawnTimer > spawnInterval) {
    spawnTimer = 0;
    // probability of spawning increases slightly with speed (up to 95%)
    const spawnProb = Math.min(0.95, 0.6 + (speedMultiplier - 1) * 0.18);
    if (Math.random() < spawnProb) spawnObstacle();
  }
}

function checkCollisions() {
  players.forEach((p)=>{
    obstacles.forEach((o, idx)=>{
      if (o.lane !== p.lane) return;
      const carHeight = 36;
      const carTop = p.y - carHeight/2;
      const carBottom = p.y + carHeight/2;
      if (o.y + o.h > carTop && o.y < carBottom) {
        if (p.invincible > 0) return;
        // hit
        p.lives -= 1; p.invincible = 60; // 1s invincible
        obstacles.splice(obstacles.indexOf(o),1);
      }
    });
  });
}

function draw() {
  // background
  carCtx.fillStyle = '#07112b'; carCtx.fillRect(0,0,displayWidth,displayHeight);
  // lanes
  for (let i=0;i<LANES;i++){
    const x = i*laneWidth;
    carCtx.fillStyle = i%2? '#0f172a':'#102233';
    carCtx.fillRect(x,0,laneWidth,displayHeight);
  }
  // lane dividers
  carCtx.strokeStyle = '#ffffff22'; carCtx.lineWidth = 2;
  for (let i=1;i<LANES;i++){
    const x = i*laneWidth; carCtx.beginPath(); carCtx.moveTo(x,0); carCtx.lineTo(x,displayHeight); carCtx.stroke();
  }

  // obstacles
  obstacles.forEach((o)=>{
    const x = o.lane*laneWidth + (laneWidth - o.w)/2;
    if (o.img && o.img.complete) {
      // draw image scaled to obstacle bounds
      try {
        carCtx.drawImage(o.img, x, o.y, o.w, o.h);
      } catch (e) {
        // fallback to rect if drawImage fails
        carCtx.fillStyle = '#ffd166';
        carCtx.fillRect(x, o.y, o.w, o.h);
        carCtx.strokeStyle = '#000000';
        carCtx.strokeRect(x, o.y, o.w, o.h);
      }
    } else {
      // colored fallback box for when image not ready
      const color = o.type === 'bus' ? '#f59e0b' : o.type === 'truck' ? '#38bdf8' : o.type === 'car' ? '#ff4757' : '#ffd166';
      carCtx.fillStyle = color;
      roundRect(carCtx, x, o.y, o.w, o.h, 6, true, true);
      carCtx.strokeStyle = '#000000';
      carCtx.strokeRect(x, o.y, o.w, o.h);
    }
  });

  // players
  players.forEach((p, idx)=>{
    p.x = p.lane*laneWidth + laneWidth/2;
    const px = p.x; const py = p.y;
    const bodyW = laneWidth*0.6;
    const bodyH = 36;
    // draw sprite if available
    const sprite = idx === 0 ? playerCarImg1 : playerCarImg2;
    if (sprite && sprite.complete) {
      try { carCtx.drawImage(sprite, px - bodyW/2, py - bodyH/2, bodyW, bodyH); }
      catch (e) { roundRect(carCtx, px - bodyW/2, py - bodyH/2, bodyW, bodyH, 8, true, false); }
    } else {
      carCtx.fillStyle = idx===0? '#34d399' : '#60a5fa';
      roundRect(carCtx, px - bodyW/2, py - bodyH/2, bodyW, bodyH, 8, true, false);
    }
    // wheels (keep subtle overlay)
    carCtx.fillStyle = '#222';
    carCtx.beginPath(); carCtx.arc(px - bodyW*0.3, py + bodyH/2, 6,0,Math.PI*2); carCtx.fill();
    carCtx.beginPath(); carCtx.arc(px + bodyW*0.3, py + bodyH/2, 6,0,Math.PI*2); carCtx.fill();
    // name
    carCtx.fillStyle = '#fff'; carCtx.font = '14px sans-serif'; carCtx.textAlign = 'center';
    carCtx.fillText(p.name, px, py - bodyH/2 - 10);
    // lives
    for (let i=0;i<p.lives;i++){ carCtx.fillStyle = '#ff6b6b'; carCtx.fillRect(px - 20 + i*12, py + bodyH/2 + 10, 10, 6); }
  });

  // UI text
  carCtx.fillStyle = '#fff'; carCtx.font='16px sans-serif'; carCtx.textAlign='center';
  carCtx.fillText(`${players[0].name} - Lives: ${players[0].lives}`, displayWidth*0.25, 20);
  if (players[1]) carCtx.fillText(`${players[1].name} - Lives: ${players[1].lives}`, displayWidth*0.75, 20);
}

function gameLoop(timestamp){
  if (!carRunning) return;
  if (!lastTimestamp) lastTimestamp = timestamp;
  const dt = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;
  elapsedTime += dt;
  // increase difficulty over time
  speedMultiplier = 1 + Math.floor(elapsedTime / 10) * 0.25;

  updatePhysics();
  checkCollisions();
  draw();

  // end when any player reaches zero lives
  const anyDead = players.some(p => p.lives <= 0);
  if (anyDead) {
    carRunning = false;
    const winner = players.find(p => p.lives > 0);
    carGameStatus.textContent = winner ? `Race over - Winner: ${winner.name}` : 'Race over';
    carGameStatus.classList.remove('hidden');
    carSetup.classList.remove('hidden');
    if (carEndActions) carEndActions.classList.remove('hidden');
    stopCar();
    return;
  }

  carAnimationId = requestAnimationFrame(gameLoop);
}

function startCar() {
  if (carRunning) return;
  // ensure canvas is visible
  if (carCanvas) carCanvas.style.display = 'block';
  // setup players
  player1.name = carPlayerOneName.value.trim() || 'Player 1';
  player1.lives = 3; player1.lane = Math.floor(LANES/2); player1.x = player1.lane*laneWidth + laneWidth/2; player1.y = displayHeight - 80; player1.lastMove = 0; player1.invincible=0; player1.isBot=false;
  players = [player1];
  if (carMode === 'multiplayer') {
    player2.name = carPlayerTwoName.value.trim() || 'Player 2'; player2.lives = 3; player2.lane = Math.floor(LANES/2); player2.x = player2.lane*laneWidth + laneWidth/2; player2.y = displayHeight - 80; player2.lastMove = 0; player2.invincible=0; player2.isBot=false; player2.botLevel = selectedCarDifficulty; players.push(player2);
  } else {
    // add a simple bot for single player mode
    player2.name = carPlayerTwoName.value.trim() || 'BOT'; player2.lives = 3; player2.lane = Math.floor(LANES/2); player2.x = player2.lane*laneWidth + laneWidth/2; player2.y = displayHeight - 80; player2.lastMove = 0; player2.invincible=0; player2.isBot=true; player2.botLevel = selectedCarDifficulty; players.push(player2);
  }
  // update labels
  if (carLeftLabel) carLeftLabel.textContent = players[0].name;
  if (carRightLabel) carRightLabel.textContent = players[1] ? players[1].name : '';

  carSetup.classList.add('hidden'); carGameStatus.textContent = 'Go!'; obstacles.length=0;
  if (carEndActions) carEndActions.classList.add('hidden');
  // center view on the canvas smoothly
  if (carCanvas.parentElement) carCanvas.parentElement.scrollIntoView({behavior:'smooth', block:'center'});
  // reset timers
  lastTimestamp = null; elapsedTime = 0; speedMultiplier = 1;
  carRunning = true; draw();
  carAnimationId = requestAnimationFrame(gameLoop);
}

carStartBtn.addEventListener('click', startCar);
carModeButtons.forEach((btn)=>{
  btn.addEventListener('click', ()=>{
    carMode = btn.dataset.carMode;
    carModeButtons.forEach(b=>b.classList.toggle('active', b===btn));
    if (carMode === 'multiplayer') {
      carPlayerTwoName.classList.remove('hidden');
      if (carDifficultyGroup) carDifficultyGroup.classList.add('hidden');
    } else {
      carPlayerTwoName.classList.add('hidden');
      if (carDifficultyGroup) carDifficultyGroup.classList.remove('hidden');
    }
  });
});

// input update loop to avoid rapid lane changes
setInterval(()=>{ players.forEach((p,idx)=>{ updatePlayerFromInput(p,idx); }); }, 150);

// expose stop for menu
function stopCar(){ if(carAnimationId) cancelAnimationFrame(carAnimationId); carAnimationId=null; carRunning=false; lastTimestamp = null; elapsedTime = 0; speedMultiplier = 1; }

// restart handler
if (carRestartBtn) {
  carRestartBtn.addEventListener('click', ()=>{
    if (carGameStatus) carGameStatus.classList.add('hidden');
    if (carEndActions) carEndActions.classList.add('hidden');
    startCar();
  });
}
