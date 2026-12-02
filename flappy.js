const flappyCanvas = document.getElementById('flappyCanvas');
const flappyScoreEl = document.getElementById('flappy-hud-score');
const flappyLivesEl = document.getElementById('flappy-hud-lives');
const flappyHighscoreEl = document.getElementById('flappy-hud-highscore');
const flappyGameOverEl = document.getElementById('flappyGameOver');
const flappyFinalScoreEl = document.getElementById('flappy-final-score');
const flappyHighScoreMsgEl = document.getElementById('flappy-high-score-msg');
const flappyStartBtn = document.getElementById('flappyStartBtn');
const flappyRestartBtn = document.getElementById('flappyRestartBtn');
const flappySetup = document.getElementById('flappySetup');
const flappyPlayerNameInput = document.getElementById('flappyPlayerName');
const flappyPlayerNameGroup = document.getElementById('flappyPlayerNameGroup');
const flappyCurrentPlayer = document.getElementById('flappyCurrentPlayer');
const flappyHighscoreNameEl = document.getElementById('flappy-hud-highscore-name');
const flappyRecords = document.getElementById('flappyRecords');

function sanitizePlayerName(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

class FlappyGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.isRunning = false;
    this.isGameOver = false;
    this.lastTimestamp = 0;
    this.scoreTimer = 0;
    const savedRecord = GameScores.getBest('flappy');
    this.highScore = savedRecord?.score || 0;
    this.highScoreName = savedRecord?.name || '';
    this.playerName = '';
    this.obstacleInterval = 1600;
    this.obstacleTimer = 0;
    this.animationFrameId = null;
    this.hitCooldown = 0;
    this.gravity = 1400;
    this.flapStrength = -420;
    this.obstacleSpeed = 260;
    this.gapHeight = 150;
    this.minGapY = 80;
    this.maxGapY = 300;
    this.bird = {
      x: 0,
      y: 0,
      radius: 18,
      hitRadius: 18,
      vy: 0,
      color: '#FACC15'
    };
    this.obstacles = [];

    this.handleInput = this.handleInput.bind(this);
    this.resize = this.resize.bind(this);
    this.gameLoop = this.gameLoop.bind(this);
    this.startGame = this.startGame.bind(this);
    this.resetGame = this.resetGame.bind(this);

    this.attachEvents();
    this.resize();
    this.resetGame();
    this.updateHud();
  }

  attachEvents() {
    window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('click', this.handleInput);
    flappyPlayerNameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.handleInput();
      }
    });
    flappyPlayerNameInput.addEventListener('input', () => {
      flappyPlayerNameInput.setCustomValidity('');
    });
    document.addEventListener('keydown', (event) => {
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        event.preventDefault();
        this.handleInput();
      }
    });
    flappyStartBtn.addEventListener('click', () => this.handleInput());
    flappyRestartBtn.addEventListener('click', () => this.resetGame(true));
  }

  resize() {
    const container = this.canvas.parentElement;
    const maxWidth = Math.min(window.innerWidth, 900);
    const maxHeight = Math.min(window.innerHeight - 200, 520);
    this.canvas.width = maxWidth;
    this.canvas.height = maxHeight;
    this.bird.x = this.canvas.width * 0.24;
    if (!this.isRunning) {
      this.bird.y = this.canvas.height / 2;
      this.draw();
    }
  }

  resetGame(startImmediately = false) {
    this.isRunning = false;
    this.isGameOver = false;
    this.lastTimestamp = 0;
    this.score = 0;
    this.scoreTimer = 0;
    this.lives = 3;
    this.obstacleTimer = 0;
    this.obstacles = [];
    this.hitCooldown = 0;
    this.bird.y = this.canvas.height / 2;
    this.bird.vy = 0;
    this.updateHud();
    this.showStartState();
    this.draw();

    if (startImmediately) {
      this.startGame();
    }
  }

  showStartState() {
    flappyGameOverEl.classList.add('hidden');
    flappyRestartBtn.classList.add('hidden');
    flappyStartBtn.classList.remove('hidden');
    flappyHighScoreMsgEl.textContent = '';
  }

  startGame() {
    if (this.isRunning || this.isGameOver) return;
    if (!this.playerName) {
      this.playerName = sanitizePlayerName(flappyPlayerNameInput.value);
      flappyPlayerNameInput.value = this.playerName;
      if (!this.playerName) {
        flappyPlayerNameInput.setCustomValidity('Enter your name to start.');
        flappyPlayerNameInput.reportValidity();
        flappyPlayerNameInput.focus();
        return;
      }
      flappyPlayerNameGroup.classList.add('hidden');
      flappyCurrentPlayer.textContent = `Playing as ${this.playerName}`;
      flappyCurrentPlayer.classList.remove('hidden');
    }
    flappySetup.classList.add('hidden');
    this.isRunning = true;
    this.hitCooldown = 0;
    flappyStartBtn.classList.add('hidden');
    flappyRestartBtn.classList.add('hidden');
    flappyGameOverEl.classList.add('hidden');
    this.lastTimestamp = performance.now();
    this.animationFrameId = requestAnimationFrame(this.gameLoop);
    this.canvas.focus();
  }

  stopGame() {
    this.isRunning = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  handleInput() {
    if (this.isGameOver) {
      this.resetGame(true);
      return;
    }

    if (!this.isRunning) {
      this.startGame();
      return;
    }

    this.flap();
  }

  flap() {
    this.bird.vy = this.flapStrength;
  }

  gameLoop(timestamp) {
    const delta = Math.min((timestamp - this.lastTimestamp) / 1000, 0.033);
    this.lastTimestamp = timestamp;

    if (this.isRunning) {
      this.update(delta);
      this.draw();
      this.animationFrameId = requestAnimationFrame(this.gameLoop);
    }
  }

  update(dt) {
    if (this.hitCooldown > 0) {
      this.hitCooldown -= dt;
    }

    this.bird.vy += this.gravity * dt;
    this.bird.y += this.bird.vy * dt;

    if (this.bird.y - this.bird.radius <= 0) {
      this.bird.y = this.bird.radius;
      this.bird.vy = 0;
      this.endGame();
      return;
    }

    if (this.bird.y + this.bird.radius >= this.canvas.height) {
      this.bird.y = this.canvas.height - this.bird.radius;
      this.bird.vy = 0;
      this.endGame();
      return;
    }

    this.obstacleTimer += dt;
    if (this.obstacleTimer >= this.obstacleInterval / 1000) {
      this.obstacleTimer -= this.obstacleInterval / 1000;
      this.spawnObstacle();
    }

    this.obstacles.forEach((obstacle) => {
      obstacle.x -= this.obstacleSpeed * dt;
    });
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.x + obstacle.width > -50);

    for (const obstacle of this.obstacles) {
      if (this.isCollidingWithObstacle(obstacle)) {
        this.loseLife();
        break;
      }
    }

    this.scoreTimer += dt;
    if (this.scoreTimer >= 1) {
      const increments = Math.floor(this.scoreTimer);
      this.score += increments;
      this.scoreTimer -= increments;
      this.updateHud();
    }
  }

  loseLife() {
    if (this.hitCooldown > 0 || this.isGameOver) return;
    this.lives -= 1;
    this.hitCooldown = 0.6;
    this.updateHud();

    if (this.lives <= 0) {
      this.endGame();
    }
  }

  isCollidingWithObstacle(obstacle) {
    const radius = this.bird.hitRadius;
    const circleX = this.bird.x;
    const circleY = this.bird.y;

    const rects = [
      { x: obstacle.x, y: 0, width: obstacle.width, height: obstacle.gapY },
      { x: obstacle.x, y: obstacle.gapY + obstacle.gapHeight, width: obstacle.width, height: this.canvas.height - (obstacle.gapY + obstacle.gapHeight) }
    ];

    return rects.some((rect) => {
      const closestX = Math.max(rect.x, Math.min(circleX, rect.x + rect.width));
      const closestY = Math.max(rect.y, Math.min(circleY, rect.y + rect.height));
      const dx = circleX - closestX;
      const dy = circleY - closestY;
      return dx * dx + dy * dy <= radius * radius;
    });
  }

  spawnObstacle() {
    const gapY = Math.max(this.minGapY, Math.min(this.canvas.height - this.gapHeight - this.minGapY, Math.random() * (this.canvas.height - this.gapHeight - this.minGapY * 2) + this.minGapY));
    this.obstacles.push({
      x: this.canvas.width + 20,
      width: 76,
      gapY,
      gapHeight: this.gapHeight
    });
  }

  draw() {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0d1b2a';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#11263f';
    ctx.fillRect(0, 0, width, 60);
    ctx.fillRect(0, height - 60, width, 60);

    ctx.strokeStyle = '#ff0044';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, width, height);

    this.drawObstacles(ctx);
    this.drawBird(ctx);

    if (!this.isRunning && !this.isGameOver) {
      ctx.font = '18px "Press Start 2P", monospace';
      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.fillText('Click or press Space to flap', width / 2, height / 2 + 20);
      ctx.fillText('Avoid pipes and stay inside the screen', width / 2, height / 2 + 44);
    }
  }

  drawObstacles(ctx) {
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 4;

    this.obstacles.forEach((obstacle) => {
      ctx.fillRect(obstacle.x, 0, obstacle.width, obstacle.gapY);
      ctx.strokeRect(obstacle.x, 0, obstacle.width, obstacle.gapY);
      ctx.fillRect(obstacle.x, obstacle.gapY + obstacle.gapHeight, obstacle.width, this.canvas.height - obstacle.gapY - obstacle.gapHeight);
      ctx.strokeRect(obstacle.x, obstacle.gapY + obstacle.gapHeight, obstacle.width, this.canvas.height - obstacle.gapY - obstacle.gapHeight);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(obstacle.x + 12, obstacle.gapY - 10, obstacle.width - 24, 10);
      ctx.fillRect(obstacle.x + 12, obstacle.gapY + obstacle.gapHeight, obstacle.width - 24, 10);
      ctx.fillStyle = '#22c55e';
    });
  }

  drawBird(ctx) {
    const { x, y, radius, color } = this.bird;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(radius * 0.25, -radius * 0.15, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(radius * 0.8, 0);
    ctx.lineTo(radius * 1.5, -radius * 0.4);
    ctx.lineTo(radius * 1.5, radius * 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    if (this.hitCooldown > 0 && Math.floor(this.hitCooldown * 10) % 2 === 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  updateHud() {
    flappyScoreEl.textContent = this.score.toLocaleString();
    flappyLivesEl.textContent = this.lives.toString();
    flappyHighscoreEl.textContent = this.highScore.toLocaleString();
    flappyHighscoreNameEl.textContent = this.highScoreName ? `by ${this.highScoreName}` : 'No record yet';
  }

  endGame() {
    this.isGameOver = true;
    this.stopGame();
    this.saveHighScore();
    GameScores.render(flappyRecords, 'flappy');
    flappyFinalScoreEl.textContent = this.score.toLocaleString();
    flappyGameOverEl.classList.remove('hidden');
    flappyRestartBtn.classList.remove('hidden');
    flappyStartBtn.classList.add('hidden');
  }

  saveHighScore() {
    const previousHighScore = this.highScore;
    const best = GameScores.recordRun('flappy', this.playerName || 'Player', this.score);
    this.highScore = best?.score || 0;
    this.highScoreName = best?.name || '';
    if (this.score > previousHighScore) {
      flappyHighScoreMsgEl.textContent = '🏆 New personal best! 🏆';
      flappyHighScoreMsgEl.style.color = '#FFD700';
    } else {
      flappyHighScoreMsgEl.textContent = 'Run complete';
      flappyHighScoreMsgEl.style.color = '#7dd3fc';
    }
    this.updateHud();
  }
}

GameScores.render(flappyRecords, 'flappy');
window.flappyGame = new FlappyGame(flappyCanvas);

function stopFlappy() {
  if (window.flappyGame) {
    window.flappyGame.stopGame();
  }
}
