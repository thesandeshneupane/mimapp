const menuSection = document.getElementById('mainMenu');
const ticTacToeSection = document.getElementById('ticTacToeSection');
const pongSection = document.getElementById('pongSection');

const board = document.getElementById('board');
const status = document.getElementById('status');
const playAgainBtn = document.getElementById('playAgainBtn');
const mainMenuBtn = document.getElementById('mainMenuBtn');
const gameActions = document.getElementById('gameActions');
const modeButtons = document.querySelectorAll('.mode-btn');
const difficultyButtons = document.querySelectorAll('.difficulty-btn');
const cells = document.querySelectorAll('.cell');
const setupPanel = document.getElementById('setupPanel');
const gameArea = document.getElementById('gameArea');
const setupForm = document.getElementById('setupForm');
const winningLine = document.createElement('div');
winningLine.className = 'winning-line';
board.appendChild(winningLine);
const playerOneInput = document.getElementById('playerOneName');
const playerTwoInput = document.getElementById('playerTwoName');
const playerTwoGroup = document.getElementById('playerTwoGroup');
const difficultyGroup = document.getElementById('difficultyGroup');

const menuButtons = document.querySelectorAll('[data-game]');
const backButtons = document.querySelectorAll('[data-screen]');

const pongCanvas = document.getElementById('pongCanvas');
const pongScore = document.getElementById('pongScore');
const pongStatus = document.getElementById('pongStatus');
const pongLeftLabel = document.getElementById('pongLeftLabel');
const pongRightLabel = document.getElementById('pongRightLabel');
const pongSetup = document.getElementById('pongSetup');
const pongStartBtn = document.getElementById('pongStartBtn');
const pongModeButtons = document.querySelectorAll('[data-pong-mode]');
const pongDifficultyButtons = document.querySelectorAll('[data-pong-difficulty]');
const pongPlayerInputs = document.getElementById('pongPlayerInputs');
const pongDifficultyGroup = document.getElementById('pongDifficultyGroup');
const pongPlayerOneName = document.getElementById('pongPlayerOneName');
const pongPlayerTwoName = document.getElementById('pongPlayerTwoName');
const pongEndActions = document.getElementById('pongEndActions');
const pongRestartBtn = document.getElementById('pongRestartBtn');
const pongContext = pongCanvas.getContext('2d');

let currentPlayer = 'X';
let gameActive = false;
let gameMode = 'multiplayer';
let difficulty = 'easy';
let gameState = Array(9).fill('');
let botThinking = false;
let playerNames = {
  X: 'Player X',
  O: 'Player O'
};
let nextStartingPlayer = 'X';

let pongAnimationId = null;
let pongRunning = false;
let pongMode = 'single';
let pongDifficulty = 'easy';
const PONG_WINNING_SCORE = 3;
let leftPaddleY = 200;
let rightPaddleY = 200;
let ballX = 450;
let ballY = 250;
let ballSpeedX = 3;
let ballSpeedY = 2;
let leftScore = 0;
let rightScore = 0;
let speedBoostTimer = 0;
let pongPlayerOne = 'Player 1';
let pongPlayerTwo = 'Player 2';

const winningCombinations = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6]
];

function showScreen(screen) {
  menuSection.classList.toggle('hidden', screen !== 'menu');
  ticTacToeSection.classList.toggle('hidden', screen !== 'tic-tac-toe');
  pongSection.classList.toggle('hidden', screen !== 'pong');

  if (screen !== 'pong') {
    stopPong();
  }

  if (screen === 'pong') {
    pongEndActions.classList.add('hidden');
  }

  if (screen === 'menu') {
    setupPanel.classList.remove('hidden');
    gameArea.classList.add('hidden');
    gameActions.classList.add('hidden');
  }
}

function updateStatus(message) {
  status.textContent = message;
}

function updatePongLabels() {
  if (pongMode === 'multiplayer') {
    pongLeftLabel.textContent = pongPlayerOne;
    pongRightLabel.textContent = pongPlayerTwo;
  } else {
    pongLeftLabel.textContent = pongPlayerOne || 'You';
    pongRightLabel.textContent = 'CPU';
  }
}

function getLabel(player) {
  if (player === 'X') {
    return playerNames.X;
  }

  if (gameMode === 'single') {
    return 'Bot';
  }

  return playerNames.O;
}

function updateTurnStatus() {
  if (!gameActive) {
    return;
  }

  updateStatus(`${getLabel(currentPlayer)}'s turn`);
}

function isBoardFull() {
  return gameState.every((cell) => cell !== '');
}

function checkWinner() {
  return checkWinnerForState(gameState);
}

function applyMove(index, player) {
  gameState[index] = player;
  const cell = cells[index];
  cell.textContent = player;
  cell.classList.add(player.toLowerCase());
}

function getWinningCombo(state) {
  for (const combo of winningCombinations) {
    const [a, b, c] = combo;
    if (state[a] && state[a] === state[b] && state[a] === state[c]) {
      return combo;
    }
  }
  return null;
}

function checkWinnerForState(state) {
  const combo = getWinningCombo(state);
  return combo ? state[combo[0]] : null;
}

function showWinningLine(combo) {
  if (!combo) {
    winningLine.classList.remove('visible');
    board.querySelectorAll('.cell.win').forEach((cell) => cell.classList.remove('win'));
    return;
  }

  const boardRect = board.getBoundingClientRect();
  const startCell = cells[combo[0]].getBoundingClientRect();
  const endCell = cells[combo[2]].getBoundingClientRect();
  const startX = startCell.left + startCell.width / 2 - boardRect.left;
  const startY = startCell.top + startCell.height / 2 - boardRect.top;
  const endX = endCell.left + endCell.width / 2 - boardRect.left;
  const endY = endCell.top + endCell.height / 2 - boardRect.top;
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const length = Math.hypot(deltaX, deltaY);
  const angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);

  board.querySelectorAll('.cell.win').forEach((cell) => cell.classList.remove('win'));
  combo.forEach((index) => {
    cells[index].classList.add('win');
  });

  winningLine.style.width = '0px';
  winningLine.style.left = `${startX}px`;
  winningLine.style.top = `${startY - 3}px`;
  winningLine.style.transform = `rotate(${angle}deg)`;
  winningLine.classList.add('visible');

  requestAnimationFrame(() => {
    winningLine.style.width = `${length}px`;
  });
}

function handleEndGame(winner) {
  gameActive = false;
  gameActions.classList.remove('hidden');

  if (winner) {
    updateStatus(`${getLabel(winner)} wins!`);
    const winningCombo = getWinningCombo(gameState);
    showWinningLine(winningCombo);
  } else {
    updateStatus("It's a draw!");
    showWinningLine(null);
  }
}

function switchPlayer() {
  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
  updateTurnStatus();
}

function getEmptyIndices(state) {
  return state.reduce((acc, value, index) => {
    if (value === '') {
      acc.push(index);
    }
    return acc;
  }, []);
}

function getWinningMove(state, player) {
  for (const combo of winningCombinations) {
    const values = combo.map((index) => state[index]);
    const emptyIndex = combo.find((index) => state[index] === '');

    if (
      emptyIndex !== undefined &&
      values.filter((value) => value === player).length === 2 &&
      values.filter((value) => value !== player && value !== '').length === 0
    ) {
      return emptyIndex;
    }
  }

  return null;
}

function getRandomMove(state) {
  const availableMoves = getEmptyIndices(state);
  return availableMoves[Math.floor(Math.random() * availableMoves.length)];
}

function minimax(state, depth, maximizing) {
  const winner = checkWinnerForState(state);

  if (winner === 'O') {
    return 100 - depth;
  }

  if (winner === 'X') {
    return depth - 100;
  }

  if (isBoardFull()) {
    return 0;
  }

  const availableMoves = getEmptyIndices(state);

  if (maximizing) {
    let bestScore = -Infinity;
    for (const move of availableMoves) {
      state[move] = 'O';
      bestScore = Math.max(bestScore, minimax(state, depth + 1, false));
      state[move] = '';
    }
    return bestScore;
  }

  let bestScore = Infinity;
  for (const move of availableMoves) {
    state[move] = 'X';
    bestScore = Math.min(bestScore, minimax(state, depth + 1, true));
    state[move] = '';
  }
  return bestScore;
}

function findBestMove() {
  const immediateWin = getWinningMove(gameState, 'O');
  if (immediateWin !== null) {
    return immediateWin;
  }

  const blockOpponent = getWinningMove(gameState, 'X');
  if (blockOpponent !== null) {
    return blockOpponent;
  }

  if (difficulty === 'easy') {
    return getRandomMove(gameState);
  }

  if (difficulty === 'medium') {
    const randomChance = Math.random();
    if (randomChance < 0.5) {
      return getRandomMove(gameState);
    }
  }

  const priorityMoves = [4, 0, 2, 6, 8, 1, 3, 5, 7];
  for (const move of priorityMoves) {
    if (gameState[move] === '') {
      return move;
    }
  }

  let bestScore = -Infinity;
  let bestMove = null;
  for (const move of getEmptyIndices(gameState)) {
    gameState[move] = 'O';
    const score = minimax(gameState, 0, false);
    gameState[move] = '';

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

function botMove() {
  if (!gameActive || gameMode !== 'single' || currentPlayer !== 'O') {
    return;
  }

  botThinking = true;
  updateStatus('Bot is thinking...');

  setTimeout(() => {
    const bestMove = findBestMove();
    botThinking = false;

    if (bestMove === null) {
      handleEndGame(null);
      return;
    }

    applyMove(bestMove, 'O');

    const winner = checkWinner();
    if (winner) {
      handleEndGame(winner);
      return;
    }

    if (isBoardFull()) {
      handleEndGame(null);
      return;
    }

    currentPlayer = 'X';
    updateTurnStatus();
  }, 250);
}

function handleCellClick(event) {
  const clickedCell = event.target;
  const index = Number(clickedCell.dataset.index);

  if (!gameActive || gameState[index] || botThinking) {
    return;
  }

  if (gameMode === 'single' && currentPlayer === 'O') {
    return;
  }

  applyMove(index, currentPlayer);

  const winner = checkWinner();
  if (winner) {
    handleEndGame(winner);
    return;
  }

  if (isBoardFull()) {
    handleEndGame(null);
    return;
  }

  switchPlayer();

  if (gameMode === 'single' && currentPlayer === 'O') {
    botMove();
  }
}

function resetGame() {
  currentPlayer = gameMode === 'multiplayer' ? nextStartingPlayer : 'X';
  gameActive = true;
  gameState = Array(9).fill('');
  botThinking = false;
  gameActions.classList.add('hidden');

  cells.forEach((cell) => {
    cell.textContent = '';
    cell.classList.remove('x', 'o', 'win');
  });
  showWinningLine(null);

  if (gameMode === 'multiplayer') {
    nextStartingPlayer = nextStartingPlayer === 'X' ? 'O' : 'X';
  }

  updateTurnStatus();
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

function startMatch() {
  const playerOneName = playerOneInput.value.trim();
  const playerTwoName = playerTwoInput.value.trim();

  playerNames = {
    X: playerOneName || 'Player X',
    O: gameMode === 'single' ? 'Bot' : (playerTwoName || 'Player O')
  };

  setupPanel.classList.add('hidden');
  gameArea.classList.remove('hidden');
  gameActions.classList.add('hidden');

  resetGame();
}

function returnToMainMenu() {
  setupPanel.classList.remove('hidden');
  gameArea.classList.add('hidden');
  gameActions.classList.add('hidden');
  showScreen('menu');
}

function drawPongField() {
  pongContext.clearRect(0, 0, pongCanvas.width, pongCanvas.height);
  pongContext.fillStyle = '#020617';
  pongContext.fillRect(0, 0, pongCanvas.width, pongCanvas.height);

  pongContext.strokeStyle = '#38bdf8';
  pongContext.lineWidth = 2;
  pongContext.setLineDash([10, 10]);
  pongContext.beginPath();
  pongContext.moveTo(pongCanvas.width / 2, 0);
  pongContext.lineTo(pongCanvas.width / 2, pongCanvas.height);
  pongContext.stroke();
  pongContext.setLineDash([]);

  pongContext.fillStyle = '#e2e8f0';
  pongContext.fillRect(15, leftPaddleY, 12, 90);
  pongContext.fillRect(pongCanvas.width - 27, rightPaddleY, 12, 90);

  pongContext.beginPath();
  pongContext.arc(ballX, ballY, 8, 0, Math.PI * 2);
  pongContext.fillStyle = '#f8fafc';
  pongContext.fill();
}

function resetBall() {
  ballX = pongCanvas.width / 2;
  ballY = pongCanvas.height / 2;
  ballSpeedX = Math.random() > 0.5 ? 3 : -3;
  ballSpeedY = Math.random() > 0.5 ? 2 : -2;
  speedBoostTimer = 0;
}

function updatePongScore() {
  pongScore.textContent = `${leftScore} : ${rightScore}`;
}

function setPongStatus(message) {
  pongStatus.textContent = message;
}

function stopPong() {
  if (pongAnimationId) {
    cancelAnimationFrame(pongAnimationId);
    pongAnimationId = null;
  }
  pongRunning = false;
}

function endPongIfNeeded() {
  if (leftScore >= PONG_WINNING_SCORE || rightScore >= PONG_WINNING_SCORE) {
    const winner = leftScore > rightScore ? pongLeftLabel.textContent : pongRightLabel.textContent;

    setPongStatus(`${winner} wins the match!`);
    pongEndActions.classList.remove('hidden');
    pongStatus.classList.remove('hidden');
    stopPong();
    return true;
  }
  return false;
}

function startPong() {
  if (pongRunning) {
    return;
  }

  pongPlayerOne = pongPlayerOneName.value.trim() || (pongMode === 'single' ? 'You' : 'Player 1');
  pongPlayerTwo = pongMode === 'single' ? 'CPU' : pongPlayerTwoName.value.trim() || 'Opponent';

  pongSetup.classList.add('hidden');
  pongEndActions.classList.add('hidden');
  pongStatus.classList.remove('hidden');
  updatePongLabels();

  leftPaddleY = 200;
  rightPaddleY = 200;
  leftScore = 0;
  rightScore = 0;
  resetBall();
  updatePongScore();
  setPongStatus('First to 3 points will win');
  pongRunning = true;

  const pongLoop = () => {
    if (!pongRunning) {
      return;
    }


    const paddleHeight = 90;
    const paddleSpeed = 6;

    if (keys.w) {
      leftPaddleY = Math.max(0, leftPaddleY - paddleSpeed);
    }
    if (keys.s) {
      leftPaddleY = Math.min(pongCanvas.height - paddleHeight, leftPaddleY + paddleSpeed);
    }

    if (pongMode === 'multiplayer') {
      if (keys.arrowUp) {
        rightPaddleY = Math.max(0, rightPaddleY - paddleSpeed);
      }
      if (keys.arrowDown) {
        rightPaddleY = Math.min(pongCanvas.height - paddleHeight, rightPaddleY + paddleSpeed);
      }
    } else {
      const rightTarget = ballY - paddleHeight / 2 + 15;
      const rightDifficulty = pongDifficulty === 'easy' ? 0.04 : pongDifficulty === 'medium' ? 0.08 : 0.12;
      rightPaddleY += (rightTarget - rightPaddleY) * rightDifficulty;
      rightPaddleY = Math.max(0, Math.min(pongCanvas.height - paddleHeight, rightPaddleY));
    }

    ballX += ballSpeedX;
    ballY += ballSpeedY;
    speedBoostTimer += 1;

    if (speedBoostTimer >= 300) {
      speedBoostTimer = 0;
      ballSpeedX = Math.sign(ballSpeedX) * Math.min(9, Math.abs(ballSpeedX) * 1.08);
      ballSpeedY = Math.sign(ballSpeedY) * Math.min(7, Math.abs(ballSpeedY) * 1.08);
    }

    if (ballY <= 8 || ballY >= pongCanvas.height - 8) {
      ballSpeedY *= -1;
    }

    const leftPaddleX = 15;
    const rightPaddleX = pongCanvas.width - 27;

    if (
      ballX <= leftPaddleX + 12 &&
      ballY >= leftPaddleY &&
      ballY <= leftPaddleY + paddleHeight
    ) {
      ballX = leftPaddleX + 12;
      ballSpeedX = Math.abs(ballSpeedX);
      ballSpeedY += (ballY - (leftPaddleY + paddleHeight / 2)) * 0.1;
    }

    if (
      ballX >= rightPaddleX - 8 &&
      ballY >= rightPaddleY &&
      ballY <= rightPaddleY + paddleHeight
    ) {
      ballX = rightPaddleX - 8;
      ballSpeedX = -Math.abs(ballSpeedX);
      ballSpeedY += (ballY - (rightPaddleY + paddleHeight / 2)) * 0.1;
    }

    if (ballX < 0) {
      rightScore += 1;
      updatePongScore();
      setPongStatus(`${pongRightLabel.textContent} scored!`);
      resetBall();
      if (endPongIfNeeded()) {
        return;
      }
    } else if (ballX > pongCanvas.width) {
      leftScore += 1;
      updatePongScore();
      setPongStatus(`${pongLeftLabel.textContent} scored!`);
      resetBall();
      if (endPongIfNeeded()) {
        return;
      }
    }

    drawPongField();
    pongAnimationId = requestAnimationFrame(pongLoop);
  };

  drawPongField();
  pongAnimationId = requestAnimationFrame(pongLoop);
}

const keys = {
  w: false,
  s: false,
  arrowUp: false,
  arrowDown: false
};

window.addEventListener('keydown', (event) => {
  if (event.key === 'w' || event.key === 'W') {
    keys.w = true;
  }
  if (event.key === 's' || event.key === 'S') {
    keys.s = true;
  }
  if (event.key === 'ArrowUp') {
    keys.arrowUp = true;
  }
  if (event.key === 'ArrowDown') {
    keys.arrowDown = true;
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === 'w' || event.key === 'W') {
    keys.w = false;
  }
  if (event.key === 's' || event.key === 'S') {
    keys.s = false;
  }
  if (event.key === 'ArrowUp') {
    keys.arrowUp = false;
  }
  if (event.key === 'ArrowDown') {
    keys.arrowDown = false;
  }
});

board.addEventListener('click', handleCellClick);
playAgainBtn.addEventListener('click', resetGame);
mainMenuBtn.addEventListener('click', returnToMainMenu);

menuButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const selectedGame = button.dataset.game;

    if (selectedGame === 'tic-tac-toe') {
      showScreen('tic-tac-toe');
      setupPanel.classList.remove('hidden');
      gameArea.classList.add('hidden');
      gameActions.classList.add('hidden');
    } else if (selectedGame === 'pong') {
      showScreen('pong');
      updatePongLabels();
      pongSetup.classList.remove('hidden');
      pongStatus.classList.add('hidden');
    }
  });
});

backButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.screen === 'menu') {
      showScreen('menu');
    }
  });
});

pongStartBtn.addEventListener('click', () => {
  startPong();
});

pongRestartBtn.addEventListener('click', () => {
  startPong();
});

pongModeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    pongMode = button.dataset.pongMode;
    pongModeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn === button);
    });
    if (pongMode === 'multiplayer') {
      pongDifficultyGroup.classList.add('hidden');
      pongPlayerTwoGroup.classList.remove('hidden');
    } else {
      pongDifficultyGroup.classList.remove('hidden');
      pongPlayerTwoGroup.classList.add('hidden');
    }
    updatePongLabels();
  });
});

pongDifficultyButtons.forEach((button) => {
  button.addEventListener('click', () => {
    pongDifficulty = button.dataset.pongDifficulty;
    pongDifficultyButtons.forEach((btn) => {
      btn.classList.toggle('active', btn === button);
    });
  });
});

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    gameMode = button.dataset.mode;

    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn === button);
    });

    updateModeUI();
  });
});

difficultyButtons.forEach((button) => {
  button.addEventListener('click', () => {
    difficulty = button.dataset.difficulty;

    difficultyButtons.forEach((btn) => {
      btn.classList.toggle('active', btn === button);
    });
  });
});

setupForm.addEventListener('submit', (event) => {
  event.preventDefault();
  startMatch();
});

updateModeUI();
