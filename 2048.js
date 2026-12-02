(() => {
  const boardElement = document.getElementById('tile2048Board');
  const scoreElement = document.getElementById('tile2048Score');
  const bestElement = document.getElementById('tile2048Best');
  const statusElement = document.getElementById('tile2048Status');
  const overlay = document.getElementById('tile2048Overlay');
  const overlayTitle = document.getElementById('tile2048OverlayTitle');
  const overlayMessage = document.getElementById('tile2048OverlayMessage');
  const continueButton = document.getElementById('tile2048Continue');
  const restartButton = document.getElementById('tile2048Restart');
  const newGameButton = document.getElementById('tile2048NewGame');
  const controlsHint = document.querySelector('.tile2048-controls');
  const SIZE = 4;
  const TARGET = 2048;
  const GAME_KEY = '2048';
  let board = Array(SIZE * SIZE).fill(0);
  let score = 0;
  let bestScore = GameScores.getBest(GAME_KEY)?.score || 0;
  let hasWon = false;
  let continueAfterWin = false;
  let locked = false;
  let touchStart = null;
  let animatedCells = new Set();

  function spawnTile() {
    const emptyCells = board
      .map((value, index) => value === 0 ? index : -1)
      .filter((index) => index >= 0);
    if (!emptyCells.length) return -1;
    const index = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    board[index] = Math.random() < 0.9 ? 2 : 4;
    return index;
  }

  function updateScore() {
    scoreElement.textContent = score.toLocaleString();
    bestElement.textContent = bestScore.toLocaleString();
    if (score > bestScore) {
      bestScore = score;
      GameScores.recordRun(GAME_KEY, 'Player', bestScore);
      bestElement.textContent = bestScore.toLocaleString();
    }
  }

  function renderBoard() {
    boardElement.replaceChildren();
    board.forEach((value, index) => {
      const cell = document.createElement('div');
      cell.className = `tile2048-cell${value ? ` tile2048-${Math.min(value, 2048)}` : ''}${animatedCells.has(index) ? ' tile2048-pop' : ''}`;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', value ? String(value) : 'Empty');
      if (value) cell.textContent = String(value);
      boardElement.append(cell);
    });
    animatedCells.clear();
    updateScore();
  }

  function showOverlay(title, message, showContinue) {
    overlayTitle.textContent = title;
    overlayMessage.textContent = message;
    continueButton.hidden = !showContinue;
    overlay.classList.remove('hidden');
    locked = true;
  }

  function canMove() {
    if (board.some((value) => value === 0)) return true;
    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        const index = row * SIZE + column;
        if (column < SIZE - 1 && board[index] === board[index + 1]) return true;
        if (row < SIZE - 1 && board[index] === board[index + SIZE]) return true;
      }
    }
    return false;
  }

  function move(direction) {
    if (locked) return;
    const nextBoard = board.slice();
    const changedCells = new Set();
    let scoreIncrease = 0;

    for (let line = 0; line < SIZE; line += 1) {
      let indices = [];
      for (let position = 0; position < SIZE; position += 1) {
        if (direction === 'left' || direction === 'right') {
          indices.push(line * SIZE + position);
        } else {
          indices.push(position * SIZE + line);
        }
      }
      if (direction === 'right' || direction === 'down') indices.reverse();

      const compacted = indices.map((index) => board[index]).filter((value) => value !== 0);
      const merged = [];
      for (let position = 0; position < compacted.length; position += 1) {
        if (compacted[position] === compacted[position + 1]) {
          const combinedValue = compacted[position] * 2;
          merged.push(combinedValue);
          scoreIncrease += combinedValue;
          position += 1;
        } else {
          merged.push(compacted[position]);
        }
      }
      while (merged.length < SIZE) merged.push(0);
      indices.forEach((index, position) => {
        if (nextBoard[index] !== merged[position]) changedCells.add(index);
        nextBoard[index] = merged[position];
      });
    }

    if (nextBoard.every((value, index) => value === board[index])) return;
    controlsHint.hidden = true;
    board = nextBoard;
    score += scoreIncrease;
    const spawnedIndex = spawnTile();
    if (spawnedIndex >= 0) changedCells.add(spawnedIndex);
    animatedCells = changedCells;
    statusElement.textContent = scoreIncrease ? `Merged tiles · +${scoreIncrease} points` : 'Keep merging.';
    renderBoard();

    if (!hasWon && board.includes(TARGET)) {
      hasWon = true;
      showOverlay('2048 reached!', 'You made the 2048 tile. Continue playing or start a new game.', true);
      return;
    }
    if (!canMove()) {
      GameScores.recordRun(GAME_KEY, 'Player', score);
      showOverlay('No moves left', `Final score: ${score.toLocaleString()}`, false);
    }
  }

  function startNewGame() {
    board = Array(SIZE * SIZE).fill(0);
    score = 0;
    hasWon = false;
    continueAfterWin = false;
    locked = false;
    animatedCells.clear();
    overlay.classList.add('hidden');
    statusElement.textContent = 'Join matching tiles to reach 2048.';
    spawnTile();
    spawnTile();
    renderBoard();
  }

  function readDirection(key) {
    const directions = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
      a: 'left',
      d: 'right',
      w: 'up',
      s: 'down'
    };
    return directions[key] || directions[key.toLowerCase()] || null;
  }

  function handleSwipeEnd(event) {
    if (!touchStart) return;
    const deltaX = event.clientX - touchStart.x;
    const deltaY = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 24) return;
    if (Math.abs(deltaX) > Math.abs(deltaY)) move(deltaX < 0 ? 'left' : 'right');
    else move(deltaY < 0 ? 'up' : 'down');
  }

  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    const direction = readDirection(event.key);
    if (!direction) return;
    event.preventDefault();
    move(direction);
  });

  boardElement.addEventListener('pointerdown', (event) => {
    touchStart = { x: event.clientX, y: event.clientY };
    if (event.pointerType === 'touch') event.preventDefault();
  });
  boardElement.addEventListener('pointerup', handleSwipeEnd);
  boardElement.addEventListener('pointercancel', () => { touchStart = null; });
  continueButton.addEventListener('click', () => {
    continueAfterWin = true;
    locked = false;
    overlay.classList.add('hidden');
    statusElement.textContent = '2048 reached. Keep going!';
  });
  newGameButton.addEventListener('click', startNewGame);
  restartButton.addEventListener('click', startNewGame);

  bestElement.textContent = bestScore.toLocaleString();
  startNewGame();
})();
