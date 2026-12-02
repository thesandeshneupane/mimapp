(() => {
  const canvas = document.getElementById('brickBreakerCanvas');
  const ctx = canvas.getContext('2d');
  const levelValue = document.getElementById('brickLevel');
  const scoreValue = document.getElementById('brickScore');
  const livesValue = document.getElementById('brickLives');
  const status = document.getElementById('brickStatus');
  const overlay = document.getElementById('brickOverlay');
  const overlayTitle = document.getElementById('brickOverlayTitle');
  const overlayMessage = document.getElementById('brickOverlayMessage');
  const startButton = document.getElementById('brickStartBtn');
  const setupPanel = document.getElementById('brickSetupPanel');
  const playerNameInput = document.getElementById('brickPlayerName');
  const records = document.getElementById('brickRecords');

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const BRICK_GAP = 8;
  const BRICK_TOP = 78;
  const BRICK_HEIGHT = 23;
  const LEVEL_CLEAR_BONUS_PER_LIFE = 500;
  const COLORS = ['#38bdf8', '#34d399', '#a3e635', '#facc15', '#fb923c', '#f87171', '#f472b6', '#c084fc', '#818cf8', '#e879f9'];
  const paddle = { width: 132, height: 14, x: WIDTH / 2 - 66, y: HEIGHT - 42, speed: 560 };
  const ball = { x: WIDTH / 2, y: paddle.y - 10, radius: 8, vx: 0, vy: 0 };
  const keys = { left: false, right: false };
  let bricks = [];
  let level = 1;
  let score = 0;
  let lives = 3;
  let started = false;
  let launched = false;
  let paused = false;
  let transitionTimer = 0;
  let previousTime = 0;
  let animationId = 0;
  let elapsed = 0;
  let pointerActive = false;

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function updateHud() {
    levelValue.textContent = String(level);
    scoreValue.textContent = score.toLocaleString();
    livesValue.textContent = String(lives);
  }

  function brickRows() {
    return Math.min(12, 2 + level - 1);
  }

  function brickColumns() {
    return Math.min(12, 5 + Math.floor((level - 1) / 3));
  }

  function brickHits(row, column) {
    const patternBonus = (row + column) % 4 === 0 ? 1 : 0;
    return Math.min(10, level + Math.floor(row / 3) + patternBonus);
  }

  function buildBricks() {
    const columns = brickColumns();
    const rows = brickRows();
    const width = (WIDTH - 72 - (columns - 1) * BRICK_GAP) / columns;
    bricks = [];

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const hits = brickHits(row, column);
        bricks.push({
          x: 36 + column * (width + BRICK_GAP),
          baseX: 36 + column * (width + BRICK_GAP),
          y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP),
          width,
          height: BRICK_HEIGHT,
          hits,
          maxHits: hits,
          color: COLORS[Math.min(hits - 1, COLORS.length - 1)],
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    // Starting beyond level 50, the brick rows drift from side to side.
    const movement = level > 50 ? Math.min(52, 16 + (level - 51) * 0.7) : 0;
    bricks.forEach((brick) => {
      brick.moveAmplitude = movement;
      brick.moveSpeed = 0.75 + Math.min(1.15, (level - 51) * 0.012);
    });
  }

  function resetBall() {
    launched = false;
    ball.x = paddle.x + paddle.width / 2;
    ball.y = paddle.y - ball.radius - 2;
    ball.vx = 0;
    ball.vy = 0;
  }

  function beginLevel() {
    lives = 3;
    paddle.width = Math.max(54, 132 - (level - 1) * 2.3);
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, (WIDTH - paddle.width) / 2));
    buildBricks();
    resetBall();
    transitionTimer = 0;
    paused = false;
    overlay.classList.add('hidden');
    status.textContent = level > 50
      ? `Level ${level} — moving bricks! Clear the board to continue.`
      : `Level ${level} — tougher bricks and a shorter paddle.`;
    updateHud();
  }

  function startGame() {
    const playerName = sanitizePlayerName(playerNameInput.value);
    playerNameInput.value = playerName;
    if (!playerName) {
      status.textContent = 'Enter your name before starting the game.';
      playerNameInput.focus();
      return;
    }

    void window.enterLandscapeFullscreen(document.querySelector('[data-landscape-screen]'));
    setupPanel.classList.add('hidden');
    level = 1;
    score = 0;
    lives = 3;
    started = true;
    elapsed = 0;
    beginLevel();
    launchBall();
    previousTime = performance.now();
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(loop);
    canvas.focus();
  }

  playerNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startGame();
    }
  });

  function launchBall() {
    if (!started || paused || launched || transitionTimer > 0) return;
    launched = true;
    const speed = Math.min(560, 360 + level * 7);
    const angle = (Math.random() * 0.8 - 0.4) * Math.PI;
    ball.vx = speed * Math.sin(angle);
    ball.vy = -Math.abs(speed * Math.cos(angle));
    status.textContent = level > 50 ? 'Keep moving — the bricks are on the move!' : 'Ball in play';
  }

  function showOverlay(title, message, buttonLabel) {
    overlayTitle.textContent = title;
    overlayMessage.textContent = message;
    startButton.textContent = buttonLabel;
    overlay.classList.remove('hidden');
  }

  function loseLife() {
    lives -= 1;
    updateHud();
    if (lives <= 0) {
      started = false;
      status.textContent = `Game over — you reached level ${level}.`;
      GameScores.recordRun('brickbreaker', sanitizePlayerName(playerNameInput.value), score);
      GameScores.render(records, 'brickbreaker');
      showOverlay('Game Over', `Final score: ${score.toLocaleString()} · Level reached: ${level}`, 'Play Again');
      return;
    }
    resetBall();
    status.textContent = `${lives} ${lives === 1 ? 'life' : 'lives'} left — click or press Space to relaunch.`;
  }

  function advanceLevel() {
    if (transitionTimer > 0) return;
    const bonus = lives * LEVEL_CLEAR_BONUS_PER_LIFE;
    score += bonus;
    transitionTimer = 1.2;
    launched = false;
    ball.vx = 0;
    ball.vy = 0;
    level += 1;
    updateHud();
    status.textContent = level > 50
      ? `Level cleared! +${bonus.toLocaleString()} bonus. Level ${level}: moving bricks!`
      : `Level cleared! +${bonus.toLocaleString()} bonus. Preparing level ${level}…`;
    updateHud();
  }

  function updateBricks(dt) {
    if (level <= 50) return;
    elapsed += dt;
    const maxOffset = Math.max(...bricks.map((brick) => brick.moveAmplitude), 0);
    bricks.forEach((brick) => {
      const offset = Math.sin(elapsed * brick.moveSpeed + brick.phase) * maxOffset;
      brick.x = Math.max(4, Math.min(WIDTH - brick.width - 4, brick.baseX + offset));
    });
  }

  function hitBrick(brick) {
    brick.hits -= 1;
    if (brick.hits <= 0) {
      bricks = bricks.filter((candidate) => candidate !== brick);
      score += 10 * level;
    } else {
      score += 2 * level;
      brick.color = COLORS[Math.min(brick.hits - 1, COLORS.length - 1)];
    }
    updateHud();
    if (bricks.length === 0) advanceLevel();
  }

  function update(dt) {
    if (!started || paused) return;
    updateBricks(dt);

    if (transitionTimer > 0) {
      transitionTimer -= dt;
      if (transitionTimer <= 0) beginLevel();
      return;
    }

    if (keys.left) paddle.x -= paddle.speed * dt;
    if (keys.right) paddle.x += paddle.speed * dt;
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, paddle.x));

    if (!launched) {
      ball.x = paddle.x + paddle.width / 2;
      ball.y = paddle.y - ball.radius - 2;
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.x - ball.radius < 0) {
      ball.x = ball.radius;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + ball.radius > WIDTH) {
      ball.x = WIDTH - ball.radius;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y - ball.radius < 0) {
      ball.y = ball.radius;
      ball.vy = Math.abs(ball.vy);
    }
    if (ball.y - ball.radius > HEIGHT) {
      loseLife();
      return;
    }

    const hitsPaddle = ball.vy > 0 && ball.y + ball.radius >= paddle.y && ball.y - ball.radius <= paddle.y + paddle.height && ball.x >= paddle.x && ball.x <= paddle.x + paddle.width;
    if (hitsPaddle) {
      ball.y = paddle.y - ball.radius;
      const offset = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
      const speed = Math.min(640, Math.hypot(ball.vx, ball.vy) * 1.015);
      const angle = offset * 1.08;
      ball.vx = speed * Math.sin(angle);
      ball.vy = -Math.abs(speed * Math.cos(angle));
    }

    for (const brick of bricks) {
      const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
      const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      if (dx * dx + dy * dy <= ball.radius * ball.radius) {
        if (Math.abs(dx) > Math.abs(dy)) ball.vx *= -1;
        else ball.vy *= -1;
        hitBrick(brick);
        break;
      }
    }
  }

  function roundedRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function draw() {
    const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    background.addColorStop(0, '#071226');
    background.addColorStop(1, '#111d3a');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    bricks.forEach((brick) => {
      ctx.fillStyle = brick.color;
      ctx.shadowColor = brick.color;
      ctx.shadowBlur = 12;
      roundedRect(brick.x, brick.y, brick.width, brick.height, 5);
      ctx.shadowBlur = 0;
    });

    ctx.fillStyle = '#7dd3fc';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 18;
    roundedRect(paddle.x, paddle.y, paddle.width, paddle.height, 8);
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    if (level > 50) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.95)';
      ctx.font = '600 14px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('MOVING BRICKS', 18, HEIGHT - 16);
    }
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - previousTime) / 1000, 0.032);
    previousTime = timestamp;
    update(dt);
    draw();
    if (started) animationId = requestAnimationFrame(loop);
  }

  function setPaddleFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const pointX = (event.clientX - rect.left) * scaleX;
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, pointX - paddle.width / 2));
    pointerActive = true;
  }

  startButton.addEventListener('click', startGame);
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' || pointerActive) setPaddleFromPointer(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    setPaddleFromPointer(event);
    if (event.pointerType !== 'mouse') pointerActive = true;
    launchBall();
  });
  canvas.addEventListener('pointerup', () => { pointerActive = false; });
  canvas.addEventListener('pointercancel', () => { pointerActive = false; });

  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = true;
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      launchBall();
    }
    if (event.code === 'KeyP' && started) {
      paused = !paused;
      status.textContent = paused ? 'Paused — press P to continue.' : 'Game resumed';
    }
  });
  document.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = false;
  });
  window.addEventListener('blur', () => {
    keys.left = false;
    keys.right = false;
  });

  buildBricks();
  resetBall();
  updateHud();
  GameScores.render(records, 'brickbreaker');
  draw();
})();
