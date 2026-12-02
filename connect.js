(function() {
const connectSetupPanel = document.getElementById('connectSetupPanel');
const connectSetupForm = document.getElementById('connectSetupForm');
const connectPlayerOneInput = document.getElementById('connectPlayerOneName');
const connectPlayerTwoInput = document.getElementById('connectPlayerTwoName');
const connectPlayerTwoGroup = document.getElementById('connectPlayerTwoGroup');
const connectDifficultyGroup = document.getElementById('connectDifficultyGroup');
const connectStatus = document.getElementById('connectStatus');
const connectBoard = document.getElementById('connectBoard');
const connectGameArea = document.getElementById('connectGameArea');
const connectGameActions = document.getElementById('connectGameActions');
const connectPlayAgainBtn = document.getElementById('connectPlayAgainBtn');
const connectMainMenuBtn = document.getElementById('connectMainMenuBtn');
const connectModeButtons = document.querySelectorAll('[data-connect-mode]');
const connectDifficultyButtons = document.querySelectorAll('[data-connect-difficulty]');

const ROWS = 6;
const COLS = 7;
const CELL_COUNT = ROWS * COLS;
const PLAYER_RED = 'R';
const PLAYER_YELLOW = 'Y';

let boardState = Array(CELL_COUNT).fill(null);
let boardCells = [];
let currentPlayer = PLAYER_RED;
let nextStartingPlayer = PLAYER_RED;
let gameActive = false;
let gameMode = 'multiplayer';
let difficulty = 'easy';
let playerNames = { R: 'Player 1', Y: 'Player 2' };

function sanitizePlayerName(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

function buildConnectBoard() {
  connectBoard.innerHTML = '';
  boardCells = [];

  for (let i = 0; i < CELL_COUNT; i += 1) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'connect-cell';
    cell.dataset.index = String(i);
    cell.setAttribute('aria-label', `Column ${i % COLS + 1}, row ${Math.floor(i / COLS) + 1}`);
    connectBoard.appendChild(cell);
    boardCells.push(cell);
  }
}

function getCellIndex(row, col) {
  return row * COLS + col;
}

function getColumnFromIndex(index) {
  return index % COLS;
}

function getLowestOpenRow(col) {
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    if (!boardState[getCellIndex(row, col)]) {
      return row;
    }
  }

  return null;
}

function isColumnFull(col) {
  return getLowestOpenRow(col) === null;
}

function createDiscElement(player) {
  const disc = document.createElement('span');
  disc.className = `connect-disc ${player === PLAYER_RED ? 'red' : 'yellow'}`;
  return disc;
}

function applyMove(col, player) {
  const row = getLowestOpenRow(col);
  if (row === null) {
    return null;
  }

  const index = getCellIndex(row, col);
  const cell = boardCells[index];
  boardState[index] = player;
  cell.disabled = true;
  cell.classList.add('occupied');
  cell.appendChild(createDiscElement(player));
  requestAnimationFrame(() => {
    const disc = cell.querySelector('.connect-disc');
    if (disc) {
      disc.classList.add('drop');
    }
  });

  return index;
}

function clearBoard() {
  boardState = Array(CELL_COUNT).fill(null);
  boardCells.forEach((cell) => {
    cell.className = 'connect-cell';
    cell.disabled = false;
    cell.innerHTML = '';
  });
}

function updateStatus(message) {
  connectStatus.textContent = message;
}

function getLabel(player) {
  return playerNames[player] || (player === PLAYER_RED ? 'Player 1' : 'Player 2');
}

function checkWinningLine(player) {
  const directions = [
    { dr: 0, dc: 1 },
    { dr: 1, dc: 0 },
    { dr: 1, dc: 1 },
    { dr: 1, dc: -1 }
  ];

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (boardState[getCellIndex(row, col)] !== player) {
        continue;
      }

      for (const { dr, dc } of directions) {
        const line = [getCellIndex(row, col)];
        let r = row + dr;
        let c = col + dc;
        while (
          r >= 0 && r < ROWS &&
          c >= 0 && c < COLS &&
          boardState[getCellIndex(r, c)] === player &&
          line.length < 4
        ) {
          line.push(getCellIndex(r, c));
          r += dr;
          c += dc;
        }

        if (line.length === 4) {
          return line;
        }
      }
    }
  }

  return null;
}

function isBoardFull() {
  return boardState.every((cell) => cell !== null);
}

function handleEndGame(winner, winningLine) {
  gameActive = false;
  connectGameActions.classList.remove('hidden');

  if (winner) {
    updateStatus(`${getLabel(winner)} wins!`);
    window.showGameWinner(connectBoard, `${getLabel(winner)} won!`);
    if (winningLine) {
      winningLine.forEach((index) => {
        const disc = boardCells[index].querySelector('.connect-disc');
        if (disc) {
          disc.classList.add('win');
        }
      });
    }
    return;
  }

  updateStatus("It's a draw!");
}

function switchPlayer() {
  currentPlayer = currentPlayer === PLAYER_RED ? PLAYER_YELLOW : PLAYER_RED;
  updateStatus(`${getLabel(currentPlayer)}'s turn`);
}

function handleBoardClick(event) {
  if (!gameActive) {
    return;
  }

  const cell = event.target.closest('.connect-cell');
  if (!cell || cell.disabled) {
    return;
  }

  const clickedIndex = Number(cell.dataset.index);
  const column = getColumnFromIndex(clickedIndex);
  if (isColumnFull(column)) {
    return;
  }

  applyMove(column, currentPlayer);

  const winningLine = checkWinningLine(currentPlayer);
  if (winningLine) {
    handleEndGame(currentPlayer, winningLine);
    return;
  }

  if (isBoardFull()) {
    handleEndGame(null);
    return;
  }

  switchPlayer();

  if (gameMode === 'single' && currentPlayer === PLAYER_YELLOW) {
    setTimeout(botMove, 280);
  }
}

function resetGame() {
  window.clearGameWinner();
  currentPlayer = nextStartingPlayer;
  nextStartingPlayer = nextStartingPlayer === PLAYER_RED ? PLAYER_YELLOW : PLAYER_RED;
  gameActive = true;
  clearBoard();
  connectGameActions.classList.add('hidden');
  updateStatus(`${getLabel(currentPlayer)}'s turn`);

  if (gameMode === 'single' && currentPlayer === PLAYER_YELLOW) {
    setTimeout(botMove, 280);
  }
}

function startMatch(event) {
  event.preventDefault();

  const playerOneName = sanitizePlayerName(connectPlayerOneInput.value);
  const playerTwoName = sanitizePlayerName(connectPlayerTwoInput.value);
  connectPlayerOneInput.value = playerOneName;
  connectPlayerTwoInput.value = playerTwoName;
  if (!playerOneName) {
    connectPlayerOneInput.setCustomValidity('Enter Player 1 name to start.');
    connectPlayerOneInput.reportValidity();
    connectPlayerOneInput.focus();
    return;
  }
  if (gameMode === 'multiplayer' && !playerTwoName) {
    connectPlayerTwoInput.setCustomValidity('Enter Player 2 name to start.');
    connectPlayerTwoInput.reportValidity();
    connectPlayerTwoInput.focus();
    return;
  }
  connectPlayerOneInput.setCustomValidity('');
  connectPlayerTwoInput.setCustomValidity('');

  playerNames = {
    R: playerOneName,
    Y: gameMode === 'single' ? 'Bot' : playerTwoName
  };

  connectSetupPanel.classList.add('hidden');
  connectGameArea.classList.remove('hidden');
  connectGameActions.classList.add('hidden');
  resetGame();
  boardCells[0]?.focus();
}

function updateModeUI() {
  connectPlayerTwoInput.setCustomValidity('');
  if (gameMode === 'single') {
    connectPlayerTwoGroup.classList.add('hidden');
    connectPlayerTwoInput.required = false;
    connectDifficultyGroup.classList.remove('hidden');
  } else {
    connectPlayerTwoGroup.classList.remove('hidden');
    connectPlayerTwoInput.required = true;
    connectDifficultyGroup.classList.add('hidden');
  }
  connectPlayerOneInput.required = true;
}

function getValidColumns() {
  return Array.from({ length: COLS }, (_, index) => index).filter(
    (column) => !isColumnFull(column)
  );
}

function getBestBotMove() {
  const validColumns = getValidColumns();
  if (!validColumns.length) {
    return null;
  }

  for (const column of validColumns) {
    const row = getLowestOpenRow(column);
    const index = getCellIndex(row, column);
    boardState[index] = PLAYER_YELLOW;
    const win = checkWinningLine(PLAYER_YELLOW);
    boardState[index] = null;
    if (win) {
      return column;
    }
  }

  for (const column of validColumns) {
    const row = getLowestOpenRow(column);
    const index = getCellIndex(row, column);
    boardState[index] = PLAYER_RED;
    const opponentWin = checkWinningLine(PLAYER_RED);
    boardState[index] = null;
    if (opponentWin) {
      return column;
    }
  }

  const searchDepth = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 3 : 5;
  const orderedColumns = validColumns.sort(
    (a, b) => Math.abs(Math.floor(COLS / 2) - a) - Math.abs(Math.floor(COLS / 2) - b)
  );
  let bestColumns = [];
  let bestScore = -Infinity;
  let alpha = -Infinity;

  orderedColumns.forEach((column) => {
    const row = getLowestOpenRow(column);
    const index = getCellIndex(row, column);
    boardState[index] = PLAYER_YELLOW;
    const score = searchConnectBoard(searchDepth - 1, PLAYER_RED, alpha, Infinity);
    boardState[index] = null;

    if (score > bestScore) {
      bestScore = score;
      bestColumns = [column];
    } else if (score === bestScore) {
      bestColumns.push(column);
    }
    alpha = Math.max(alpha, bestScore);
  });

  if (difficulty === 'medium' && Math.random() < 0.12) {
    return orderedColumns[Math.floor(Math.random() * orderedColumns.length)];
  }
  return bestColumns[Math.floor(Math.random() * bestColumns.length)] ?? null;
}

function searchConnectBoard(depth, player, alpha, beta) {
  if (checkWinningLine(PLAYER_YELLOW)) return 100000 + depth;
  if (checkWinningLine(PLAYER_RED)) return -100000 - depth;
  if (depth === 0 || isBoardFull()) return evaluateBoard(PLAYER_YELLOW);

  const validColumns = getValidColumns().sort(
    (a, b) => Math.abs(Math.floor(COLS / 2) - a) - Math.abs(Math.floor(COLS / 2) - b)
  );
  if (player === PLAYER_YELLOW) {
    let bestScore = -Infinity;
    for (const column of validColumns) {
      const row = getLowestOpenRow(column);
      const index = getCellIndex(row, column);
      boardState[index] = player;
      bestScore = Math.max(bestScore, searchConnectBoard(depth - 1, PLAYER_RED, alpha, beta));
      boardState[index] = null;
      alpha = Math.max(alpha, bestScore);
      if (alpha >= beta) break;
    }
    return bestScore;
  }

  let bestScore = Infinity;
  for (const column of validColumns) {
    const row = getLowestOpenRow(column);
    const index = getCellIndex(row, column);
    boardState[index] = player;
    bestScore = Math.min(bestScore, searchConnectBoard(depth - 1, PLAYER_YELLOW, alpha, beta));
    boardState[index] = null;
    beta = Math.min(beta, bestScore);
    if (alpha >= beta) break;
  }
  return bestScore;
}

function botMove() {
  if (!gameActive || gameMode !== 'single' || currentPlayer !== PLAYER_YELLOW) {
    return;
  }

  updateStatus('Bot is thinking...');

  setTimeout(() => {
    const column = getBestBotMove();
    if (column === null) {
      handleEndGame(null);
      return;
    }

    applyMove(column, PLAYER_YELLOW);
    const winningLine = checkWinningLine(PLAYER_YELLOW);

    if (winningLine) {
      handleEndGame(PLAYER_YELLOW, winningLine);
      return;
    }

    if (isBoardFull()) {
      handleEndGame(null);
      return;
    }

    currentPlayer = PLAYER_RED;
    updateStatus(`${getLabel(currentPlayer)}'s turn`);
  }, 200);
}

function evaluateBoard(player) {
  let score = 0;
  const centerColumn = Math.floor(COLS / 2);
  let centerCount = 0;

  for (let row = 0; row < ROWS; row += 1) {
    if (boardState[getCellIndex(row, centerColumn)] === player) {
      centerCount += 1;
    }
  }

  score += centerCount * 4;
  score += evaluateWindows(player);

  return score;
}

function evaluateWindows(player) {
  const windowScore = (window) => {
    const opponent = player === PLAYER_RED ? PLAYER_YELLOW : PLAYER_RED;
    const playerCount = window.filter((value) => value === player).length;
    const emptyCount = window.filter((value) => value === null).length;
    const opponentCount = window.filter((value) => value === opponent).length;

    if (playerCount === 4) {
      return 100;
    }
    if (playerCount === 3 && emptyCount === 1) {
      return 80;
    }
    if (playerCount === 2 && emptyCount === 2) {
      return 12;
    }
    if (opponentCount === 3 && emptyCount === 1) {
      return -100;
    }
    return 0;
  };

  let score = 0;

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS - 3; col += 1) {
      const window = [
        boardState[getCellIndex(row, col)],
        boardState[getCellIndex(row, col + 1)],
        boardState[getCellIndex(row, col + 2)],
        boardState[getCellIndex(row, col + 3)]
      ];
      score += windowScore(window);
    }
  }

  for (let col = 0; col < COLS; col += 1) {
    for (let row = 0; row < ROWS - 3; row += 1) {
      const window = [
        boardState[getCellIndex(row, col)],
        boardState[getCellIndex(row + 1, col)],
        boardState[getCellIndex(row + 2, col)],
        boardState[getCellIndex(row + 3, col)]
      ];
      score += windowScore(window);
    }
  }

  for (let row = 0; row < ROWS - 3; row += 1) {
    for (let col = 0; col < COLS - 3; col += 1) {
      const window = [
        boardState[getCellIndex(row, col)],
        boardState[getCellIndex(row + 1, col + 1)],
        boardState[getCellIndex(row + 2, col + 2)],
        boardState[getCellIndex(row + 3, col + 3)]
      ];
      score += windowScore(window);
    }
  }

  for (let row = 3; row < ROWS; row += 1) {
    for (let col = 0; col < COLS - 3; col += 1) {
      const window = [
        boardState[getCellIndex(row, col)],
        boardState[getCellIndex(row - 1, col + 1)],
        boardState[getCellIndex(row - 2, col + 2)],
        boardState[getCellIndex(row - 3, col + 3)]
      ];
      score += windowScore(window);
    }
  }

  return score;
}

function returnToMenu() {
  window.location.href = 'menu.html';
}

connectBoard.addEventListener('click', handleBoardClick);
connectPlayAgainBtn.addEventListener('click', resetGame);
connectMainMenuBtn.addEventListener('click', returnToMenu);

connectModeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    gameMode = button.dataset.connectMode;
    connectModeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn === button);
    });
    updateModeUI();
  });
});

connectDifficultyButtons.forEach((button) => {
  button.addEventListener('click', () => {
    difficulty = button.dataset.connectDifficulty;
    connectDifficultyButtons.forEach((btn) => {
      btn.classList.toggle('active', btn === button);
    });
  });
});

connectSetupForm.addEventListener('submit', startMatch);
[connectPlayerOneInput, connectPlayerTwoInput].forEach((input) => {
  input.addEventListener('input', () => input.setCustomValidity(''));
});

buildConnectBoard();
updateModeUI();
})();
