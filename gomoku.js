(function() {
  const setupPanel = document.getElementById('gomokuSetupPanel');
  const setupForm = document.getElementById('gomokuSetupForm');
  const playerOneInput = document.getElementById('gomokuPlayerOneName');
  const playerTwoInput = document.getElementById('gomokuPlayerTwoName');
  const playerTwoGroup = document.getElementById('gomokuPlayerTwoGroup');
  const difficultyGroup = document.getElementById('gomokuDifficultyGroup');
  const gameArea = document.getElementById('gomokuGameArea');
  const statusElement = document.getElementById('gomokuStatus');
  const resultElement = document.getElementById('gomokuResult');
  const winnerNameElement = document.getElementById('gomokuWinnerName');
  const boardElement = document.getElementById('gomokuBoard');
  const gameActions = document.getElementById('gomokuGameActions');
  const playAgainButton = document.getElementById('gomokuPlayAgainBtn');
  const mainMenuButton = document.getElementById('gomokuMainMenuBtn');
  const modeButtons = document.querySelectorAll('[data-gomoku-mode]');
  const difficultyButtons = document.querySelectorAll('[data-gomoku-difficulty]');

  const SIZE = 15;
  const EMPTY = '';
  const BLACK = 'B';
  const WHITE = 'W';
  const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  let board = [];
  let cells = [];
  let currentPlayer = BLACK;
  let gameMode = 'multiplayer';
  let difficulty = 'easy';
  let gameActive = false;
  let botTimer = null;
  let playerNames = { B: 'Black', W: 'White' };
  let lastMove = null;

  function sanitizeName(value, fallback) {
    return String(value || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18) || fallback;
  }

  function getIndex(row, col) {
    return row * SIZE + col;
  }

  function inBounds(row, col) {
    return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
  }

  function buildBoard() {
    boardElement.innerHTML = '';
    cells = [];
    for (let index = 0; index < SIZE * SIZE; index += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'gomoku-cell';
      cell.dataset.index = String(index);
      const row = Math.floor(index / SIZE) + 1;
      const col = (index % SIZE) + 1;
      cell.setAttribute('aria-label', `Row ${row}, column ${col}`);
      boardElement.appendChild(cell);
      cells.push(cell);
    }
  }

  function resetGame() {
    window.clearGameWinner();
    board = Array(SIZE * SIZE).fill(EMPTY);
    currentPlayer = BLACK;
    gameActive = true;
    lastMove = null;
    gameActions.classList.add('hidden');
    resultElement.classList.add('hidden');
    winnerNameElement.textContent = '';
    if (botTimer) clearTimeout(botTimer);
    render();
    statusElement.textContent = `${playerNames.B}'s turn`;
  }

  function render() {
    for (let index = 0; index < board.length; index += 1) {
      const cell = cells[index];
      cell.className = 'gomoku-cell';
      cell.disabled = !gameActive || Boolean(board[index]);
      if (board[index] === BLACK) cell.classList.add('black');
      if (board[index] === WHITE) cell.classList.add('white');
      if (index === lastMove) cell.classList.add('last-move');
    }
  }

  function getWinningLine(row, col, player) {
    for (const [dr, dc] of DIRECTIONS) {
      const line = [[row, col]];
      let r = row - dr;
      let c = col - dc;
      while (inBounds(r, c) && board[getIndex(r, c)] === player) {
        line.unshift([r, c]);
        r -= dr;
        c -= dc;
      }
      r = row + dr;
      c = col + dc;
      while (inBounds(r, c) && board[getIndex(r, c)] === player) {
        line.push([r, c]);
        r += dr;
        c += dc;
      }
      if (line.length >= 5) return line;
    }
    return null;
  }

  function hasAnyEmptyCell() {
    return board.some((value) => value === EMPTY);
  }

  function endGame(winner, line) {
    gameActive = false;
    gameActions.classList.remove('hidden');
    resultElement.classList.remove('hidden');
    if (winner) {
      winnerNameElement.textContent = playerNames[winner];
      statusElement.textContent = `Game over — ${playerNames[winner]} wins!`;
      window.showGameWinner(boardElement, `${playerNames[winner]} won!`);
    } else {
      winnerNameElement.textContent = 'Draw';
      statusElement.textContent = "Game over — it's a draw!";
    }
    render();
  }

  function makeMove(index, player) {
    if (!gameActive || board[index] !== EMPTY) return false;
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    board[index] = player;
    lastMove = index;
    render();

    const winningLine = getWinningLine(row, col, player);
    if (winningLine) {
      endGame(player, winningLine);
      return true;
    }
    if (!hasAnyEmptyCell()) {
      endGame(null, null);
      return true;
    }

    currentPlayer = player === BLACK ? WHITE : BLACK;
    statusElement.textContent = `${playerNames[currentPlayer]}'s turn`;
    if (gameMode === 'single' && currentPlayer === WHITE) {
      botTimer = setTimeout(botMove, 420);
    }
    return true;
  }

  function handleBoardClick(event) {
    const cell = event.target.closest('.gomoku-cell');
    if (!cell || !gameActive) return;
    if (gameMode === 'single' && currentPlayer === WHITE) return;
    makeMove(Number(cell.dataset.index), currentPlayer);
  }

  function getCandidateMoves() {
    const candidates = [];
    const seen = new Set();
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        if (board[getIndex(row, col)] !== EMPTY) continue;
        let nearStone = false;
        for (let dr = -2; dr <= 2 && !nearStone; dr += 1) {
          for (let dc = -2; dc <= 2; dc += 1) {
            if (!dr && !dc) continue;
            const r = row + dr;
            const c = col + dc;
            if (inBounds(r, c) && board[getIndex(r, c)] !== EMPTY) {
              nearStone = true;
              break;
            }
          }
        }
        if (nearStone) {
          seen.add(getIndex(row, col));
        }
      }
    }
    seen.forEach((index) => candidates.push(index));
    if (!candidates.length) candidates.push(getIndex(7, 7));
    return candidates;
  }

  function findImmediateMove(player) {
    for (const index of getCandidateMoves()) {
      board[index] = player;
      const row = Math.floor(index / SIZE);
      const col = index % SIZE;
      const win = getWinningLine(row, col, player);
      board[index] = EMPTY;
      if (win) return index;
    }
    return null;
  }

  function linePotential(row, col, dr, dc, player) {
    let length = 1;
    let openEnds = 0;
    for (const sign of [-1, 1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (inBounds(r, c) && board[getIndex(r, c)] === player) {
        length += 1;
        r += dr * sign;
        c += dc * sign;
      }
      if (inBounds(r, c) && board[getIndex(r, c)] === EMPTY) openEnds += 1;
    }

    if (length >= 5) return 10000000;
    if (length === 4) return openEnds === 2 ? 1000000 : openEnds === 1 ? 180000 : 0;
    if (length === 3) return openEnds === 2 ? 50000 : openEnds === 1 ? 5000 : 0;
    if (length === 2) return openEnds === 2 ? 2500 : openEnds === 1 ? 250 : 0;
    return openEnds === 2 ? 30 : 0;
  }

  function scoreMove(index, player) {
    board[index] = player;
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    const opponent = player === BLACK ? WHITE : BLACK;
    let attackScore = 0;
    for (const [dr, dc] of DIRECTIONS) {
      attackScore += linePotential(row, col, dr, dc, player);
    }
    board[index] = opponent;
    let defenseScore = 0;
    for (const [dr, dc] of DIRECTIONS) {
      defenseScore += linePotential(row, col, dr, dc, opponent);
    }
    const centerDistance = Math.abs(row - 7) + Math.abs(col - 7);
    board[index] = EMPTY;
    return attackScore + defenseScore * 0.92 + 14 - centerDistance;
  }

  function getHardMove(candidates) {
    const rankedMoves = candidates
      .map((index) => ({ index, score: scoreMove(index, WHITE) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 14);
    let bestScore = -Infinity;
    let bestMoves = [];

    for (const { index, score } of rankedMoves) {
      board[index] = WHITE;
      if (getWinningLine(Math.floor(index / SIZE), index % SIZE, WHITE)) {
        board[index] = EMPTY;
        return index;
      }

      const opponentWin = findImmediateMove(BLACK);
      if (opponentWin !== null) {
        board[index] = EMPTY;
        continue;
      }

      const replies = getCandidateMoves()
        .map((reply) => ({ index: reply, score: scoreMove(reply, BLACK) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 8);
      let strongestReply = 0;
      for (const reply of replies) {
        strongestReply = Math.max(strongestReply, reply.score);
      }
      board[index] = EMPTY;

      const moveScore = score - strongestReply * 0.82;
      if (moveScore > bestScore) {
        bestScore = moveScore;
        bestMoves = [index];
      } else if (moveScore === bestScore) {
        bestMoves.push(index);
      }
    }

    if (bestMoves.length) return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    return rankedMoves[0]?.index ?? candidates[0];
  }

  function getBotMove() {
    const candidates = getCandidateMoves();
    const winningMove = findImmediateMove(WHITE);
    if (winningMove !== null) return winningMove;

    const blockMove = findImmediateMove(BLACK);
    if (blockMove !== null) return blockMove;

    if (difficulty === 'hard') return getHardMove(candidates);

    let bestScore = -Infinity;
    let bestMoves = [];
    for (const index of candidates) {
      const score = scoreMove(index, WHITE);
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [index];
      } else if (score === bestScore) {
        bestMoves.push(index);
      }
    }

    if (difficulty === 'easy' || (difficulty === 'medium' && Math.random() < 0.14)) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? candidates[0];
  }

  function botMove() {
    if (!gameActive || gameMode !== 'single' || currentPlayer !== WHITE) return;
    statusElement.textContent = 'Bot is thinking...';
    const index = getBotMove();
    makeMove(index, WHITE);
  }

  function startMatch(event) {
    event.preventDefault();
    const blackName = sanitizeName(playerOneInput.value, 'Black');
    const whiteName = sanitizeName(playerTwoInput.value, 'White');
    playerNames = { B: blackName, W: gameMode === 'single' ? 'Bot' : whiteName };
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    resetGame();
  }

  function updateModeUI() {
    if (gameMode === 'single') {
      playerTwoGroup.classList.add('hidden');
      difficultyGroup.classList.remove('hidden');
    } else {
      playerTwoGroup.classList.remove('hidden');
      difficultyGroup.classList.add('hidden');
    }
  }

  boardElement.addEventListener('click', handleBoardClick);
  playAgainButton.addEventListener('click', resetGame);
  mainMenuButton.addEventListener('click', () => { window.location.href = 'menu.html'; });

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      gameMode = button.dataset.gomokuMode;
      modeButtons.forEach((item) => item.classList.toggle('active', item === button));
      updateModeUI();
    });
  });

  difficultyButtons.forEach((button) => {
    button.addEventListener('click', () => {
      difficulty = button.dataset.gomokuDifficulty;
      difficultyButtons.forEach((item) => item.classList.toggle('active', item === button));
    });
  });

  setupForm.addEventListener('submit', startMatch);
  buildBoard();
  resetGame();
  updateModeUI();
})();
