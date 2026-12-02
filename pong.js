// Pong logic (moved from script.js)
const pongCanvas = document.getElementById('pongCanvas');
const pongScore = document.getElementById('pongScore');
const pongStatus = document.getElementById('pongStatus');
const pongLeftLabel = document.getElementById('pongLeftLabel');
const pongRightLabel = document.getElementById('pongRightLabel');
const pongSetup = document.getElementById('pongSetup');
const pongStartBtn = document.getElementById('pongStartBtn');
const pongModeButtons = document.querySelectorAll('[data-pong-mode]');
const pongDifficultyButtons = document.querySelectorAll('[data-pong-difficulty]');
const pongPlayerInputs = document.getElementById('pongPlayerInputs');
const pongDifficultyGroup = document.getElementById('pongDifficultyGroup');
const pongPlayerOneName = document.getElementById('pongPlayerOneName');
const pongPlayerTwoName = document.getElementById('pongPlayerTwoName');
const pongEndActions = document.getElementById('pongEndActions');
const pongRestartBtn = document.getElementById('pongRestartBtn');
const pongPlayerTwoGroup = document.getElementById('pongPlayerTwoGroup');
const pongLeftControls = document.getElementById('pong-left-controls');
const pongRightControls = document.getElementById('pong-right-controls');
const pongArena = document.querySelector('.pong-arena');
const pongBtnLeftUp = document.getElementById('pong-btn-left-up');
const pongBtnLeftDown = document.getElementById('pong-btn-left-down');
const pongBtnRightUp = document.getElementById('pong-btn-right-up');
const pongBtnRightDown = document.getElementById('pong-btn-right-down');
const pongContext = pongCanvas.getContext('2d');

let pongAnimationId = null;
let pongRunning = false;
let pongMode = 'single';
let pongDifficulty = 'easy';
let leftPaddleY = 200;
let rightPaddleY = 200;
let ballX = pongCanvas.width/2;
let ballY = pongCanvas.height/2;
let ballSpeedX = 3;
let ballSpeedY = 2;
let leftScore = 0;
let rightScore = 0;
let speedBoostTimer = 0;
const PONG_WINNING_SCORE = 3;
let pongPlayerOne = 'Player 1';
let pongPlayerTwo = 'Player 2';

function sanitizePlayerName(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

function updatePongLabels() {
  if (pongMode === 'multiplayer') {
    pongLeftLabel.textContent = pongPlayerOne;
    pongRightLabel.textContent = pongPlayerTwo;
  } else {
    pongLeftLabel.textContent = pongPlayerOne || 'You';
    pongRightLabel.textContent = 'CPU';
  }
}

function drawPongField() {
  pongContext.clearRect(0,0,pongCanvas.width,pongCanvas.height);
  pongContext.fillStyle = '#020617';
  pongContext.fillRect(0,0,pongCanvas.width,pongCanvas.height);
  pongContext.strokeStyle = '#38bdf8';
  pongContext.lineWidth = 2;
  pongContext.setLineDash([10,10]);
  pongContext.beginPath();
  pongContext.moveTo(pongCanvas.width/2,0);
  pongContext.lineTo(pongCanvas.width/2,pongCanvas.height);
  pongContext.stroke();
  pongContext.setLineDash([]);
  pongContext.fillStyle = '#e2e8f0';
  pongContext.fillRect(15,leftPaddleY,12,90);
  pongContext.fillRect(pongCanvas.width-27,rightPaddleY,12,90);
  pongContext.beginPath();
  pongContext.arc(ballX,ballY,8,0,Math.PI*2);
  pongContext.fillStyle = '#f8fafc';
  pongContext.fill();
}

function resetBall(){ ballX = pongCanvas.width/2; ballY = pongCanvas.height/2; ballSpeedX = Math.random()>0.5?3:-3; ballSpeedY = Math.random()>0.5?2:-2; speedBoostTimer = 0; }
function updatePongScore(){ pongScore.textContent = `${leftScore} : ${rightScore}`; }
function setPongStatus(message){ if(pongStatus) pongStatus.textContent = message; }

function predictPongIntercept(targetX) {
  if (ballSpeedX <= 0) return ballY;

  const framesUntilIntercept = (targetX - ballX) / ballSpeedX;
  const minY = 8;
  const maxY = pongCanvas.height - 8;
  const range = maxY - minY;
  const projectedY = ballY + ballSpeedY * framesUntilIntercept - minY;
  const reflectedY = ((projectedY % (range * 2)) + range * 2) % (range * 2);
  return minY + (reflectedY <= range ? reflectedY : range * 2 - reflectedY);
}

function stopPong(){ if(pongAnimationId){ cancelAnimationFrame(pongAnimationId); pongAnimationId = null; } pongRunning = false; }

function endPongIfNeeded(){ if(leftScore>=PONG_WINNING_SCORE || rightScore>=PONG_WINNING_SCORE){ const winner = leftScore>rightScore ? pongLeftLabel.textContent : pongRightLabel.textContent; setPongStatus(`${winner} wins the match!`); window.showGameWinner(pongCanvas, `${winner} won!`); pongEndActions.classList.remove('hidden'); pongStatus.classList.remove('hidden'); stopPong(); return true; } return false; }

function startPong(){ if(pongRunning) return; window.clearGameWinner(); pongPlayerOne = sanitizePlayerName(pongPlayerOneName.value); pongPlayerTwo = sanitizePlayerName(pongPlayerTwoName.value); pongPlayerOneName.value = pongPlayerOne; pongPlayerTwoName.value = pongPlayerTwo; if(!pongPlayerOne){ pongPlayerOneName.setCustomValidity('Enter Player 1 name to start.'); pongPlayerOneName.reportValidity(); pongPlayerOneName.focus(); return; } if(pongMode==='multiplayer'&&!pongPlayerTwo){ pongPlayerTwoName.setCustomValidity('Enter Player 2 name to start.'); pongPlayerTwoName.reportValidity(); pongPlayerTwoName.focus(); return; } pongPlayerOneName.setCustomValidity(''); pongPlayerTwoName.setCustomValidity(''); pongPlayerTwo = pongMode==='single'?'CPU':pongPlayerTwo; pongSetup.classList.add('hidden'); if(pongEndActions) pongEndActions.classList.add('hidden'); if(pongStatus) pongStatus.classList.remove('hidden'); updatePongLabels(); leftPaddleY=200; rightPaddleY=200; leftScore=0; rightScore=0; resetBall(); updatePongScore(); setPongStatus('First to 3 points will win'); pongRunning=true; pongCanvas.focus();

  const pongLoop = () => {
    if(!pongRunning) return;

    const paddleHeight = 90;
    const paddleSpeed = 7;

    if (keys.w) leftPaddleY = Math.max(0,leftPaddleY-paddleSpeed);
    if (keys.s) leftPaddleY = Math.min(pongCanvas.height-paddleHeight,leftPaddleY+paddleSpeed);

    if (pongMode === 'multiplayer'){
      if (keys.arrowUp) rightPaddleY = Math.max(0,rightPaddleY-paddleSpeed);
      if (keys.arrowDown) rightPaddleY = Math.min(pongCanvas.height-paddleHeight,rightPaddleY+paddleSpeed);
    } else {
      const rightPaddleX = pongCanvas.width - 27;
      const predictedY = pongDifficulty === 'easy'
        ? ballY
        : predictPongIntercept(rightPaddleX - 8);
      const targetOffset = pongDifficulty === 'medium' ? 18 : 0;
      const rightTarget = predictedY - paddleHeight / 2 + targetOffset;
      const response = pongDifficulty === 'easy' ? 0.08 : pongDifficulty === 'medium' ? 0.2 : 0.55;
      const maxStep = pongDifficulty === 'easy' ? 5 : pongDifficulty === 'medium' ? 7 : 10;
      const movement = Math.max(-maxStep, Math.min(maxStep, (rightTarget - rightPaddleY) * response));
      rightPaddleY += movement;
      rightPaddleY = Math.max(0, Math.min(pongCanvas.height-paddleHeight, rightPaddleY));
    }

    ballX += ballSpeedX; ballY += ballSpeedY; speedBoostTimer += 1;
    if (speedBoostTimer >= 300){ speedBoostTimer=0; ballSpeedX = Math.sign(ballSpeedX)*Math.min(9, Math.abs(ballSpeedX)*1.08); ballSpeedY = Math.sign(ballSpeedY)*Math.min(7, Math.abs(ballSpeedY)*1.08); }
    if (ballY <= 8 || ballY >= pongCanvas.height-8) ballSpeedY *= -1;

    const leftPaddleX = 15; const rightPaddleX = pongCanvas.width-27;
    if (ballX <= leftPaddleX+12 && ballY >= leftPaddleY && ballY <= leftPaddleY + paddleHeight){ ballX = leftPaddleX+12; ballSpeedX = Math.abs(ballSpeedX); ballSpeedY += (ballY - (leftPaddleY + paddleHeight/2))*0.1; }
    if (ballX >= rightPaddleX-8 && ballY >= rightPaddleY && ballY <= rightPaddleY + paddleHeight){ ballX = rightPaddleX-8; ballSpeedX = -Math.abs(ballSpeedX); ballSpeedY += (ballY - (rightPaddleY + paddleHeight/2))*0.1; }

    if (ballX < 0){ rightScore += 1; updatePongScore(); setPongStatus(`${pongRightLabel.textContent} scored!`); resetBall(); if(endPongIfNeeded()) return; }
    else if (ballX > pongCanvas.width){ leftScore += 1; updatePongScore(); setPongStatus(`${pongLeftLabel.textContent} scored!`); resetBall(); if(endPongIfNeeded()) return; }

    drawPongField(); pongAnimationId = requestAnimationFrame(pongLoop);
  };

  drawPongField(); pongAnimationId = requestAnimationFrame(pongLoop);
}

// key handling shared
const keys = { w:false, s:false, arrowUp:false, arrowDown:false };
window.addEventListener('keydown',(e)=>{ if(e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return; if(e.key==='w'||e.key==='W') keys.w=true; if(e.key==='s'||e.key==='S') keys.s=true; if(e.key==='ArrowUp') keys.arrowUp=true; if(e.key==='ArrowDown') keys.arrowDown=true; });
window.addEventListener('keyup',(e)=>{ if(e.key==='w'||e.key==='W') keys.w=false; if(e.key==='s'||e.key==='S') keys.s=false; if(e.key==='ArrowUp') keys.arrowUp=false; if(e.key==='ArrowDown') keys.arrowDown=false; });

// UI listeners
pongStartBtn.addEventListener('click', ()=> startPong());
if(pongRestartBtn) pongRestartBtn.addEventListener('click', ()=> startPong());
[pongPlayerOneName, pongPlayerTwoName].forEach((input) => {
  input.addEventListener('input', () => input.setCustomValidity(''));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startPong();
    }
  });
});

function updatePongControlVisibility() {
  if (pongLeftControls) {
    pongLeftControls.classList.remove('hidden');
  }
  if (pongRightControls) {
    if (pongMode === 'multiplayer') {
      pongRightControls.classList.remove('hidden');
    } else {
      pongRightControls.classList.add('hidden');
    }
  }
}

const pongButtonControls = [
  { button: pongBtnLeftUp, key: 'w' },
  { button: pongBtnLeftDown, key: 's' },
  { button: pongBtnRightUp, key: 'arrowUp' },
  { button: pongBtnRightDown, key: 'arrowDown' }
];

function bindPongButtonControl(control) {
  if (!control.button) return;

  const press = (event) => {
    event.preventDefault();
    if (!pongRunning) return;
    keys[control.key] = true;
    control.button.setPointerCapture(event.pointerId);
  };

  const release = () => {
    keys[control.key] = false;
  };

  control.button.addEventListener('pointerdown', press);
  control.button.addEventListener('pointerup', release);
  control.button.addEventListener('pointercancel', release);
  control.button.addEventListener('lostpointercapture', release);
}

pongButtonControls.forEach(bindPongButtonControl);

pongModeButtons.forEach((button)=>{ button.addEventListener('click', ()=>{ pongMode = button.dataset.pongMode; pongModeButtons.forEach(btn=>btn.classList.toggle('active', btn===button)); if(pongMode==='multiplayer'){ pongDifficultyGroup.classList.add('hidden'); if(pongPlayerTwoGroup) pongPlayerTwoGroup.classList.remove('hidden'); } else { pongDifficultyGroup.classList.remove('hidden'); if(pongPlayerTwoGroup) pongPlayerTwoGroup.classList.add('hidden'); } updatePongLabels(); updatePongControlVisibility(); }); });
pongModeButtons.forEach((button) => button.addEventListener('click', () => pongPlayerTwoName.setCustomValidity('')));

updatePongControlVisibility();

pongDifficultyButtons.forEach((button)=>{ button.addEventListener('click', ()=>{ pongDifficulty = button.dataset.pongDifficulty; pongDifficultyButtons.forEach(btn=>btn.classList.toggle('active', btn===button)); }); });
