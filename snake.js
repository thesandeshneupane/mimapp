(() => {
  const BOARD_SIZE = 18;
  const SPEEDS = { easy: 180, normal: 130, hard: 90 };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const MOVEMENT = {
    up: [-1, 0],
    down: [1, 0],
    left: [0, -1],
    right: [0, 1]
  };

  const setupPanel = document.getElementById('snakeSetup');
  const setupForm = document.getElementById('snakeSetupForm');
  const playerNameInput = document.getElementById('snakePlayerName');
  const gamePanel = document.getElementById('snakeGame');
  const boardElement = document.getElementById('snakeBoard');
  const statusElement = document.getElementById('snakeStatus');
  const playerDisplay = document.getElementById('snakePlayerDisplay');
  const scoreElement = document.getElementById('snakeScore');
  const timeElement = document.getElementById('snakeTime');
  const pauseButton = document.getElementById('snakePause');
  const resultElement = document.getElementById('snakeResult');
  const resultTitleElement = document.getElementById('snakeResultTitle');
  const resultSummaryElement = document.getElementById('snakeResultSummary');
  const speedButtons = document.querySelectorAll('[data-snake-speed]');
  const directionButtons = document.querySelectorAll('[data-snake-direction]');

  const state = {
    speed: 'easy',
    playerName: '',
    snake: [],
    direction: 'right',
    nextDirection: null,
    food: -1,
    bonusFood: -1,
    foodsEaten: 0,
    score: 0,
    elapsedSeconds: 0,
    running: false,
    paused: false,
    tickTimer: null,
    clockTimer: null,
    bonusTimer: null,
    bonusExpiresAt: 0,
    bonusRemainingMs: 0,
    cells: []
  };

  function sanitizePlayerName(value) {
    return String(value || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function formatTime(seconds) {
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function stopLoops() {
    if (state.tickTimer !== null) {
      clearInterval(state.tickTimer);
      state.tickTimer = null;
    }
    if (state.clockTimer !== null) {
      clearInterval(state.clockTimer);
      state.clockTimer = null;
    }
  }

  function startLoops() {
    if (!state.running || state.paused) return;
    state.tickTimer = setInterval(tick, SPEEDS[state.speed]);
    state.clockTimer = setInterval(() => {
      state.elapsedSeconds += 1;
      timeElement.textContent = formatTime(state.elapsedSeconds);
    }, 1000);
  }

  function setStatus(message) {
    statusElement.textContent = message;
  }

  function spawnFood(excludedCells = []) {
    const occupied = new Set([...state.snake, ...excludedCells]);
    const freeCells = [];
    for (let index = 0; index < BOARD_SIZE * BOARD_SIZE; index += 1) {
      if (!occupied.has(index)) freeCells.push(index);
    }
    if (!freeCells.length) return -1;
    return freeCells[Math.floor(Math.random() * freeCells.length)];
  }

  function clearBonusFood() {
    if (state.bonusTimer !== null) {
      clearTimeout(state.bonusTimer);
      state.bonusTimer = null;
    }
    state.bonusFood = -1;
    state.bonusExpiresAt = 0;
    state.bonusRemainingMs = 0;
  }

  function expireBonusFood() {
    state.bonusFood = -1;
    state.bonusTimer = null;
    state.bonusExpiresAt = 0;
    state.bonusRemainingMs = 0;
    renderBoard();
    if (state.running && !state.paused) {
      setStatus(`${state.playerName}, guide the snake to the food.`);
    }
  }

  function scheduleBonusExpiry() {
    if (!state.running || state.paused || state.bonusFood === -1 || state.bonusTimer !== null) return;
    state.bonusExpiresAt = Date.now() + state.bonusRemainingMs;
    state.bonusTimer = setTimeout(expireBonusFood, state.bonusRemainingMs);
  }

  function pauseBonusExpiry() {
    if (state.bonusTimer === null) return;
    clearTimeout(state.bonusTimer);
    state.bonusTimer = null;
    state.bonusRemainingMs = Math.max(0, state.bonusExpiresAt - Date.now());
    state.bonusExpiresAt = 0;
  }

  function spawnBonusFood() {
    clearBonusFood();
    state.bonusFood = spawnFood([state.food]);
    if (state.bonusFood === -1) return;

    setStatus('Bonus food! Eat it within 3 seconds for 50 points.');
    state.bonusRemainingMs = 3000;
    scheduleBonusExpiry();
  }

  function renderBoard() {
    state.cells.forEach((cell, index) => {
      cell.className = 'snake-cell';
      if (index === state.food) cell.classList.add('snake-food');
      if (index === state.bonusFood) cell.classList.add('snake-bonus-food');
    });
    state.snake.forEach((index, segment) => {
      state.cells[index].classList.add(segment === 0 ? 'snake-head' : 'snake-body');
    });
    scoreElement.textContent = String(state.score);
    timeElement.textContent = formatTime(state.elapsedSeconds);
  }

  function finishGame(won) {
    stopLoops();
    clearBonusFood();
    state.running = false;
    state.paused = false;
    renderBoard();
    pauseButton.disabled = true;
    resultElement.classList.remove('hidden');
    if (won) {
      resultTitleElement.textContent = `${state.playerName} filled the board!`;
      setStatus('Incredible! You filled the whole board.');
      window.showGameWinner(boardElement, 'You won!');
    } else {
      resultTitleElement.textContent = `${state.playerName}, game over!`;
      setStatus('Game over. Start a new game and beat your score.');
    }
    resultSummaryElement.textContent = `Final score: ${state.score} · Time: ${formatTime(state.elapsedSeconds)}`;
  }

  function tick() {
    if (!state.running || state.paused) return;
    if (state.nextDirection) {
      state.direction = state.nextDirection;
      state.nextDirection = null;
    }

    const [rowChange, columnChange] = MOVEMENT[state.direction];
    const head = state.snake[0];
    const nextRow = Math.floor(head / BOARD_SIZE) + rowChange;
    const nextColumn = head % BOARD_SIZE + columnChange;
    if (nextRow < 0 || nextRow >= BOARD_SIZE || nextColumn < 0 || nextColumn >= BOARD_SIZE) {
      finishGame(false);
      return;
    }

    const nextHead = nextRow * BOARD_SIZE + nextColumn;
    const isEatingFood = nextHead === state.food;
    const isEatingBonus = nextHead === state.bonusFood;
    const isEating = isEatingFood || isEatingBonus;
    const collisionBody = isEating ? state.snake : state.snake.slice(0, -1);
    if (collisionBody.includes(nextHead)) {
      finishGame(false);
      return;
    }

    state.snake.unshift(nextHead);
    if (isEatingFood) {
      state.score += 10;
      state.food = spawnFood([state.bonusFood]);
      if (state.food === -1) {
        renderBoard();
        finishGame(true);
        return;
      }
      state.foodsEaten += 1;
      if (state.foodsEaten % 5 === 0) spawnBonusFood();
    } else if (isEatingBonus) {
      state.score += 50;
      clearBonusFood();
      setStatus('Bonus collected! +50 points.');
    } else {
      state.snake.pop();
    }
    renderBoard();
  }

  function setDirection(direction) {
    if (!state.running || state.paused || OPPOSITE[state.direction] === direction || direction === state.direction) return;
    state.nextDirection = direction;
  }

  function startGame() {
    window.clearGameWinner();
    stopLoops();
    clearBonusFood();
    state.snake = [9 * BOARD_SIZE + 9, 9 * BOARD_SIZE + 8, 9 * BOARD_SIZE + 7];
    state.direction = 'right';
    state.nextDirection = null;
    state.foodsEaten = 0;
    state.score = 0;
    state.elapsedSeconds = 0;
    state.running = true;
    state.paused = false;
    state.food = spawnFood();
    state.cells = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, () => {
      const cell = document.createElement('span');
      cell.className = 'snake-cell';
      return cell;
    });
    boardElement.replaceChildren(...state.cells);
    playerDisplay.textContent = state.playerName;
    pauseButton.disabled = false;
    pauseButton.textContent = 'Pause';
    resultElement.classList.add('hidden');
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    setStatus(`${state.playerName}, guide the snake to the food.`);
    renderBoard();
    startLoops();
  }

  function handleSetupSubmit(event) {
    event.preventDefault();
    const playerName = sanitizePlayerName(playerNameInput.value);
    if (!playerName) {
      playerNameInput.setCustomValidity('Enter a player name.');
      playerNameInput.reportValidity();
      return;
    }
    playerNameInput.setCustomValidity('');
    playerNameInput.value = playerName;
    state.playerName = playerName;
    startGame();
  }

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    if (state.paused) {
      stopLoops();
      pauseBonusExpiry();
      pauseButton.textContent = 'Resume';
      setStatus('Paused. Press Resume or Space to continue.');
    } else {
      pauseButton.textContent = 'Pause';
      setStatus(`${state.playerName}, guide the snake to the food.`);
      scheduleBonusExpiry();
      startLoops();
    }
  }

  setupForm.addEventListener('submit', handleSetupSubmit);
  playerNameInput.addEventListener('input', () => playerNameInput.setCustomValidity(''));

  speedButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.speed = button.dataset.snakeSpeed;
      speedButtons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('active', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
    });
  });

  directionButtons.forEach((button) => {
    button.addEventListener('click', () => setDirection(button.dataset.snakeDirection));
  });

  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    const keyDirections = {
      ArrowUp: 'up', w: 'up', W: 'up',
      ArrowDown: 'down', s: 'down', S: 'down',
      ArrowLeft: 'left', a: 'left', A: 'left',
      ArrowRight: 'right', d: 'right', D: 'right'
    };
    const direction = keyDirections[event.key];
    if (direction && state.running) {
      event.preventDefault();
      setDirection(direction);
    } else if (event.code === 'Space' && state.running) {
      event.preventDefault();
      togglePause();
    }
  });

  pauseButton.addEventListener('click', togglePause);
  document.getElementById('snakeNewGame').addEventListener('click', startGame);
  document.getElementById('snakeChangeSetup').addEventListener('click', () => {
    stopLoops();
    clearBonusFood();
    state.running = false;
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });
})();
