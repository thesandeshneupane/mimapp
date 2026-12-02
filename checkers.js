(function() {
const checkersSetupPanel = document.getElementById('checkersSetupPanel');
const checkersSetupForm = document.getElementById('checkersSetupForm');
const checkersPlayerOneInput = document.getElementById('checkersPlayerOneName');
const checkersPlayerTwoInput = document.getElementById('checkersPlayerTwoName');
const checkersPlayerTwoGroup = document.getElementById('checkersPlayerTwoGroup');
const checkersDifficultyGroup = document.getElementById('checkersDifficultyGroup');
const checkersStatus = document.getElementById('checkersStatus');
const checkersMoveTracker = document.getElementById('checkersMoveTracker');
const checkersBoardElement = document.getElementById('checkersBoard');
const checkersGameArea = document.getElementById('checkersGameArea');
const checkersGameActions = document.getElementById('checkersGameActions');
const checkersPlayAgainBtn = document.getElementById('checkersPlayAgainBtn');
const checkersMainMenuBtn = document.getElementById('checkersMainMenuBtn');
const checkersModeButtons = document.querySelectorAll('[data-checkers-mode]');
const checkersDifficultyButtons = document.querySelectorAll('[data-checkers-difficulty]');

const BOARD_SIZE = 8;
const DARK_SQUARE = 'dark';
const LIGHT_SQUARE = 'light';
const RED = 'red';
const BLACK = 'black';
const EMPTY = null;

let gameMode = 'multiplayer';
let difficulty = 'easy';
let gameActive = false;
let currentPlayer = RED;
let selectedIndex = null;
let forcedJumpIndex = null;
let boardState = [];
let playerNames = { red: 'Red', black: 'Black' };
let botTimeout = null;
let lastMoveFrom = null;
let lastMoveTo = null;
const BOT_DELAY = 500;

function sanitizePlayerName(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

const DIRECTIONS = {
  red: [-9, -7],
  black: [7, 9],
  king: [-9, -7, 7, 9]
};

function createBoard() {
  checkersBoardElement.innerHTML = '';
  boardState = Array(64).fill(EMPTY);

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const index = row * BOARD_SIZE + col;
      const square = document.createElement('button');
      square.type = 'button';
      square.className = `checkers-square ${((row + col) % 2 === 0) ? LIGHT_SQUARE : DARK_SQUARE}`;
      square.dataset.index = index;
      square.addEventListener('click', () => handleSquareClick(index));
      checkersBoardElement.appendChild(square);
    }
  }
}

function getSquare(index) {
  return checkersBoardElement.children[index];
}

function setPiece(index, piece) {
  boardState[index] = piece;
  const square = getSquare(index);
  square.innerHTML = '';
  square.classList.remove('selected', 'valid');
  if (piece) {
    const pieceEl = document.createElement('div');
    pieceEl.className = `checkers-piece ${piece.color}${piece.king ? ' king' : ''}`;
    pieceEl.dataset.king = piece.king ? 'K' : '';
    square.appendChild(pieceEl);
  }
}

function initializePieces() {
  for (let index = 0; index < 24; index += 1) {
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    if ((row + col) % 2 !== 0) {
      setPiece(index, { color: BLACK, king: false });
    }
  }

  for (let index = 40; index < 64; index += 1) {
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    if ((row + col) % 2 !== 0) {
      setPiece(index, { color: RED, king: false });
    }
  }
}

function updateStatus(message) {
  checkersStatus.textContent = message;
}

function resetSelection() {
  selectedIndex = null;
  Array.from(checkersBoardElement.children).forEach(square => {
    square.classList.remove('selected', 'valid');
  });
}

function getPiece(index, state = boardState) {
  return state[index];
}

function isInBounds(index) {
  return index >= 0 && index < 64;
}

function getValidMoves(index, state = boardState) {
  const piece = getPiece(index, state);
  if (!piece) return [];
  const directions = piece.king ? DIRECTIONS.king : DIRECTIONS[piece.color];
  const moves = [];

  directions.forEach(direction => {
    const target = index + direction;
    if (!isInBounds(target)) return;
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    const targetRow = Math.floor(target / BOARD_SIZE);
    const targetCol = target % BOARD_SIZE;
    if (Math.abs(targetRow - row) !== 1 || Math.abs(targetCol - col) !== 1) return;
    if (getPiece(target, state) === EMPTY && ((targetRow + targetCol) % 2 !== 0)) {
      moves.push({ type: 'move', target });
    }

    const jumpTarget = target + direction;
    if (!isInBounds(jumpTarget)) return;
    const targetPiece = getPiece(target, state);
    if (targetPiece && targetPiece.color !== piece.color && getPiece(jumpTarget, state) === EMPTY) {
      const jumpRow = Math.floor(jumpTarget / BOARD_SIZE);
      const jumpCol = jumpTarget % BOARD_SIZE;
      if (Math.abs(jumpRow - row) === 2 && Math.abs(jumpCol - col) === 2) {
        moves.push({ type: 'jump', target: jumpTarget, remove: target });
      }
    }
  });

  return moves;
}

function highlightMoves(moves) {
  moves.forEach((move) => {
    const square = getSquare(move.target);
    square.classList.add('valid');
  });
}

function switchPlayer() {
  currentPlayer = currentPlayer === RED ? BLACK : RED;
  updateStatus(`${playerNames[currentPlayer]}'s turn`);
}

function formatSquare(index) {
  const row = Math.floor(index / BOARD_SIZE);
  const col = index % BOARD_SIZE;
  const file = String.fromCharCode(65 + col);
  const rank = 8 - row;
  return `${file}${rank}`;
}

function clearLastMoveHighlight() {
  if (lastMoveFrom !== null) {
    const square = getSquare(lastMoveFrom);
    if (square) square.classList.remove('last-move-from');
  }
  if (lastMoveTo !== null) {
    const square = getSquare(lastMoveTo);
    if (square) square.classList.remove('last-move-to');
  }
}

function updateMoveTracker(from, to, color) {
  if (!checkersMoveTracker) return;
  checkersMoveTracker.textContent = `${playerNames[color]} moved from ${formatSquare(from)} to ${formatSquare(to)}`;
  checkersMoveTracker.classList.remove('hidden');
}

function setLastMove(from, to, color) {
  clearLastMoveHighlight();
  lastMoveFrom = from;
  lastMoveTo = to;
  const fromSquare = getSquare(from);
  const toSquare = getSquare(to);
  if (fromSquare) fromSquare.classList.add('last-move-from');
  if (toSquare) toSquare.classList.add('last-move-to');
  updateMoveTracker(from, to, color);
}

function crownPiece(index) {
  const piece = getPiece(index);
  if (!piece) return;
  const row = Math.floor(index / BOARD_SIZE);
  if ((piece.color === RED && row === 0) || (piece.color === BLACK && row === 7)) {
    piece.king = true;
    setPiece(index, piece);
  }
}

function applyMove(index, move) {
  const piece = getPiece(selectedIndex);
  const wasKing = piece.king;
  setLastMove(selectedIndex, move.target, piece.color);
  setPiece(selectedIndex, EMPTY);
  setPiece(move.target, piece);
  if (move.type === 'jump') {
    setPiece(move.remove, EMPTY);
  }
  crownPiece(move.target);
  resetSelection();

  // A piece must continue capturing with the same turn when another jump exists.
  // In standard checkers, reaching the king row ends the turn even if crowned.
  const wasCrowned = !wasKing && piece.king;
  const followUpJumps = move.type === 'jump' && !wasCrowned
    ? getValidMoves(move.target).filter((nextMove) => nextMove.type === 'jump')
    : [];

  if (followUpJumps.length) {
    selectedIndex = move.target;
    forcedJumpIndex = move.target;
    getSquare(move.target).classList.add('selected');
    highlightMoves(followUpJumps);
    updateStatus(`${playerNames[piece.color]} must continue jumping`);
    return true;
  }

  forcedJumpIndex = null;
  switchPlayer();
  if (!playerHasMoves()) {
    handleEndGame(currentPlayer === RED ? BLACK : RED);
  }
  return false;
}

function handleSquareClick(index) {
  if (!gameActive) return;

  const piece = getPiece(index);
  if (selectedIndex === null) {
    if (piece && piece.color === currentPlayer) {
      selectedIndex = index;
      getSquare(index).classList.add('selected');
      highlightMoves(getValidMoves(index));
    }
    return;
  }

  const moves = getValidMoves(selectedIndex);
  const chosenMove = moves.find(move => move.target === index);
  if (chosenMove) {
    applyMove(index, chosenMove);
    if (gameMode === 'single' && gameActive && currentPlayer === BLACK) {
      performBotMove();
    }
    return;
  }

  if (forcedJumpIndex !== null) return;

  resetSelection();
  if (!playerHasMoves()) {
    handleEndGame(currentPlayer === RED ? BLACK : RED);
    return;
  }

  if (piece && piece.color === currentPlayer) {
    selectedIndex = index;
    getSquare(index).classList.add('selected');
    highlightMoves(getValidMoves(index));
  }
}

function getAllMoves(color, state = boardState) {
  const candidates = [];
  state.forEach((piece, index) => {
    if (piece && piece.color === color) {
      const moves = getValidMoves(index, state);
      if (moves.length) {
        candidates.push({ index, moves });
      }
    }
  });
  return candidates;
}

function playerHasMoves() {
  return getAllMoves(currentPlayer).length > 0;
}

function performBotMove() {
  if (botTimeout) {
    clearTimeout(botTimeout);
  }

  botTimeout = setTimeout(() => {
    const moves = forcedJumpIndex !== null
      ? [{ index: forcedJumpIndex, moves: getValidMoves(forcedJumpIndex).filter((move) => move.type === 'jump') }]
      : getAllMoves(BLACK);
    if (!moves.length) {
      handleEndGame(currentPlayer === RED ? BLACK : RED);
      return;
    }

    const choice = chooseCheckersBotMove(moves);
    selectedIndex = choice.index;
    const move = choice.move;
    const continuesJump = applyMove(choice.index, move);
    if (continuesJump && gameActive && currentPlayer === BLACK) {
      performBotMove();
    }
  }, BOT_DELAY);
}

function simulateCheckersMove(state, from, move) {
  const nextState = state.map((piece) => piece ? { ...piece } : EMPTY);
  const piece = nextState[from];
  nextState[from] = EMPTY;
  nextState[move.target] = piece;
  if (move.type === 'jump') nextState[move.remove] = EMPTY;

  const row = Math.floor(move.target / BOARD_SIZE);
  if ((piece.color === RED && row === 0) || (piece.color === BLACK && row === 7)) {
    piece.king = true;
  }

  const wasCrowned = !state[from].king && piece.king;
  const followUpJumps = move.type === 'jump' && !wasCrowned
    ? getValidMoves(move.target, nextState).filter((nextMove) => nextMove.type === 'jump')
    : [];
  return { state: nextState, forcedIndex: followUpJumps.length ? move.target : null };
}

function evaluateCheckersState(state) {
  let score = 0;
  state.forEach((piece, index) => {
    if (!piece) return;
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    const advancement = piece.color === BLACK ? row : BOARD_SIZE - 1 - row;
    const value = 100 + (piece.king ? 50 : 0) + advancement * 4
      + (col >= 2 && col <= 5 ? 3 : 0);
    score += piece.color === BLACK ? value : -value;
  });
  return score;
}

function searchCheckers(state, color, depth, alpha, beta, forcedIndex = null) {
  if (depth <= 0) return evaluateCheckersState(state);

  const moves = forcedIndex !== null
    ? [{ index: forcedIndex, moves: getValidMoves(forcedIndex, state).filter((move) => move.type === 'jump') }]
    : getAllMoves(color, state);
  const availableMoves = moves.flatMap(({ index, moves: pieceMoves }) => (
    pieceMoves.map((move) => ({ index, move }))
  )).sort((a, b) => Number(b.move.type === 'jump') - Number(a.move.type === 'jump'));

  if (!availableMoves.length) return color === BLACK ? -100000 : 100000;

  const maximizing = color === BLACK;
  let bestScore = maximizing ? -Infinity : Infinity;
  for (const { index, move } of availableMoves) {
    const result = simulateCheckersMove(state, index, move);
    const nextColor = result.forcedIndex === null
      ? (color === BLACK ? RED : BLACK)
      : color;
    const nextDepth = result.forcedIndex === null ? depth - 1 : depth;
    const score = searchCheckers(result.state, nextColor, nextDepth, alpha, beta, result.forcedIndex);
    bestScore = maximizing ? Math.max(bestScore, score) : Math.min(bestScore, score);
    if (maximizing) alpha = Math.max(alpha, bestScore);
    else beta = Math.min(beta, bestScore);
    if (alpha >= beta) break;
  }
  return bestScore;
}

function chooseCheckersBotMove(moves) {
  const allMoves = moves.flatMap(({ index, moves: pieceMoves }) => (
    pieceMoves.map((move) => ({ index, move }))
  ));
  const depth = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 4;
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const candidate of allMoves) {
    const result = simulateCheckersMove(boardState, candidate.index, candidate.move);
    const nextColor = result.forcedIndex === null ? RED : BLACK;
    const nextDepth = result.forcedIndex === null ? depth - 1 : depth;
    const score = searchCheckers(result.state, nextColor, nextDepth, -Infinity, Infinity, result.forcedIndex);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [candidate];
    } else if (score === bestScore) {
      bestMoves.push(candidate);
    }
  }

  if (difficulty === 'easy' && Math.random() < 0.25) {
    return allMoves[Math.floor(Math.random() * allMoves.length)];
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? allMoves[0];
}

function handleEndGame(winner) {
  gameActive = false;
  checkersGameActions.classList.remove('hidden');
  if (winner) {
    updateStatus(`${playerNames[winner]} wins!`);
    window.showGameWinner(checkersBoardElement, `${playerNames[winner]} won!`);
  } else {
    updateStatus("It's a draw!");
  }
}

function resetGame() {
  window.clearGameWinner();
  gameActive = true;
  currentPlayer = RED;
  selectedIndex = null;
  forcedJumpIndex = null;
  lastMoveFrom = null;
  lastMoveTo = null;
  createBoard();
  initializePieces();
  resetSelection();
  clearLastMoveHighlight();
  if (checkersMoveTracker) {
    checkersMoveTracker.textContent = '';
    checkersMoveTracker.classList.add('hidden');
  }
  updateStatus(`${playerNames.red}'s turn`);
  checkersGameActions.classList.add('hidden');
}

function updateModeUI() {
  checkersPlayerTwoInput.setCustomValidity('');
  if (gameMode === 'single') {
    checkersPlayerTwoGroup.classList.add('hidden');
    checkersPlayerTwoInput.required = false;
    checkersDifficultyGroup.classList.remove('hidden');
  } else {
    checkersPlayerTwoGroup.classList.remove('hidden');
    checkersPlayerTwoInput.required = true;
    checkersDifficultyGroup.classList.add('hidden');
  }
  checkersPlayerOneInput.required = true;
}

function startMatch() {
  const redName = sanitizePlayerName(checkersPlayerOneInput.value);
  const blackName = sanitizePlayerName(checkersPlayerTwoInput.value);
  checkersPlayerOneInput.value = redName;
  checkersPlayerTwoInput.value = blackName;
  if (!redName) {
    checkersPlayerOneInput.setCustomValidity('Enter Player 1 name to start.');
    checkersPlayerOneInput.reportValidity();
    checkersPlayerOneInput.focus();
    return;
  }
  if (gameMode === 'multiplayer' && !blackName) {
    checkersPlayerTwoInput.setCustomValidity('Enter Player 2 name to start.');
    checkersPlayerTwoInput.reportValidity();
    checkersPlayerTwoInput.focus();
    return;
  }
  checkersPlayerOneInput.setCustomValidity('');
  checkersPlayerTwoInput.setCustomValidity('');
  const opponentName = gameMode === 'single' ? 'Bot' : blackName;
  playerNames = { red: redName, black: opponentName };
  checkersSetupPanel.classList.add('hidden');
  checkersGameArea.classList.remove('hidden');
  checkersGameActions.classList.add('hidden');
  resetGame();
  checkersBoardElement.querySelector('.checkers-square.dark')?.focus();
}

function stopCheckers() {
  gameActive = false;
}

function init() {
  checkersModeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      gameMode = btn.dataset.checkersMode;
      checkersModeButtons.forEach((b) => b.classList.toggle('active', b === btn));
      updateModeUI();
    });
  });

  checkersDifficultyButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.checkersDifficulty;
      checkersDifficultyButtons.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  checkersSetupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    startMatch();
  });

  [checkersPlayerOneInput, checkersPlayerTwoInput].forEach((input) => {
    input.addEventListener('input', () => input.setCustomValidity(''));
    const startOnEnter = (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (!checkersSetupPanel.classList.contains('hidden')) startMatch();
      }
    };
    input.addEventListener('keydown', startOnEnter);
  });

  checkersPlayAgainBtn.addEventListener('click', resetGame);
  checkersMainMenuBtn.addEventListener('click', () => { window.location.href = 'menu.html'; });

  updateModeUI();
}

init();
window.stopCheckers = stopCheckers;
})();