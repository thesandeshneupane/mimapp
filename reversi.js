(function() {
  const setupPanel = document.getElementById('reversiSetupPanel');
  const setupForm = document.getElementById('reversiSetupForm');
  const playerOneInput = document.getElementById('reversiPlayerOneName');
  const playerTwoInput = document.getElementById('reversiPlayerTwoName');
  const playerTwoGroup = document.getElementById('reversiPlayerTwoGroup');
  const difficultyGroup = document.getElementById('reversiDifficultyGroup');
  const gameArea = document.getElementById('reversiGameArea');
  const boardElement = document.getElementById('reversiBoard');
  const statusElement = document.getElementById('reversiStatus');
  const resultElement = document.getElementById('reversiResult');
  const winnerNameElement = document.getElementById('reversiWinnerName');
  const finalScoreElement = document.getElementById('reversiFinalScore');
  const blackNameElement = document.getElementById('reversiBlackName');
  const whiteNameElement = document.getElementById('reversiWhiteName');
  const blackScoreElement = document.getElementById('reversiBlackScore');
  const whiteScoreElement = document.getElementById('reversiWhiteScore');
  const gameActions = document.getElementById('reversiGameActions');
  const playAgainButton = document.getElementById('reversiPlayAgainBtn');
  const mainMenuButton = document.getElementById('reversiMainMenuBtn');
  const modeButtons = document.querySelectorAll('[data-reversi-mode]');
  const difficultyButtons = document.querySelectorAll('[data-reversi-difficulty]');

  const SIZE = 8;
  const EMPTY = null;
  const BLACK = 'B';
  const WHITE = 'W';
  const DIRECTIONS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],            [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  let board = [];
  let cells = [];
  let currentPlayer = BLACK;
  let gameMode = 'multiplayer';
  let difficulty = 'easy';
  let gameActive = false;
  let botTimer = null;
  let playerNames = { B: 'Black', W: 'White' };

  function sanitizeName(value, fallback) {
    return String(value || '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18) || fallback;
  }

  function getIndex(row, col) {
    return row * SIZE + col;
  }

  function inBounds(row, col) {
    return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
  }

  function getCaptured(state, row, col, player) {
    if (state[getIndex(row, col)] !== EMPTY) return [];
    const opponent = player === BLACK ? WHITE : BLACK;
    const captured = [];

    for (const [dr, dc] of DIRECTIONS) {
      const line = [];
      let r = row + dr;
      let c = col + dc;
      while (inBounds(r, c) && state[getIndex(r, c)] === opponent) {
        line.push(getIndex(r, c));
        r += dr;
        c += dc;
      }
      if (line.length && inBounds(r, c) && state[getIndex(r, c)] === player) {
        captured.push(...line);
      }
    }
    return captured;
  }

  function getLegalMoves(state, player) {
    const moves = [];
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        const index = getIndex(row, col);
        const captured = getCaptured(state, row, col, player);
        if (captured.length) moves.push({ index, row, col, captured });
      }
    }
    return moves;
  }

  function applyMoveToState(state, move, player) {
    state[move.index] = player;
    move.captured.forEach((index) => { state[index] = player; });
  }

  function buildBoard() {
    boardElement.innerHTML = '';
    cells = [];
    for (let index = 0; index < SIZE * SIZE; index += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'reversi-cell';
      cell.dataset.index = String(index);
      cell.setAttribute('aria-label', `Row ${Math.floor(index / SIZE) + 1}, column ${(index % SIZE) + 1}`);
      boardElement.appendChild(cell);
      cells.push(cell);
    }
  }

  function resetBoard() {
    window.clearGameWinner();
    board = Array(SIZE * SIZE).fill(EMPTY);
    board[getIndex(3, 3)] = WHITE;
    board[getIndex(3, 4)] = BLACK;
    board[getIndex(4, 3)] = BLACK;
    board[getIndex(4, 4)] = WHITE;
    currentPlayer = BLACK;
    gameActive = true;
    resultElement.classList.add('hidden');
    winnerNameElement.textContent = '';
    finalScoreElement.textContent = '';
    gameActions.classList.add('hidden');
    render();
  }

  function render() {
    const legalMoves = gameActive ? getLegalMoves(board, currentPlayer) : [];
    const legalIndexes = new Set(legalMoves.map((move) => move.index));

    for (let index = 0; index < board.length; index += 1) {
      const cell = cells[index];
      cell.innerHTML = '';
      cell.className = 'reversi-cell';
      cell.disabled = !gameActive || !legalIndexes.has(index) || (gameMode === 'single' && currentPlayer === WHITE);
      if (legalIndexes.has(index) && (!gameMode || gameMode === 'multiplayer' || currentPlayer === BLACK)) {
        cell.classList.add('legal');
      }
      if (board[index]) {
        const disc = document.createElement('span');
        disc.className = `reversi-disc ${board[index] === BLACK ? 'black' : 'white'}`;
        cell.appendChild(disc);
      }
    }

    const blackCount = board.filter((value) => value === BLACK).length;
    const whiteCount = board.filter((value) => value === WHITE).length;
    blackScoreElement.textContent = String(blackCount);
    whiteScoreElement.textContent = String(whiteCount);
  }

  function updateStatus() {
    const label = playerNames[currentPlayer];
    statusElement.textContent = `${label}'s turn`;
  }

  function handleBoardClick(event) {
    const cell = event.target.closest('.reversi-cell');
    if (!gameActive || !cell || cell.disabled) return;
    if (gameMode === 'single' && currentPlayer === WHITE) return;
    makeMove(Number(cell.dataset.index), currentPlayer);
  }

  function makeMove(index, player) {
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    const move = getLegalMoves(board, player).find((item) => item.index === index);
    if (!move) return;

    applyMoveToState(board, move, player);
    render();
    const flipped = move.captured.map((capturedIndex) => cells[capturedIndex].querySelector('.reversi-disc')).filter(Boolean);
    flipped.forEach((disc) => disc.classList.add('flip'));
    finishTurn();
  }

  function finishTurn() {
    const opponent = currentPlayer === BLACK ? WHITE : BLACK;
    const opponentMoves = getLegalMoves(board, opponent);
    if (!opponentMoves.length) {
      const currentMoves = getLegalMoves(board, currentPlayer);
      if (!currentMoves.length) {
        endGame();
        return;
      }
      statusElement.textContent = `${playerNames[opponent]} has no moves; ${playerNames[currentPlayer]} plays again`;
      render();
      return;
    }

    currentPlayer = opponent;
    updateStatus();
    render();
    if (gameMode === 'single' && currentPlayer === WHITE) {
      botTimer = setTimeout(botMove, 550);
    }
  }

  function endGame() {
    gameActive = false;
    render();
    gameActions.classList.remove('hidden');
    const blackCount = board.filter((value) => value === BLACK).length;
    const whiteCount = board.filter((value) => value === WHITE).length;
    resultElement.classList.remove('hidden');
    if (blackCount === whiteCount) {
      statusElement.textContent = "Game over — it's a draw!";
      winnerNameElement.textContent = 'Draw';
    } else {
      const winner = blackCount > whiteCount ? BLACK : WHITE;
      winnerNameElement.textContent = playerNames[winner];
      statusElement.textContent = `Game over — ${playerNames[winner]} wins!`;
      window.showGameWinner(boardElement, `${playerNames[winner]} won!`);
    }
    finalScoreElement.textContent = `${blackCount}–${whiteCount}`;
  }

  function positionalScore(state, player) {
    const weights = [
      [120,-25,20,5,5,20,-25,120],
      [-25,-45,-5,-5,-5,-5,-45,-25],
      [20,-5,15,3,3,15,-5,20],
      [5,-5,3,3,3,3,-5,5],
      [5,-5,3,3,3,3,-5,5],
      [20,-5,15,3,3,15,-5,20],
      [-25,-45,-5,-5,-5,-5,-45,-25],
      [120,-25,20,5,5,20,-25,120]
    ];
    let score = 0;
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        if (state[getIndex(row, col)] === player) score += weights[row][col];
        if (state[getIndex(row, col)] === (player === BLACK ? WHITE : BLACK)) score -= weights[row][col];
      }
    }
    return score;
  }

  function evaluate(state, player) {
    const opponent = player === BLACK ? WHITE : BLACK;
    const playerCount = state.filter((value) => value === player).length;
    const opponentCount = state.filter((value) => value === opponent).length;
    const mobility = getLegalMoves(state, player).length - getLegalMoves(state, opponent).length;
    return positionalScore(state, player) * 2 + mobility * 8 + (playerCount - opponentCount) * 2;
  }

  function minimax(state, depth, player, maximizingPlayer, alpha, beta) {
    const opponent = player === BLACK ? WHITE : BLACK;
    const moves = getLegalMoves(state, player);
    if (depth === 0 || (!moves.length && !getLegalMoves(state, opponent).length)) {
      return evaluate(state, WHITE);
    }
    if (!moves.length) return minimax(state, depth - 1, opponent, !maximizingPlayer, alpha, beta);

    if (maximizingPlayer) {
      let best = -Infinity;
      for (const move of moves) {
        const next = state.slice();
        applyMoveToState(next, move, player);
        best = Math.max(best, minimax(next, depth - 1, opponent, false, alpha, beta));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }

    let best = Infinity;
    for (const move of moves) {
      const next = state.slice();
      applyMoveToState(next, move, player);
      best = Math.min(best, minimax(next, depth - 1, opponent, true, alpha, beta));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  function getBotMove() {
    const moves = getLegalMoves(board, WHITE);
    if (!moves.length) return null;
    if (difficulty === 'easy') {
      return moves[Math.floor(Math.random() * moves.length)];
    }

    let bestMove = moves[0];
    let bestScore = -Infinity;
    const depth = difficulty === 'medium' ? 3 : 5;
    for (const move of moves) {
      const next = board.slice();
      applyMoveToState(next, move, WHITE);
      const score = minimax(next, depth - 1, BLACK, false, -Infinity, Infinity);
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }
    return bestMove;
  }

  function botMove() {
    if (!gameActive || gameMode !== 'single' || currentPlayer !== WHITE) return;
    statusElement.textContent = 'Bot is thinking...';
    const move = getBotMove();
    if (!move) {
      finishTurn();
      return;
    }
    applyMoveToState(board, move, WHITE);
    render();
    const flipped = move.captured.map((capturedIndex) => cells[capturedIndex].querySelector('.reversi-disc')).filter(Boolean);
    flipped.forEach((disc) => disc.classList.add('flip'));
    finishTurn();
  }

  function startMatch(event) {
    event.preventDefault();
    const blackName = sanitizeName(playerOneInput.value, 'Black');
    const whiteName = sanitizeName(playerTwoInput.value, 'White');
    playerNames = { B: blackName, W: gameMode === 'single' ? 'Bot' : whiteName };
    blackNameElement.textContent = playerNames.B;
    whiteNameElement.textContent = playerNames.W;
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    resetBoard();
    updateStatus();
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
  playAgainButton.addEventListener('click', () => {
    if (botTimer) clearTimeout(botTimer);
    resetBoard();
    updateStatus();
  });
  mainMenuButton.addEventListener('click', () => { window.location.href = 'menu.html'; });

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      gameMode = button.dataset.reversiMode;
      modeButtons.forEach((item) => item.classList.toggle('active', item === button));
      updateModeUI();
    });
  });

  difficultyButtons.forEach((button) => {
    button.addEventListener('click', () => {
      difficulty = button.dataset.reversiDifficulty;
      difficultyButtons.forEach((item) => item.classList.toggle('active', item === button));
    });
  });

  setupForm.addEventListener('submit', startMatch);
  buildBoard();
  resetBoard();
  updateModeUI();
})();
