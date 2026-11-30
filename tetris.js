(() => {
  const COLUMNS = 10;
  const ROWS = 20;
  const CELL_SIZE = 30;
  const GAME_KEY = 'tetris';
  const TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
  const SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    J: [[1, 0, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    L: [[0, 0, 1, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    S: [[0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    T: [[0, 1, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    Z: [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
  };
  const COLORS = {
    I: '#22d3ee',
    J: '#3b82f6',
    L: '#fb923c',
    O: '#facc15',
    S: '#4ade80',
    T: '#c084fc',
    Z: '#f87171'
  };
  const canvas = document.getElementById('tetrisCanvas');
  const context = canvas.getContext('2d');
  const nextCanvas = document.getElementById('tetrisNext');
  const nextContext = nextCanvas.getContext('2d');
  const holdCanvas = document.getElementById('tetrisHold');
  const holdContext = holdCanvas.getContext('2d');
  const overlay = document.getElementById('tetrisOverlay');
  const overlayTitle = document.getElementById('tetrisOverlayTitle');
  const overlayMessage = document.getElementById('tetrisOverlayMessage');
  const nameGroup = document.getElementById('tetrisNameGroup');
  const playerNameInput = document.getElementById('tetrisPlayerName');
  const startButton = document.getElementById('tetrisStart');
  const pauseButton = document.getElementById('tetrisPause');
  const scoreElement = document.getElementById('tetrisScore');
  const linesElement = document.getElementById('tetrisLines');
  const levelElement = document.getElementById('tetrisLevel');
  const bestElement = document.getElementById('tetrisBest');
  const statusElement = document.getElementById('tetrisStatus');
  const recordsElement = document.getElementById('tetrisRecords');
  let board = [];
  let bag = [];
  let currentPiece = null;
  let nextType = null;
  let heldType = null;
  let canHold = true;
  let score = 0;
  let lines = 0;
  let level = 1;
  let highScore = GameScores.getBest(GAME_KEY)?.score || 0;
  let playerName = '';
  let active = false;
  let paused = false;
  let gameOver = false;
  let lastFrameTime = 0;
  let dropElapsed = 0;
  let animationId = 0;

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function shuffled(items) {
    const result = items.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }
    return result;
  }

  function drawFromBag() {
    if (!bag.length) bag = shuffled(TYPES);
    return bag.pop();
  }

  function makePiece(type) {
    return {
      type,
      matrix: SHAPES[type].map((row) => row.slice()),
      x: 3,
      y: -1
    };
  }

  function collides(piece, offsetX = 0, offsetY = 0, matrix = piece.matrix) {
    for (let row = 0; row < matrix.length; row += 1) {
      for (let column = 0; column < matrix[row].length; column += 1) {
        if (!matrix[row][column]) continue;
        const x = piece.x + column + offsetX;
        const y = piece.y + row + offsetY;
        if (x < 0 || x >= COLUMNS || y >= ROWS) return true;
        if (y >= 0 && board[y][x]) return true;
      }
    }
    return false;
  }

  function updateHud() {
    scoreElement.textContent = score.toLocaleString();
    linesElement.textContent = String(lines);
    levelElement.textContent = String(level);
    bestElement.textContent = Math.max(highScore, score).toLocaleString();
  }

  function dropInterval() {
    return Math.max(90, 850 * Math.pow(0.82, level - 1));
  }

  function drawCell(target, x, y, color, size, alpha = 1) {
    target.save();
    target.globalAlpha = alpha;
    target.fillStyle = color;
    target.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    target.fillStyle = 'rgba(255,255,255,0.28)';
    target.fillRect(x * size + 3, y * size + 3, size - 6, Math.max(2, size * 0.1));
    target.fillStyle = 'rgba(15,23,42,0.32)';
    target.fillRect(x * size + 3, y * size + size - Math.max(4, size * 0.14), size - 6, Math.max(2, size * 0.1));
    target.restore();
  }

  function drawMatrix(target, matrix, xOffset, yOffset, color, size, alpha = 1) {
    matrix.forEach((row, rowIndex) => {
      row.forEach((value, columnIndex) => {
        if (value) drawCell(target, xOffset + columnIndex, yOffset + rowIndex, color, size, alpha);
      });
    });
  }

  function ghostY() {
    let y = currentPiece.y;
    while (!collides(currentPiece, 0, y - currentPiece.y + 1)) y += 1;
    return y;
  }

  function drawBoard() {
    context.fillStyle = '#0b1120';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = 'rgba(148,163,184,0.12)';
    context.lineWidth = 1;
    for (let row = 0; row <= ROWS; row += 1) {
      context.beginPath();
      context.moveTo(0, row * CELL_SIZE + 0.5);
      context.lineTo(canvas.width, row * CELL_SIZE + 0.5);
      context.stroke();
    }
    for (let column = 0; column <= COLUMNS; column += 1) {
      context.beginPath();
      context.moveTo(column * CELL_SIZE + 0.5, 0);
      context.lineTo(column * CELL_SIZE + 0.5, canvas.height);
      context.stroke();
    }
    board.forEach((row, rowIndex) => {
      row.forEach((type, columnIndex) => {
        if (type) drawCell(context, columnIndex, rowIndex, COLORS[type], CELL_SIZE);
      });
    });
    if (!currentPiece) return;
    const landingY = ghostY();
    drawMatrix(context, currentPiece.matrix, currentPiece.x, landingY, COLORS[currentPiece.type], CELL_SIZE, 0.22);
    drawMatrix(context, currentPiece.matrix, currentPiece.x, currentPiece.y, COLORS[currentPiece.type], CELL_SIZE);
  }

  function drawPreview(target, type, previewCanvas) {
    target.fillStyle = '#0b1120';
    target.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
    if (!type) return;
    const matrix = SHAPES[type];
    const occupied = [];
    matrix.forEach((row, rowIndex) => row.forEach((cell, columnIndex) => {
      if (cell) occupied.push({ row: rowIndex, column: columnIndex });
    }));
    const minRow = Math.min(...occupied.map((cell) => cell.row));
    const maxRow = Math.max(...occupied.map((cell) => cell.row));
    const minColumn = Math.min(...occupied.map((cell) => cell.column));
    const maxColumn = Math.max(...occupied.map((cell) => cell.column));
    const size = 22;
    const width = (maxColumn - minColumn + 1) * size;
    const height = (maxRow - minRow + 1) * size;
    const offsetX = (previewCanvas.width - width) / 2 / size - minColumn;
    const offsetY = (previewCanvas.height - height) / 2 / size - minRow;
    drawMatrix(target, matrix, offsetX, offsetY, COLORS[type], size);
  }

  function draw() {
    drawBoard();
    drawPreview(nextContext, nextType, nextCanvas);
    drawPreview(holdContext, heldType, holdCanvas);
  }

  function spawnNextPiece() {
    currentPiece = makePiece(nextType);
    nextType = drawFromBag();
    canHold = true;
    if (collides(currentPiece)) finishGame();
  }

  function movePiece(offsetX, offsetY) {
    if (!currentPiece || collides(currentPiece, offsetX, offsetY)) return false;
    currentPiece.x += offsetX;
    currentPiece.y += offsetY;
    return true;
  }

  function rotateMatrix(matrix, direction) {
    const size = matrix.length;
    const rotated = Array.from({ length: size }, () => Array(size).fill(0));
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        if (direction > 0) rotated[column][size - 1 - row] = matrix[row][column];
        else rotated[size - 1 - column][row] = matrix[row][column];
      }
    }
    return rotated;
  }

  function rotatePiece(direction = 1) {
    if (!active || paused || !currentPiece) return;
    const rotated = rotateMatrix(currentPiece.matrix, direction);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(currentPiece, kick, 0, rotated)) {
        currentPiece.matrix = rotated;
        currentPiece.x += kick;
        draw();
        return;
      }
    }
  }

  function clearLines() {
    const remaining = board.filter((row) => row.some((cell) => !cell));
    const cleared = ROWS - remaining.length;
    if (!cleared) return 0;
    board = Array.from({ length: cleared }, () => Array(COLUMNS).fill(null)).concat(remaining);
    const points = [0, 100, 300, 500, 800][cleared] || 0;
    const scoringLevel = level;
    score += points * scoringLevel;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    statusElement.textContent = `${cleared} ${cleared === 1 ? 'line' : 'lines'} cleared! +${(points * scoringLevel).toLocaleString()} points.`;
    updateHud();
    return cleared;
  }

  function lockPiece() {
    let toppedOut = false;
    currentPiece.matrix.forEach((row, rowIndex) => {
      row.forEach((value, columnIndex) => {
        if (!value) return;
        const x = currentPiece.x + columnIndex;
        const y = currentPiece.y + rowIndex;
        if (y < 0) toppedOut = true;
        else board[y][x] = currentPiece.type;
      });
    });
    if (toppedOut) {
      finishGame();
      return;
    }
    clearLines();
    spawnNextPiece();
    draw();
  }

  function stepDown(softDrop = false) {
    if (!active || paused || !currentPiece) return;
    if (movePiece(0, 1)) {
      if (softDrop) {
        score += 1;
        updateHud();
      }
    } else {
      lockPiece();
    }
    draw();
  }

  function hardDrop() {
    if (!active || paused || !currentPiece) return;
    let distance = 0;
    while (movePiece(0, 1)) distance += 1;
    score += distance * 2;
    updateHud();
    lockPiece();
  }

  function holdPiece() {
    if (!active || paused || !currentPiece || !canHold) return;
    const currentType = currentPiece.type;
    if (heldType) {
      currentPiece = makePiece(heldType);
      heldType = currentType;
    } else {
      heldType = currentType;
      currentPiece = makePiece(nextType);
      nextType = drawFromBag();
    }
    canHold = false;
    if (collides(currentPiece)) {
      finishGame();
      return;
    }
    draw();
  }

  function finishGame() {
    if (gameOver) return;
    active = false;
    paused = false;
    gameOver = true;
    cancelAnimationFrame(animationId);
    GameScores.recordRun(GAME_KEY, playerName, score);
    GameScores.render(recordsElement, GAME_KEY);
    highScore = GameScores.getBest(GAME_KEY)?.score || 0;
    updateHud();
    overlayTitle.textContent = `Game Over, ${playerName}`;
    overlayMessage.textContent = `Final score: ${score.toLocaleString()} · ${lines} lines cleared · Level ${level}`;
    nameGroup.hidden = true;
    startButton.textContent = 'Play Again';
    pauseButton.textContent = 'Pause';
    overlay.classList.remove('hidden');
    statusElement.textContent = `${playerName}, the blocks reached the top. Play again to beat your score.`;
  }

  function resetGame() {
    board = Array.from({ length: ROWS }, () => Array(COLUMNS).fill(null));
    bag = [];
    score = 0;
    lines = 0;
    level = 1;
    heldType = null;
    canHold = true;
    dropElapsed = 0;
    nextType = drawFromBag();
    spawnNextPiece();
    updateHud();
    statusElement.textContent = `${playerName}, clear lines to score points.`;
  }

  function startGame() {
    if (!playerName) {
      playerName = sanitizePlayerName(playerNameInput.value);
      playerNameInput.value = playerName;
      if (!playerName) {
        playerNameInput.setCustomValidity('Enter your name to start.');
        playerNameInput.reportValidity();
        playerNameInput.focus();
        return;
      }
    }
    playerNameInput.setCustomValidity('');
    active = true;
    paused = false;
    gameOver = false;
    nameGroup.hidden = true;
    startButton.textContent = 'Start Game';
    overlay.classList.add('hidden');
    pauseButton.textContent = 'Pause';
    resetGame();
    cancelAnimationFrame(animationId);
    lastFrameTime = performance.now();
    animationId = requestAnimationFrame(frame);
    canvas.focus();
  }

  function showPauseOverlay() {
    overlayTitle.textContent = 'Game Paused';
    overlayMessage.textContent = 'Take a break. Resume when you are ready.';
    nameGroup.hidden = true;
    startButton.textContent = 'Resume';
    pauseButton.textContent = 'Resume';
    overlay.classList.remove('hidden');
  }

  function pauseGame() {
    if (!active || paused) return;
    paused = true;
    cancelAnimationFrame(animationId);
    showPauseOverlay();
    statusElement.textContent = 'Game paused.';
  }

  function resumeGame() {
    if (!active || !paused) return;
    paused = false;
    overlay.classList.add('hidden');
    pauseButton.textContent = 'Pause';
    statusElement.textContent = `${playerName}, game resumed.`;
    lastFrameTime = performance.now();
    animationId = requestAnimationFrame(frame);
    canvas.focus();
  }

  function frame(timestamp) {
    if (!active || paused) return;
    const elapsed = Math.min(timestamp - lastFrameTime, 100);
    lastFrameTime = timestamp;
    dropElapsed += elapsed;
    if (dropElapsed >= dropInterval()) {
      dropElapsed = 0;
      stepDown();
    }
    draw();
    animationId = requestAnimationFrame(frame);
  }

  function performControl(action) {
    if (action === 'pause') {
      if (paused) resumeGame();
      else pauseGame();
      return;
    }
    if (!active || paused) return;
    if (action === 'left') {
      movePiece(-1, 0);
      draw();
    } else if (action === 'right') {
      movePiece(1, 0);
      draw();
    } else if (action === 'down') {
      stepDown(true);
    } else if (action === 'rotate') {
      rotatePiece();
    } else if (action === 'drop') {
      hardDrop();
    } else if (action === 'hold') {
      holdPiece();
    }
  }

  startButton.addEventListener('click', () => {
    if (paused) resumeGame();
    else startGame();
  });
  playerNameInput.addEventListener('input', () => playerNameInput.setCustomValidity(''));
  playerNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      startGame();
    }
  });
  document.querySelectorAll('[data-tetris-control]').forEach((button) => {
    button.addEventListener('click', () => performControl(button.dataset.tetrisControl));
  });
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    const keyActions = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowDown: 'down',
      ArrowUp: 'rotate',
      x: 'rotate',
      X: 'rotate',
      z: 'rotateReverse',
      Z: 'rotateReverse',
      c: 'hold',
      C: 'hold',
      ' ': 'drop',
      p: 'pause',
      P: 'pause',
      Escape: 'pause'
    };
    const action = keyActions[event.key];
    if (!action) return;
    event.preventDefault();
    if (['drop', 'rotate', 'rotateReverse', 'hold', 'pause'].includes(action) && event.repeat) return;
    if (action === 'rotateReverse') rotatePiece(-1);
    else performControl(action);
  });

  GameScores.render(recordsElement, GAME_KEY);
  updateHud();
  draw();
})();
