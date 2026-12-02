(() => {
  const canvas = document.getElementById('breakTheBrickCanvas');
  const ctx = canvas.getContext('2d');
  const levelValue = document.getElementById('breakBrickLevel');
  const scoreValue = document.getElementById('breakBrickScore');
  const brickCountValue = document.getElementById('breakBrickCount');
  const ballCountValue = document.getElementById('breakBrickBalls');
  const multiplierValue = document.getElementById('breakBrickMultiplier');
  const status = document.getElementById('breakBrickStatus');
  const overlay = document.getElementById('breakBrickOverlay');
  const overlayTitle = document.getElementById('breakBrickOverlayTitle');
  const overlayMessage = document.getElementById('breakBrickOverlayMessage');
  const startButton = document.getElementById('breakBrickStartBtn');
  const setupPanel = document.getElementById('breakBrickSetupPanel');
  const playerNameInput = document.getElementById('breakBrickPlayerName');
  const records = document.getElementById('breakBrickRecords');

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const COLUMNS = 15;
  const BRICK_TOP = 66;
  const BRICK_HEIGHT = 17;
  const BRICK_GAP = 5;
  const PADDLE_Y = HEIGHT - 42;
  const BALL_MULTIPLIER = 2;
  const BRICK_COLORS = ['#45d6c8', '#55c5f0', '#8fd15a', '#ffd166', '#ff9f68', '#f47b9d', '#bc91f4'];
  const paddle = { width: 126, height: 13, x: WIDTH / 2 - 63, y: PADDLE_Y, speed: 560 };
  const keys = { left: false, right: false };
  let bricks = [];
  let pickups = [];
  let balls = [];
  let level = 1;
  let score = 0;
  let aimAngle = 0;
  let started = false;
  let paused = false;
  let levelStartTimer = 0;
  let previousTime = 0;
  let animationId = 0;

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
    brickCountValue.textContent = String(bricks.length);
    ballCountValue.textContent = String(balls.length);
    multiplierValue.textContent = `${BALL_MULTIPLIER}x`;
  }

  function brickColor(hits) {
    return BRICK_COLORS[(hits - 1) % BRICK_COLORS.length];
  }

  function buildBricks() {
    const rows = Math.min(11, level + 1);
    const brickWidth = (WIDTH - 56 - (COLUMNS - 1) * BRICK_GAP) / COLUMNS;
    const maxHits = level === 1 ? 1 : Math.min(9, 1 + Math.floor(level / 2));
    const brickDensity = level === 1 ? 0.14 : Math.min(0.34, 0.24 + (level - 2) * 0.02);
    const occupied = new Set();

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        if (Math.random() < brickDensity) occupied.add(`${row},${column}`);
      }
      if (![...occupied].some((key) => key.startsWith(`${row},`))) {
        occupied.add(`${row},${Math.floor(Math.random() * COLUMNS)}`);
      }
    }

    const hollowCount = level === 1 ? 0 : Math.min(5, 1 + Math.floor((level - 2) / 3));
    for (let shape = 0; shape < hollowCount; shape += 1) {
      const shapeWidth = 3 + Math.floor(Math.random() * 4);
      const shapeHeight = 3 + Math.floor(Math.random() * Math.min(4, rows - 2));
      const startColumn = Math.floor(Math.random() * (COLUMNS - shapeWidth + 1));
      const startRow = Math.floor(Math.random() * (rows - shapeHeight + 1));

      for (let row = 0; row < shapeHeight; row += 1) {
        for (let column = 0; column < shapeWidth; column += 1) {
          const key = `${startRow + row},${startColumn + column}`;
          const isRim = row === 0 || row === shapeHeight - 1 || column === 0 || column === shapeWidth - 1;
          if (isRim) occupied.add(key);
          else occupied.delete(key);
        }
      }
    }

    bricks = [...occupied].map((key) => {
      const [row, column] = key.split(',').map(Number);
      const hits = 1 + Math.floor(Math.random() * maxHits);
      return {
        x: 28 + column * (brickWidth + BRICK_GAP),
        y: BRICK_TOP + row * (BRICK_HEIGHT + BRICK_GAP),
        width: brickWidth,
        height: BRICK_HEIGHT,
        hits,
        color: brickColor(hits)
      };
    });

    const pickupCount = level;
    const pickupDifficulty = Math.min(0.16, (level - 1) * 0.012);
    const sideMargin = Math.max(0.08, 0.27 - (level - 1) * 0.015);
    pickups = Array.from({ length: pickupCount }, (_, index) => ({
      x: WIDTH * (sideMargin + Math.random() * (1 - sideMargin * 2)),
      y: HEIGHT * (0.4 - pickupDifficulty + Math.random() * 0.28),
      radius: 13,
      phase: index * Math.PI
    }));
  }

  function makeBall(x, y, docked = true) {
    return { x, y, vx: 0, vy: 0, radius: 7, docked };
  }

  function positionDockedBalls() {
    balls.forEach((ball) => {
      if (!ball.docked) return;
      ball.x = paddle.x + paddle.width / 2;
      ball.y = paddle.y - ball.radius - 1;
    });
  }

  function dockBall(ball) {
    ball.docked = true;
    ball.vx = 0;
    ball.vy = 0;
    positionDockedBalls();
    status.textContent = 'Ball caught. Aim and fire when ready.';
  }

  function buildLevel() {
    buildBricks();
    if (!balls.length) balls = [makeBall(paddle.x + paddle.width / 2, paddle.y - 8)];
    positionDockedBalls();
    paused = false;
    levelStartTimer = 0;
    startButton.hidden = false;
    overlay.classList.add('hidden');
    status.textContent = `Level ${level}: aim and fire through the hollow brick formations.`;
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
    aimAngle = 0;
    started = true;
    levelStartTimer = 0;
    startButton.hidden = false;
    paddle.x = WIDTH / 2 - paddle.width / 2;
    balls = [makeBall(paddle.x + paddle.width / 2, paddle.y - 8)];
    buildLevel();
    previousTime = performance.now();
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(loop);
    canvas.focus();
  }

  function updateAim(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;
    const pointerX = (event.clientX - rect.left) * scaleX;
    const pointerY = (event.clientY - rect.top) * scaleY;
    const originX = paddle.x + paddle.width / 2;
    aimAngle = Math.max(-1.28, Math.min(1.28, Math.atan2(pointerX - originX, paddle.y - pointerY)));
  }

  function fireDockedBalls() {
    if (!started || paused) return;
    const dockedBalls = balls.filter((ball) => ball.docked);
    if (!dockedBalls.length) return;

    const speed = Math.min(650, 390 + level * 8);
    const directionX = Math.sin(aimAngle);
    const directionY = -Math.cos(aimAngle);
    const spacing = 21;
    dockedBalls.forEach((ball, index) => {
      const distanceBehindLead = (dockedBalls.length - index - 1) * spacing;
      ball.x = paddle.x + paddle.width / 2 + directionX * distanceBehindLead;
      ball.y = paddle.y - ball.radius - 1 + directionY * distanceBehindLead;
      ball.docked = false;
      ball.vx = speed * directionX;
      ball.vy = speed * directionY;
    });
    status.textContent = `${dockedBalls.length} ball${dockedBalls.length === 1 ? '' : 's'} fired on the same line.`;
  }

  function addBallPickup(pickup, sourceBall) {
    pickups = pickups.filter((candidate) => candidate !== pickup);
    const activeBallCount = balls.filter((ball) => !ball.docked).length;
    const extraBallCount = activeBallCount * (BALL_MULTIPLIER - 1);
    for (let added = 0; added < extraBallCount; added += 1) {
      const ball = makeBall(sourceBall.x, sourceBall.y, false);
      ball.vx = sourceBall.vx;
      ball.vy = sourceBall.vy;
      balls.push(ball);
    }
    status.textContent = `Pickup multiplied the train by ${BALL_MULTIPLIER}x to ${activeBallCount * BALL_MULTIPLIER} balls.`;
    updateHud();
  }

  function finishRun() {
    started = false;
    GameScores.recordRun('breakthebrick', sanitizePlayerName(playerNameInput.value), score);
    GameScores.render(records, 'breakthebrick');
    status.textContent = `All balls were lost. Final score: ${score.toLocaleString()}.`;
    overlayTitle.textContent = 'Run Over';
    overlayMessage.textContent = `Final score: ${score.toLocaleString()} · Level reached: ${level}`;
    startButton.textContent = 'Play Again';
    startButton.hidden = false;
    overlay.classList.remove('hidden');
  }

  function hitBrick(brick) {
    brick.hits -= 1;
    score += 5 * level;
    if (brick.hits <= 0) {
      bricks = bricks.filter((candidate) => candidate !== brick);
      score += 15 * level;
    } else {
      brick.color = brickColor(brick.hits);
    }
    updateHud();

    if (!bricks.length) {
      score += level * 100;
      GameScores.recordRun('breakthebrick', sanitizePlayerName(playerNameInput.value), score);
      GameScores.render(records, 'breakthebrick');
      level += 1;
      balls = [makeBall(paddle.x + paddle.width / 2, paddle.y - 8)];
      pickups = [];
      levelStartTimer = 2.5;
      overlayTitle.textContent = `Level ${level} reached!`;
      overlayMessage.textContent = 'Starting the next level in 2.5 seconds.';
      startButton.hidden = true;
      overlay.classList.remove('hidden');
      status.textContent = `Level ${level} reached. Starting in 2.5 seconds.`;
      updateHud();
      return true;
    }
    return false;
  }

  function hasTrainMate(hitBall, directionX, directionY) {
    return balls.some((candidate) => {
      if (candidate === hitBall || candidate.docked) return false;
      const speed = Math.hypot(candidate.vx, candidate.vy) || 1;
      if ((candidate.vx * directionX + candidate.vy * directionY) / speed <= 0.98) return false;

      const offsetX = candidate.x - hitBall.x;
      const offsetY = candidate.y - hitBall.y;
      const distanceOffLine = Math.abs(offsetX * directionY - offsetY * directionX);
      return distanceOffLine < hitBall.radius * 3;
    });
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

    const paddleHit = ball.vy > 0 && ball.y + ball.radius >= paddle.y && ball.y - ball.radius <= paddle.y + paddle.height && ball.x >= paddle.x && ball.x <= paddle.x + paddle.width;
    if (paddleHit) {
      ball.y = paddle.y - ball.radius;
      dockBall(ball);
      return 'caught';
    }

    if (ball.y - ball.radius > HEIGHT) return 'lost';

    for (const brick of bricks) {
      const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
      const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      if (dx * dx + dy * dy > ball.radius * ball.radius) continue;

      const hitLevel = level;
      const isDestroyed = brick.hits === 1;
      const incomingSpeed = Math.hypot(ball.vx, ball.vy) || 1;
      const directionX = ball.vx / incomingSpeed;
      const directionY = ball.vy / incomingSpeed;
      const levelAdvanced = hitBrick(brick);
      if (levelAdvanced || level !== hitLevel) return 'level';
      if (isDestroyed && hasTrainMate(ball, directionX, directionY)) return 'brick';

      if (Math.abs(dx) > Math.abs(dy)) {
        if (ball.x < brick.x + brick.width / 2) {
          ball.x = brick.x - ball.radius;
          ball.vx = -Math.abs(ball.vx);
        } else {
          ball.x = brick.x + brick.width + ball.radius;
          ball.vx = Math.abs(ball.vx);
        }
      } else if (ball.y < brick.y + brick.height / 2) {
        ball.y = brick.y - ball.radius;
        ball.vy = -Math.abs(ball.vy);
      } else {
        ball.y = brick.y + brick.height + ball.radius;
        ball.vy = Math.abs(ball.vy);
      }
      return 'brick';
    }

    for (const pickup of pickups) {
      const dx = ball.x - pickup.x;
      const dy = ball.y - pickup.y;
      const reach = ball.radius + pickup.radius;
      if (dx * dx + dy * dy <= reach * reach) {
        addBallPickup(pickup, ball);
        break;
      }
    }
    return 'moving';
  }

  function update(dt) {
    if (!started || paused) return;
    if (levelStartTimer > 0) {
      levelStartTimer -= dt;
      if (levelStartTimer <= 0) buildLevel();
      return;
    }
    if (keys.left) paddle.x -= paddle.speed * dt;
    if (keys.right) paddle.x += paddle.speed * dt;
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, paddle.x));
    positionDockedBalls();

    const currentLevel = level;
    for (const ball of [...balls]) {
      if (ball.docked) continue;
      const result = updateBall(ball, dt);
      if (result === 'lost') balls = balls.filter((candidate) => candidate !== ball);
      if (result === 'brick' || result === 'level' || level !== currentLevel) break;
    }

    updateHud();
    if (!balls.length) finishRun();
  }

  function roundedRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function draw() {
    const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    background.addColorStop(0, '#081323');
    background.addColorStop(1, '#17283e');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    bricks.forEach((brick) => {
      ctx.fillStyle = brick.color;
      roundedRect(brick.x, brick.y, brick.width, brick.height, 4);
      ctx.fillStyle = '#10202b';
      ctx.font = '700 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(brick.hits), brick.x + brick.width / 2, brick.y + brick.height / 2 + 1);
    });

    pickups.forEach((pickup) => {
      const pulse = Math.sin(performance.now() / 170 + pickup.phase) * 2;
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y, pickup.radius + pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.2)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y, pickup.radius - 2, 0, Math.PI * 2);
      ctx.fillStyle = '#34d399';
      ctx.fill();
      ctx.fillStyle = '#063b32';
      ctx.font = '800 18px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', pickup.x, pickup.y - 1);
    });

    ctx.fillStyle = '#67e8f9';
    roundedRect(paddle.x, paddle.y, paddle.width, paddle.height, 7);

    balls.forEach((ball) => {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
    });

    if (started && balls.some((ball) => ball.docked)) {
      const originX = paddle.x + paddle.width / 2;
      const lineLength = 155;
      ctx.beginPath();
      ctx.moveTo(originX, paddle.y - 8);
      ctx.lineTo(originX + Math.sin(aimAngle) * lineLength, paddle.y - Math.cos(aimAngle) * lineLength);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - previousTime) / 1000, 0.032);
    previousTime = timestamp;
    update(dt);
    draw();
    if (started) animationId = requestAnimationFrame(loop);
  }

  startButton.addEventListener('click', startGame);
  playerNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startGame();
    }
  });
  canvas.addEventListener('pointermove', updateAim);
  canvas.addEventListener('pointerdown', (event) => {
    updateAim(event);
    fireDockedBalls();
  });
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = true;
    if (event.code === 'ArrowUp') {
      event.preventDefault();
      aimAngle = Math.min(1.28, aimAngle + 0.08);
    }
    if (event.code === 'ArrowDown') {
      event.preventDefault();
      aimAngle = Math.max(-1.28, aimAngle - 0.08);
    }
    if (event.code === 'Space') {
      event.preventDefault();
      fireDockedBalls();
    }
    if (event.code === 'KeyP' && started) {
      paused = !paused;
      status.textContent = paused ? 'Paused — press P to resume.' : 'Game resumed.';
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
  balls = [makeBall(paddle.x + paddle.width / 2, paddle.y - 8)];
  updateHud();
  GameScores.render(records, 'breakthebrick');
  draw();
})();
