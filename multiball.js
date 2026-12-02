(() => {
  const canvas = document.getElementById('multiballCanvas');
  const ctx = canvas.getContext('2d');
  const levelValue = document.getElementById('multiballLevel');
  const scoreValue = document.getElementById('multiballScore');
  const livesValue = document.getElementById('multiballLives');
  const ballCountValue = document.getElementById('multiballCount');
  const status = document.getElementById('multiballStatus');
  const overlay = document.getElementById('multiballOverlay');
  const overlayTitle = document.getElementById('multiballOverlayTitle');
  const overlayMessage = document.getElementById('multiballOverlayMessage');
  const startButton = document.getElementById('multiballStartBtn');
  const setupPanel = document.getElementById('multiballSetupPanel');
  const playerNameInput = document.getElementById('multiballPlayerName');
  const records = document.getElementById('multiballRecords');

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const BRICK_TOP = 72;
  const BRICK_HEIGHT = 25;
  const BRICK_GAP = 7;
  const COLORS = ['#45d6c8', '#55c5f0', '#8fd15a', '#ffd166', '#ff9f68', '#f47b9d', '#bc91f4', '#f2e85c'];
  const paddle = { width: 132, height: 14, x: WIDTH / 2 - 66, y: HEIGHT - 42, speed: 560 };
  const keys = { left: false, right: false };
  let bricks = [];
  let pickups = [];
  let balls = [];
  let level = 1;
  let score = 0;
  let lives = 3;
  let started = false;
  let launched = false;
  let paused = false;
  let transitionTimer = 0;
  let previousTime = 0;
  let animationId = 0;
  const activePointerOffsets = new Map();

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
    ballCountValue.textContent = String(balls.length);
  }

  function colorForHits(hits) {
    return COLORS[(hits - 1) % COLORS.length];
  }

  function buildLevel() {
    const columns = 10;
    const rows = Math.min(9, 2 + Math.floor((level - 1) / 2));
    const width = (WIDTH - 80 - (columns - 1) * BRICK_GAP) / columns;
    const maxHits = Math.min(8, 2 + Math.floor((level - 1) / 2));
    bricks = [];
    const slots = Array.from({ length: rows * columns }, (_, index) => ({
      row: Math.floor(index / columns),
      column: index % columns
    }));

    for (let candidateIndex = slots.length - 1; candidateIndex > 0; candidateIndex -= 1) {
      const swapIndex = Math.floor(Math.random() * (candidateIndex + 1));
      [slots[candidateIndex], slots[swapIndex]] = [slots[swapIndex], slots[candidateIndex]];
    }

    const brickCount = Math.max(rows, Math.floor(slots.length * (0.45 + Math.random() * 0.3)));
    slots.slice(0, brickCount).forEach(({ row, column }) => {
      const hits = 1 + Math.floor(Math.random() * maxHits);
      bricks.push({
        x: 40 + column * (width + BRICK_GAP),
        y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP),
        width,
        height: BRICK_HEIGHT,
        hits,
        color: colorForHits(hits)
      });
    });

    const pickupCount = level + 1;
    pickups = Array.from({ length: pickupCount }, (_, index) => ({
      x: WIDTH * (0.32 + Math.random() * 0.36),
      y: HEIGHT * (0.52 + Math.random() * 0.16),
      radius: 15,
      phase: index * Math.PI
    }));
  }

  function makeBall(x, y, vx = 0, vy = 0) {
    return { x, y, vx, vy, radius: 8 };
  }

  function resetBalls() {
    launched = false;
    balls = [makeBall(paddle.x + paddle.width / 2, paddle.y - 10)];
    updateHud();
  }

  function beginLevel() {
    paddle.width = Math.max(62, 132 - (level - 1) * 2);
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, (WIDTH - paddle.width) / 2));
    buildLevel();
    resetBalls();
    transitionTimer = 0;
    paused = false;
    overlay.classList.add('hidden');
    status.textContent = `Level ${level}: break the numbered bricks and collect the + balls.`;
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
    beginLevel();
    launchBalls();
    previousTime = performance.now();
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(loop);
    canvas.focus();
  }

  function launchBalls() {
    if (!started || paused || launched || transitionTimer > 0) return;
    launched = true;
    const speed = Math.min(620, 360 + level * 9);
    balls.forEach((ball, index) => {
      const angle = (Math.random() * 0.54 - 0.27) + (index - (balls.length - 1) / 2) * 0.12;
      ball.vx = speed * Math.sin(angle);
      ball.vy = -Math.abs(speed * Math.cos(angle));
    });
    status.textContent = 'Ball in play';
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
      GameScores.recordRun('numberedmultiball', sanitizePlayerName(playerNameInput.value), score);
      GameScores.render(records, 'numberedmultiball');
      showOverlay('Game Over', `Final score: ${score.toLocaleString()} · Level reached: ${level}`, 'Play Again');
      return;
    }
    resetBalls();
    status.textContent = `${lives} ${lives === 1 ? 'life' : 'lives'} left — click or press Space to relaunch.`;
  }

  function advanceLevel() {
    if (transitionTimer > 0) return;
    score += lives * 300;
    transitionTimer = 1.1;
    launched = false;
    balls.forEach((ball) => { ball.vx = 0; ball.vy = 0; });
    level += 1;
    pickups = [];
    status.textContent = `Board cleared. Preparing level ${level}…`;
    updateHud();
  }

  function hitBrick(brick) {
    brick.hits -= 1;
    score += 5 * level;
    if (brick.hits <= 0) {
      bricks = bricks.filter((candidate) => candidate !== brick);
      score += 15 * level;
    } else {
      brick.color = colorForHits(brick.hits);
    }
    updateHud();
    if (bricks.length === 0) advanceLevel();
  }

  function collectPickup(pickup, sourceBall) {
    pickups = pickups.filter((candidate) => candidate !== pickup);
    const previousBallCount = balls.length;
    const targetBallCount = previousBallCount * 2;
    const speed = Math.max(360, Math.hypot(sourceBall.vx, sourceBall.vy));
    const baseAngle = Math.atan2(sourceBall.vy, sourceBall.vx);
    while (balls.length < targetBallCount) {
      const extraIndex = balls.length - previousBallCount;
      const side = extraIndex % 2 === 0 ? 1 : -1;
      const spread = 0.38 + Math.floor(extraIndex / 2) * 0.22;
      const angle = baseAngle + side * spread;
      balls.push(makeBall(sourceBall.x, sourceBall.y, speed * Math.cos(angle), speed * Math.sin(angle)));
    }
    status.textContent = `Extra-ball pickup doubled your balls to ${balls.length}!`;
    updateHud();
  }

  function updateBall(ball, dt) {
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
    if (ball.y - ball.radius > HEIGHT) return false;

    const hitsPaddle = ball.vy > 0 && ball.y + ball.radius >= paddle.y && ball.y - ball.radius <= paddle.y + paddle.height && ball.x >= paddle.x && ball.x <= paddle.x + paddle.width;
    if (hitsPaddle) {
      ball.y = paddle.y - ball.radius;
      const offset = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
      const speed = Math.min(680, Math.hypot(ball.vx, ball.vy) * 1.01);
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

    for (const pickup of pickups) {
      const dx = ball.x - pickup.x;
      const dy = ball.y - pickup.y;
      const reach = ball.radius + pickup.radius;
      if (dx * dx + dy * dy <= reach * reach) {
        collectPickup(pickup, ball);
        break;
      }
    }
    return true;
  }

  function update(dt) {
    if (!started || paused) return;
    if (transitionTimer > 0) {
      transitionTimer -= dt;
      if (transitionTimer <= 0) beginLevel();
      return;
    }

    if (keys.left) paddle.x -= 560 * dt;
    if (keys.right) paddle.x += 560 * dt;
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, paddle.x));

    if (!launched) {
      balls[0].x = paddle.x + paddle.width / 2;
      balls[0].y = paddle.y - balls[0].radius - 2;
      return;
    }

    for (let index = balls.length - 1; index >= 0; index -= 1) {
      if (!updateBall(balls[index], dt)) balls.splice(index, 1);
      if (transitionTimer > 0) return;
    }
    if (balls.length === 0) loseLife();
    updateHud();
  }

  function roundedRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function draw() {
    const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    background.addColorStop(0, '#091b28');
    background.addColorStop(1, '#15263c');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    bricks.forEach((brick) => {
      ctx.fillStyle = brick.color;
      ctx.shadowColor = brick.color;
      ctx.shadowBlur = 10;
      roundedRect(brick.x, brick.y, brick.width, brick.height, 5);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#10202b';
      ctx.font = '700 15px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(brick.hits), brick.x + brick.width / 2, brick.y + brick.height / 2 + 1);
    });

    pickups.forEach((pickup) => {
      const pulse = Math.sin(performance.now() / 180 + pickup.phase) * 2;
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y, pickup.radius + pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y, pickup.radius - 2, 0, Math.PI * 2);
      ctx.fillStyle = '#34d399';
      ctx.shadowColor = '#6ee7b7';
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#063b32';
      ctx.font = '800 20px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', pickup.x, pickup.y - 1);
    });

    ctx.fillStyle = '#67e8f9';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
    roundedRect(paddle.x, paddle.y, paddle.width, paddle.height, 8);
    ctx.shadowBlur = 0;

    balls.forEach((ball) => {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
    });
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - previousTime) / 1000, 0.032);
    previousTime = timestamp;
    update(dt);
    draw();
    if (started) animationId = requestAnimationFrame(loop);
  }

  function setPaddleFromPointer(event, offset = paddle.width / 2) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const pointX = (event.clientX - rect.left) * scaleX;
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, pointX - offset));
  }

  startButton.addEventListener('click', startGame);
  playerNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startGame();
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') {
      setPaddleFromPointer(event);
    } else if (activePointerOffsets.has(event.pointerId)) {
      setPaddleFromPointer(event, activePointerOffsets.get(event.pointerId));
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;
    const pointX = (event.clientX - rect.left) * scaleX;
    const pointY = (event.clientY - rect.top) * scaleY;
    const touchesPaddle = event.pointerType !== 'mouse'
      && pointY >= paddle.y - 40
      && pointY <= paddle.y + paddle.height + 40
      && pointX >= paddle.x - 20
      && pointX <= paddle.x + paddle.width + 20;

    if (touchesPaddle) {
      event.preventDefault();
      activePointerOffsets.set(event.pointerId, Math.max(0, Math.min(paddle.width, pointX - paddle.x)));
      canvas.setPointerCapture(event.pointerId);
      setPaddleFromPointer(event, activePointerOffsets.get(event.pointerId));
      return;
    }

    if (event.pointerType === 'mouse') setPaddleFromPointer(event);
    launchBalls();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((eventName) => {
    canvas.addEventListener(eventName, (event) => activePointerOffsets.delete(event.pointerId));
  });

  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = true;
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      launchBalls();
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

  buildLevel();
  resetBalls();
  updateHud();
  GameScores.render(records, 'numberedmultiball');
  draw();
})();
