(() => {
  const LEVELS = {
    easy: { rows: 9, columns: 9, mines: 10 },
    medium: { rows: 16, columns: 16, mines: 40 },
    hard: { rows: 16, columns: 30, mines: 99 }
  };

  const setupPanel = document.getElementById('minesweeperSetup');
  const setupForm = document.getElementById('minesweeperSetupForm');
  const playerNameInput = document.getElementById('minesweeperPlayerName');
  const gamePanel = document.getElementById('minesweeperGame');
  const boardElement = document.getElementById('minesweeperBoard');
  const statusElement = document.getElementById('minesweeperStatus');
  const remainingElement = document.getElementById('minesweeperRemaining');
  const timeElement = document.getElementById('minesweeperTime');
  const resultElement = document.getElementById('minesweeperResult');
  const resultTitleElement = document.getElementById('minesweeperResultTitle');
  const resultSummaryElement = document.getElementById('minesweeperResultSummary');
  const flagModeButton = document.getElementById('minesweeperFlagMode');
  const levelButtons = document.querySelectorAll('[data-mine-level]');
  const state = {
    level: 'easy',
    config: LEVELS.easy,
    playerName: '',
    cells: [],
    buttons: [],
    started: false,
    gameOver: false,
    flagMode: false,
    revealedSafe: 0,
    elapsedSeconds: 0,
    hitIndex: -1,
    verticalLayout: false,
    clockTimer: null
  };

  function formatTime(seconds) {
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function sanitizePlayerName(value) {
    return String(value || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function getNeighbors(index) {
    const row = Math.floor(index / state.config.columns);
    const column = index % state.config.columns;
    const neighbors = [];
    for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
      for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
        if (rowOffset === 0 && columnOffset === 0) continue;
        const nextRow = row + rowOffset;
        const nextColumn = column + columnOffset;
        if (nextRow >= 0 && nextRow < state.config.rows && nextColumn >= 0 && nextColumn < state.config.columns) {
          neighbors.push(nextRow * state.config.columns + nextColumn);
        }
      }
    }
    return neighbors;
  }

  function getFlagCount() {
    return state.cells.filter((cell) => cell.flagged).length;
  }

  function updateStats() {
    remainingElement.textContent = String(state.config.mines - getFlagCount());
    timeElement.textContent = formatTime(state.elapsedSeconds);
  }

  function getDisplayCoordinates(index) {
    const row = Math.floor(index / state.config.columns);
    const column = index % state.config.columns;
    return state.verticalLayout
      ? { row: column + 1, column: row + 1 }
      : { row: row + 1, column: column + 1 };
  }

  function updateCell(button, cell, index) {
    const { row, column } = getDisplayCoordinates(index);
    button.className = 'minesweeper-cell';
    button.textContent = '';
    button.disabled = state.gameOver || cell.revealed;

    if (state.gameOver && cell.flagged && !cell.mine) {
      button.classList.add('is-wrong-flag');
      button.textContent = '×';
      button.setAttribute('aria-label', `Row ${row}, column ${column}, incorrect flag`);
      return;
    }
    if (state.gameOver && cell.mine) {
      button.classList.add('is-mine');
      if (index === state.hitIndex) button.classList.add('is-hit');
      button.textContent = '✹';
      button.setAttribute('aria-label', `Row ${row}, column ${column}, mine`);
      return;
    }
    if (cell.flagged) {
      button.classList.add('is-flagged');
      button.textContent = '⚑';
      button.setAttribute('aria-label', `Row ${row}, column ${column}, flagged`);
      return;
    }
    if (cell.revealed) {
      button.classList.add('is-revealed');
      if (cell.adjacent > 0) {
        button.textContent = String(cell.adjacent);
        button.dataset.number = String(cell.adjacent);
        button.setAttribute('aria-label', `Row ${row}, column ${column}, ${cell.adjacent} adjacent ${cell.adjacent === 1 ? 'mine' : 'mines'}`);
      } else {
        button.setAttribute('aria-label', `Row ${row}, column ${column}, empty`);
      }
      return;
    }
    button.setAttribute('aria-label', `Row ${row}, column ${column}, hidden`);
  }

  function renderBoard() {
    state.buttons.forEach((button, index) => updateCell(button, state.cells[index], index));
  }

  function updateBoardOrientation() {
    state.verticalLayout = state.level === 'hard'
      && window.matchMedia('(max-width: 600px)').matches;
    boardElement.classList.toggle('is-vertical', state.verticalLayout);
    boardElement.style.setProperty(
      '--mine-columns',
      String(state.verticalLayout ? state.config.rows : state.config.columns)
    );
    state.buttons.forEach((button, index) => {
      if (state.verticalLayout) {
        const row = Math.floor(index / state.config.columns);
        const column = index % state.config.columns;
        button.style.gridColumn = String(row + 1);
        button.style.gridRow = String(column + 1);
      } else {
        button.style.removeProperty('grid-column');
        button.style.removeProperty('grid-row');
      }
    });
    renderBoard();
  }

  function createBoard() {
    const cellCount = state.config.rows * state.config.columns;
    state.cells = Array.from({ length: cellCount }, () => ({
      mine: false,
      adjacent: 0,
      revealed: false,
      flagged: false
    }));
    state.buttons = [];
    boardElement.replaceChildren();
    boardElement.dataset.level = state.level;

    state.cells.forEach((cell, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'minesweeper-cell';
      button.dataset.index = String(index);
      boardElement.appendChild(button);
      state.buttons.push(button);
    });
    updateBoardOrientation();
  }

  function placeMines(safeIndex) {
    const safeCells = new Set([safeIndex, ...getNeighbors(safeIndex)]);
    const candidates = state.cells.map((cell, index) => index).filter((index) => !safeCells.has(index));

    for (let placed = 0; placed < state.config.mines; placed += 1) {
      const candidatePosition = Math.floor(Math.random() * candidates.length);
      const [mineIndex] = candidates.splice(candidatePosition, 1);
      state.cells[mineIndex].mine = true;
    }

    state.cells.forEach((cell, index) => {
      if (cell.mine) return;
      cell.adjacent = getNeighbors(index).filter((neighborIndex) => state.cells[neighborIndex].mine).length;
    });
  }

  function revealSafeRegion(startIndex) {
    const queue = [startIndex];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const index = queue[cursor];
      const cell = state.cells[index];
      if (cell.revealed || cell.flagged || cell.mine) continue;
      cell.revealed = true;
      state.revealedSafe += 1;
      if (cell.adjacent === 0) queue.push(...getNeighbors(index));
    }
  }

  function stopTimer() {
    if (state.clockTimer !== null) {
      clearInterval(state.clockTimer);
      state.clockTimer = null;
    }
  }

  function endGame(won) {
    state.gameOver = true;
    stopTimer();
    if (won) {
      state.cells.forEach((cell) => {
        if (cell.mine) cell.flagged = true;
      });
      resultTitleElement.textContent = `${state.playerName} cleared the minefield!`;
      resultSummaryElement.textContent = `You found every safe square in ${formatTime(state.elapsedSeconds)}.`;
      statusElement.textContent = `${state.playerName} wins! The minefield is clear.`;
      window.showGameWinner(boardElement, 'You won!');
    } else {
      resultTitleElement.textContent = `${state.playerName} hit a mine.`;
      resultSummaryElement.textContent = `You revealed ${state.revealedSafe} safe ${state.revealedSafe === 1 ? 'square' : 'squares'} in ${formatTime(state.elapsedSeconds)}.`;
      statusElement.textContent = `Game over, ${state.playerName}. Start a new game and try again.`;
    }
    resultElement.classList.remove('hidden');
    renderBoard();
    updateStats();
  }

  function revealCell(index) {
    const cell = state.cells[index];
    if (state.gameOver || cell.revealed || cell.flagged) return;

    if (!state.started) {
      placeMines(index);
      state.started = true;
      state.clockTimer = setInterval(() => {
        state.elapsedSeconds += 1;
        timeElement.textContent = formatTime(state.elapsedSeconds);
      }, 1000);
    }

    if (cell.mine) {
      cell.revealed = true;
      state.hitIndex = index;
      endGame(false);
      return;
    }

    revealSafeRegion(index);
    renderBoard();
    updateStats();
    if (state.revealedSafe === state.cells.length - state.config.mines) endGame(true);
  }

  function toggleFlag(index) {
    const cell = state.cells[index];
    if (state.gameOver || cell.revealed) return;
    cell.flagged = !cell.flagged;
    renderBoard();
    updateStats();
  }

  function getBoardCell(event) {
    const button = event.target.closest('.minesweeper-cell');
    if (!button || !boardElement.contains(button)) return null;
    return Number(button.dataset.index);
  }

  function startGame() {
    window.clearGameWinner();
    stopTimer();
    state.config = LEVELS[state.level];
    state.started = false;
    state.gameOver = false;
    state.flagMode = false;
    state.revealedSafe = 0;
    state.elapsedSeconds = 0;
    state.hitIndex = -1;
    flagModeButton.classList.remove('active');
    flagModeButton.setAttribute('aria-pressed', 'false');
    flagModeButton.textContent = 'Flag Mode: Off';
    resultElement.classList.add('hidden');
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    statusElement.textContent = `${state.playerName}, click a square to start. Avoid mines and flag the ones you spot.`;
    createBoard();
    updateStats();
  }

  boardElement.addEventListener('click', (event) => {
    const index = getBoardCell(event);
    if (index === null) return;
    if (state.flagMode) {
      toggleFlag(index);
    } else {
      revealCell(index);
    }
  });

  boardElement.addEventListener('contextmenu', (event) => {
    const index = getBoardCell(event);
    if (index === null) return;
    event.preventDefault();
    toggleFlag(index);
  });

  flagModeButton.addEventListener('click', () => {
    state.flagMode = !state.flagMode;
    flagModeButton.classList.toggle('active', state.flagMode);
    flagModeButton.setAttribute('aria-pressed', String(state.flagMode));
    flagModeButton.textContent = `Flag Mode: ${state.flagMode ? 'On' : 'Off'}`;
    statusElement.textContent = state.flagMode
      ? `${state.playerName}, flag mode is on. Select a covered square to flag it.`
      : `${state.playerName}, flag mode is off. Select a covered square to reveal it.`;
  });

  levelButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.level = button.dataset.mineLevel;
      levelButtons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('active', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
    });
  });

  setupForm.addEventListener('submit', (event) => {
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
  });
  playerNameInput.addEventListener('input', () => playerNameInput.setCustomValidity(''));
  document.getElementById('minesweeperNewGame').addEventListener('click', startGame);
  document.getElementById('minesweeperChangeLevel').addEventListener('click', () => {
    stopTimer();
    state.gameOver = true;
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });

  window.matchMedia('(max-width: 600px)').addEventListener('change', updateBoardOrientation);
})();
