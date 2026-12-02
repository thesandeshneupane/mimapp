(() => {
  const canvas = document.getElementById('stackCanvas');
  const ctx = canvas.getContext('2d');
  const scoreValue = document.getElementById('stackScore');
  const heightValue = document.getElementById('stackHeight');
  const bestValue = document.getElementById('stackBest');
  const playerNameInput = document.getElementById('stackPlayerName');
  const status = document.getElementById('stackStatus');
  const overlay = document.getElementById('stackOverlay');
  const overlayTitle = document.getElementById('stackOverlayTitle');
  const overlayMessage = document.getElementById('stackOverlayMessage');
  const startButton = document.getElementById('stackStartBtn');
  const records = document.getElementById('stackRecords');

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const GROUND_Y = HEIGHT - 36;
  const BLOCK_HEIGHT = 24;
  const START_WIDTH = 168;
  const GRAVITY = 1750;
  const COLORS = ['#2dd4bf', '#38bdf8', '#a3e635', '#facc15', '#fb923c', '#f472b6', '#a78bfa'];
  let blocks = [];
  let movingBlock = null;
  let fallingBlock = null;
  let fragments = [];
  let score = 0;
  let streak = 0;
  let speed = 190;
  let direction = 1;
  let towerLean = 0;
  let leanTarget = 0;
  let cameraOffset = 0;
  let started = false;
  let gameOver = false;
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
    scoreValue.textContent = score.toLocaleString();
    heightValue.textContent = String(Math.max(0, blocks.length - 1));
    bestValue.textContent = String(GameScores.getBest('stackit')?.score || 0);
  }

  function colorForLayer(layer) {
    return COLORS[(layer - 1) % COLORS.length];
  }

  function resetGame() {
    score = 0;
    streak = 0;
    speed = 190;
    direction = 1;
    towerLean = 0;
    leanTarget = 0;
    cameraOffset = 0;
    gameOver = false;
    fallingBlock = null;
    fragments = [];
    movingBlock = null;
    blocks = [{
      x: (WIDTH - START_WIDTH) / 2,
      y: GROUND_Y - BLOCK_HEIGHT,
      width: START_WIDTH,
      height: BLOCK_HEIGHT,
      layer: 0,
      color: '#64748b'
    }];
    spawnMovingBlock();
    overlay.classList.add('hidden');
    updateHud();
    status.textContent = 'Line up the block and drop it onto the tower.';
  }

  function spawnMovingBlock() {
    const topBlock = blocks[blocks.length - 1];
    const width = topBlock.width;
    const startLeft = 26;
    const startRight = WIDTH - width - 26;
    const spawnFromLeft = blocks.length % 2 === 1;
    movingBlock = {
      x: spawnFromLeft ? startLeft : startRight,
      y: topBlock.y - BLOCK_HEIGHT * 2,
      width,
      height: BLOCK_HEIGHT,
      layer: blocks.length,
      color: colorForLayer(blocks.length),
      direction: spawnFromLeft ? 1 : -1
    };
    speed = Math.min(520, 190 + (blocks.length - 1) * 13);
  }

  function startGame() {
    const playerName = sanitizePlayerName(playerNameInput.value);
    playerNameInput.value = playerName;
    if (!playerName) {
      playerNameInput.setCustomValidity('Enter your name to start.');
      playerNameInput.reportValidity();
      playerNameInput.focus();
      return;
    }
    playerNameInput.setCustomValidity('');
    void window.enterLandscapeFullscreen(document.querySelector('[data-landscape-screen]'));
    started = true;
    resetGame();
    previousTime = performance.now();
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(loop);
    canvas.focus();
  }

  function dropBlock() {
    if (!started || gameOver || fallingBlock || !movingBlock) return;
    fallingBlock = {
      ...movingBlock,
      vy: 0
    };
    movingBlock = null;
    status.textContent = 'Block dropping…';
  }

  function makeFragment(x, width, y, color, velocityX) {
    if (width <= 1) return;
    fragments.push({ x, y, width, height: BLOCK_HEIGHT, color, vx: velocityX, vy: -85, rotation: 0, rotationSpeed: velocityX * 0.004 });
  }

  function placeBlock() {
    const topBlock = blocks[blocks.length - 1];
    const overlapLeft = Math.max(fallingBlock.x, topBlock.x);
    const overlapRight = Math.min(fallingBlock.x + fallingBlock.width, topBlock.x + topBlock.width);
    const overlapWidth = overlapRight - overlapLeft;

    if (overlapWidth <= 0) return false;

    const isPerfect = Math.abs(fallingBlock.x - topBlock.x) <= 3 && Math.abs(fallingBlock.width - topBlock.width) <= 3;
    const placedBlock = {
      x: overlapLeft,
      y: topBlock.y - BLOCK_HEIGHT,
      width: overlapWidth,
      height: BLOCK_HEIGHT,
      layer: blocks.length,
      color: fallingBlock.color
    };

    makeFragment(fallingBlock.x, overlapLeft - fallingBlock.x, fallingBlock.y, fallingBlock.color, -105);
    makeFragment(overlapRight, fallingBlock.x + fallingBlock.width - overlapRight, fallingBlock.y, fallingBlock.color, 105);
    blocks.push(placedBlock);

    const alignment = overlapWidth / topBlock.width;
    if (isPerfect) {
      streak += 1;
      const bonus = 40 + streak * 10;
      score += bonus;
      status.textContent = `Perfect fit! +${bonus} points${streak > 1 ? ` · ${streak} in a row` : ''}.`;
      placedBlock.x = topBlock.x;
      placedBlock.width = topBlock.width;
    } else {
      streak = 0;
      const points = 10 + Math.floor(alignment * 15);
      score += points;
      status.textContent = `Stable landing! +${points} points. The tower leans.`;
      const signedShift = (placedBlock.x + placedBlock.width / 2) - (topBlock.x + topBlock.width / 2);
      leanTarget = Math.max(-0.22, Math.min(0.22, leanTarget + (signedShift / topBlock.width) * 0.12));
    }

    fallingBlock = null;
    cameraOffset = Math.max(0, (blocks.length - 13) * BLOCK_HEIGHT);
    updateHud();
    spawnMovingBlock();
    return true;
  }

  function finishGame() {
    if (gameOver) return;
    gameOver = true;
    started = false;
    fallingBlock = null;
    movingBlock = null;
    GameScores.recordRun('stackit', sanitizePlayerName(playerNameInput.value), score);
    GameScores.render(records, 'stackit');
    updateHud();
    overlayTitle.textContent = 'Tower fell';
    overlayMessage.textContent = `Final score: ${score.toLocaleString()} · Height: ${Math.max(0, blocks.length - 1)} blocks`;
    startButton.textContent = 'Stack Again';
    overlay.classList.remove('hidden');
    status.textContent = 'The block missed the tower. Start again and beat your score.';
  }

  function update(dt) {
    if (!started || gameOver) return;

    towerLean += (leanTarget - towerLean) * Math.min(1, dt * 5);
    leanTarget *= Math.exp(-dt * 0.18);

    if (movingBlock) {
      movingBlock.x += movingBlock.direction * speed * dt;
      if (movingBlock.x <= 26) {
        movingBlock.x = 26;
        movingBlock.direction = 1;
      } else if (movingBlock.x + movingBlock.width >= WIDTH - 26) {
        movingBlock.x = WIDTH - movingBlock.width - 26;
        movingBlock.direction = -1;
      }
    }

    if (fallingBlock) {
      fallingBlock.vy += GRAVITY * dt;
      fallingBlock.y += fallingBlock.vy * dt;
      const topBlock = blocks[blocks.length - 1];
      if (fallingBlock.vy > 0 && fallingBlock.y + fallingBlock.height >= topBlock.y) {
        if (placeBlock()) return;
      }
      if (fallingBlock && fallingBlock.y > GROUND_Y + BLOCK_HEIGHT) finishGame();
    }

    fragments.forEach((fragment) => {
      fragment.vy += GRAVITY * dt;
      fragment.x += fragment.vx * dt;
      fragment.y += fragment.vy * dt;
      fragment.rotation += fragment.rotationSpeed * dt;
    });
    fragments = fragments.filter((fragment) => fragment.y < HEIGHT + 80);
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function drawBlock(block, y = block.y) {
    ctx.save();
    ctx.translate(block.x + block.width / 2, y + block.height / 2);
    ctx.rotate(towerLean * Math.min(1, block.layer / 9));
    const gradient = ctx.createLinearGradient(-block.width / 2, -block.height / 2, block.width / 2, block.height / 2);
    gradient.addColorStop(0, block.color);
    gradient.addColorStop(1, '#0f172a');
    ctx.fillStyle = gradient;
    roundRect(-block.width / 2, -block.height / 2, block.width, block.height, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(-block.width / 2 + 4, -block.height / 2 + 3, Math.max(0, block.width - 8), 2);
    ctx.restore();
  }

  function draw() {
    const background = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    background.addColorStop(0, '#0f2e37');
    background.addColorStop(0.68, '#142b3c');
    background.addColorStop(1, '#1e293b');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = '#334155';
    ctx.fillRect(0, GROUND_Y + cameraOffset, WIDTH, HEIGHT - GROUND_Y);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, GROUND_Y + cameraOffset, WIDTH, 4);

    const pivotX = WIDTH / 2;
    const pivotY = GROUND_Y + cameraOffset;
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(towerLean);
    ctx.translate(-pivotX, -pivotY);
    blocks.forEach((block) => drawBlock({ ...block, y: block.y + cameraOffset }));
    ctx.restore();

    fragments.forEach((fragment) => {
      ctx.save();
      ctx.translate(fragment.x + fragment.width / 2, fragment.y + fragment.height / 2 + cameraOffset);
      ctx.rotate(fragment.rotation);
      ctx.fillStyle = fragment.color;
      roundRect(-fragment.width / 2, -fragment.height / 2, fragment.width, fragment.height, 3);
      ctx.restore();
    });

    if (movingBlock) drawBlock({ ...movingBlock, y: movingBlock.y + cameraOffset });
    if (fallingBlock) drawBlock({ ...fallingBlock, y: fallingBlock.y + cameraOffset });

  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - previousTime) / 1000, 0.032);
    previousTime = timestamp;
    update(dt);
    draw();
    if (started || fragments.length) animationId = requestAnimationFrame(loop);
  }

  startButton.addEventListener('click', startGame);
  playerNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startGame();
    }
  });
  canvas.addEventListener('pointerdown', dropBlock);
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (event.code === 'Space') {
      event.preventDefault();
      dropBlock();
    }
  });

  GameScores.render(records, 'stackit');
  updateHud();
  draw();
})();
