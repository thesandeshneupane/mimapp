(() => {
  const SIZE = 9;
  const FULL_MASK = (1 << 10) - 2;
  const LEVELS = {
    easy: { emptyCells: 36, mistakeLimit: 3 },
    medium: { emptyCells: 46, mistakeLimit: 4 },
    hard: { emptyCells: 52, mistakeLimit: 5 }
  };
  const setupPanel = document.getElementById('sudokuSetup');
  const setupForm = document.getElementById('sudokuSetupForm');
  const playerNameInput = document.getElementById('sudokuPlayerName');
  const gamePanel = document.getElementById('sudokuGame');
  const boardElement = document.getElementById('sudokuBoard');
  const numberPad = document.getElementById('sudokuNumberPad');
  const timeElement = document.getElementById('sudokuTime');
  const mistakesElement = document.getElementById('sudokuMistakes');
  const statusElement = document.getElementById('sudokuStatus');
  const resultElement = document.getElementById('sudokuResult');
  const resultTitleElement = document.getElementById('sudokuResultTitle');
  const resultSummaryElement = document.getElementById('sudokuResultSummary');
  const notesButton = document.getElementById('sudokuNotes');
  const eraseButton = document.getElementById('sudokuErase');
  const newGameButton = document.getElementById('sudokuNewGame');
  const difficultyButtons = document.querySelectorAll('[data-sudoku-level]');
  const state = {
    level: 'easy',
    playerName: '',
    puzzle: [],
    solution: [],
    values: [],
    notes: [],
    cells: [],
    selectedIndex: 40,
    notesMode: false,
    mistakes: 0,
    elapsedSeconds: 0,
    completed: false,
    gameOver: false,
    timer: null
  };

  function shuffle(items) {
    const result = items.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }
    return result;
  }

  function createSolution() {
    const rowBands = shuffle([0, 1, 2]);
    const columnStacks = shuffle([0, 1, 2]);
    const rows = rowBands.flatMap((band) => shuffle([0, 1, 2]).map((row) => band * 3 + row));
    const columns = columnStacks.flatMap((stack) => shuffle([0, 1, 2]).map((column) => stack * 3 + column));
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const solution = [];

    rows.forEach((sourceRow) => {
      columns.forEach((sourceColumn) => {
        const patternDigit = (sourceRow * 3 + Math.floor(sourceRow / 3) + sourceColumn) % SIZE;
        solution.push(digits[patternDigit]);
      });
    });
    return solution;
  }

  function countSolutions(puzzle) {
    const grid = puzzle.slice();
    const rowMasks = Array(SIZE).fill(0);
    const columnMasks = Array(SIZE).fill(0);
    const boxMasks = Array(SIZE).fill(0);

    for (let index = 0; index < grid.length; index += 1) {
      const digit = grid[index];
      if (!digit) continue;
      const row = Math.floor(index / SIZE);
      const column = index % SIZE;
      const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
      const bit = 1 << digit;
      if ((rowMasks[row] | columnMasks[column] | boxMasks[box]) & bit) return 0;
      rowMasks[row] |= bit;
      columnMasks[column] |= bit;
      boxMasks[box] |= bit;
    }

    let solutions = 0;
    function search() {
      let bestIndex = -1;
      let bestOptions = 0;
      let fewestOptions = 10;

      for (let index = 0; index < grid.length; index += 1) {
        if (grid[index]) continue;
        const row = Math.floor(index / SIZE);
        const column = index % SIZE;
        const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
        let options = FULL_MASK & ~(rowMasks[row] | columnMasks[column] | boxMasks[box]);
        let optionCount = 0;
        for (let bits = options; bits; bits &= bits - 1) optionCount += 1;
        if (optionCount < fewestOptions) {
          bestIndex = index;
          bestOptions = options;
          fewestOptions = optionCount;
          if (optionCount <= 1) break;
        }
      }

      if (bestIndex < 0) {
        solutions += 1;
        return solutions >= 2;
      }
      if (fewestOptions === 0) return false;

      const row = Math.floor(bestIndex / SIZE);
      const column = bestIndex % SIZE;
      const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
      while (bestOptions) {
        const bit = bestOptions & -bestOptions;
        bestOptions &= bestOptions - 1;
        grid[bestIndex] = Math.log2(bit);
        rowMasks[row] |= bit;
        columnMasks[column] |= bit;
        boxMasks[box] |= bit;
        const foundEnough = search();
        grid[bestIndex] = 0;
        rowMasks[row] ^= bit;
        columnMasks[column] ^= bit;
        boxMasks[box] ^= bit;
        if (foundEnough) return true;
      }
      return false;
    }

    search();
    return solutions;
  }

  function createPuzzle(level) {
    const solution = createSolution();
    const puzzle = solution.slice();
    const positions = shuffle(Array.from({ length: SIZE * SIZE }, (_, index) => index));
    let emptyCells = 0;

    for (const index of positions) {
      if (emptyCells >= LEVELS[level].emptyCells) break;
      puzzle[index] = 0;
      if (countSolutions(puzzle) === 1) {
        emptyCells += 1;
      } else {
        puzzle[index] = solution[index];
      }
    }

    return { puzzle, solution };
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  }

  function stopTimer() {
    if (state.timer !== null) {
      clearInterval(state.timer);
      state.timer = null;
    }
  }

  function updateStats() {
    timeElement.textContent = formatTime(state.elapsedSeconds);
    mistakesElement.textContent = `${state.mistakes} / ${LEVELS[state.level].mistakeLimit}`;
  }

  function selectDifficulty(level) {
    state.level = level;
    difficultyButtons.forEach((button) => {
      const isActive = button.dataset.sudokuLevel === level;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
    updateStats();
  }

  function getConflicts() {
    const conflicts = new Set();
    const markUnit = (indices) => {
      const positionsByValue = new Map();
      indices.forEach((index) => {
        const value = state.values[index];
        if (!value) return;
        if (!positionsByValue.has(value)) positionsByValue.set(value, []);
        positionsByValue.get(value).push(index);
      });
      positionsByValue.forEach((positions) => {
        if (positions.length > 1) positions.forEach((index) => conflicts.add(index));
      });
    };

    for (let row = 0; row < SIZE; row += 1) {
      markUnit(Array.from({ length: SIZE }, (_, column) => row * SIZE + column));
      markUnit(Array.from({ length: SIZE }, (_, column) => column * SIZE + row));
    }
    for (let boxRow = 0; boxRow < 3; boxRow += 1) {
      for (let boxColumn = 0; boxColumn < 3; boxColumn += 1) {
        const indices = [];
        for (let row = 0; row < 3; row += 1) {
          for (let column = 0; column < 3; column += 1) {
            indices.push((boxRow * 3 + row) * SIZE + boxColumn * 3 + column);
          }
        }
        markUnit(indices);
      }
    }
    return conflicts;
  }

  function renderBoard() {
    const conflicts = getConflicts();
    const selectedValue = state.values[state.selectedIndex];

    state.cells.forEach((cell, index) => {
      const value = state.values[index];
      const selected = index === state.selectedIndex;
      const row = Math.floor(index / SIZE);
      const column = index % SIZE;
      cell.button.className = 'sudoku-cell';
      if (state.puzzle[index]) cell.button.classList.add('is-given');
      if (selected) cell.button.classList.add('is-selected');
      if (selectedValue && value === selectedValue && !selected) cell.button.classList.add('is-matching');
      if (conflicts.has(index)) cell.button.classList.add('is-conflict');
      if (value && value !== state.solution[index]) cell.button.classList.add('is-error');
      if (column === 2 || column === 5) cell.button.classList.add('box-right');
      if (row === 2 || row === 5) cell.button.classList.add('box-bottom');
      if (column === 8) cell.button.classList.add('edge-right');
      if (row === 8) cell.button.classList.add('edge-bottom');
      if (value) cell.button.classList.add('has-value');
      cell.button.disabled = state.completed;
      cell.button.tabIndex = selected ? 0 : -1;
      cell.button.setAttribute('aria-pressed', String(selected));
      cell.button.setAttribute('aria-label', `Row ${row + 1}, column ${column + 1}${state.puzzle[index] ? ', given' : ''}${value ? `, ${value}` : ', empty'}${cell.button.classList.contains('is-error') ? ', incorrect' : ''}`);
      cell.value.textContent = value ? String(value) : '';
      cell.notes.forEach((note, noteIndex) => {
        note.textContent = state.notes[index].has(noteIndex + 1) ? String(noteIndex + 1) : '';
      });
    });
  }

  function createBoard() {
    state.cells = [];
    boardElement.replaceChildren();
    for (let index = 0; index < SIZE * SIZE; index += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sudoku-cell';
      button.setAttribute('role', 'gridcell');
      const value = document.createElement('span');
      value.className = 'sudoku-value';
      const notesContainer = document.createElement('span');
      notesContainer.className = 'sudoku-notes';
      const notes = [];
      for (let digit = 1; digit <= SIZE; digit += 1) {
        const note = document.createElement('span');
        notesContainer.appendChild(note);
        notes.push(note);
      }
      button.append(value, notesContainer);
      boardElement.appendChild(button);
      state.cells.push({ button, value, notes });
    }
  }

  function finishGame(won) {
    state.completed = true;
    state.gameOver = !won;
    stopTimer();
    if (won) {
      resultTitleElement.textContent = `Congratulations, ${state.playerName}!`;
      statusElement.textContent = `${state.playerName} solved the Sudoku puzzle!`;
      resultSummaryElement.textContent = `Completed in ${formatTime(state.elapsedSeconds)} with ${state.mistakes} ${state.mistakes === 1 ? 'mistake' : 'mistakes'}.`;
      newGameButton.textContent = 'New Game';
      window.showGameWinner(boardElement, 'You won!');
    } else {
      const mistakeLimit = LEVELS[state.level].mistakeLimit;
      const levelName = state.level[0].toUpperCase() + state.level.slice(1);
      resultTitleElement.textContent = `Game over, ${state.playerName}.`;
      statusElement.textContent = `${state.playerName}, you reached the ${levelName} mistake limit.`;
      resultSummaryElement.textContent = `You made ${mistakeLimit} mistakes. Restart in Easy mode or choose a different difficulty.`;
      newGameButton.textContent = 'Restart in Easy Mode';
    }
    resultElement.classList.toggle('is-game-over', !won);
    numberPad.querySelectorAll('button').forEach((button) => { button.disabled = true; });
    notesButton.disabled = true;
    eraseButton.disabled = true;
    resultElement.classList.remove('hidden');
    renderBoard();
  }

  function enterNumber(digit) {
    const index = state.selectedIndex;
    if (state.completed || state.puzzle[index]) return;

    if (state.notesMode) {
      const notes = state.notes[index];
      if (notes.has(digit)) notes.delete(digit);
      else notes.add(digit);
      renderBoard();
      return;
    }

    if (state.values[index] === digit) return;
    state.values[index] = digit;
    state.notes[index].clear();
    if (digit !== state.solution[index]) {
      state.mistakes += 1;
      const remainingMistakes = LEVELS[state.level].mistakeLimit - state.mistakes;
      statusElement.textContent = remainingMistakes > 0
        ? `${state.playerName}, that number is incorrect. ${remainingMistakes} ${remainingMistakes === 1 ? 'mistake' : 'mistakes'} remaining.`
        : `${state.playerName}, you reached the mistake limit.`;
    } else {
      statusElement.textContent = `${state.playerName}, good move.`;
    }
    updateStats();
    renderBoard();
    if (state.mistakes >= LEVELS[state.level].mistakeLimit) {
      finishGame(false);
      return;
    }
    if (state.values.every((value, cellIndex) => value === state.solution[cellIndex])) finishGame(true);
  }

  function eraseSelected() {
    const index = state.selectedIndex;
    if (state.completed || state.puzzle[index]) return;
    state.values[index] = 0;
    state.notes[index].clear();
    renderBoard();
    statusElement.textContent = 'Cell cleared.';
  }

  function startGame() {
    window.clearGameWinner();
    stopTimer();
    const { puzzle, solution } = createPuzzle(state.level);
    state.puzzle = puzzle;
    state.solution = solution;
    state.values = puzzle.slice();
    state.notes = Array.from({ length: SIZE * SIZE }, () => new Set());
    state.selectedIndex = 40;
    state.notesMode = false;
    state.mistakes = 0;
    state.elapsedSeconds = 0;
    state.completed = false;
    state.gameOver = false;
    notesButton.classList.remove('active');
    notesButton.setAttribute('aria-pressed', 'false');
    notesButton.textContent = 'Notes: Off';
    notesButton.disabled = false;
    eraseButton.disabled = false;
    numberPad.querySelectorAll('button').forEach((button) => { button.disabled = false; });
    newGameButton.textContent = 'New Game';
    resultElement.classList.add('hidden');
    resultElement.classList.remove('is-game-over');
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    statusElement.textContent = `${state.playerName}, select an empty cell and enter a number.`;
    createBoard();
    updateStats();
    renderBoard();
    state.timer = setInterval(() => {
      state.elapsedSeconds += 1;
      timeElement.textContent = formatTime(state.elapsedSeconds);
    }, 1000);
  }

  function changeSelectedCell(rowOffset, columnOffset) {
    const row = Math.floor(state.selectedIndex / SIZE);
    const column = state.selectedIndex % SIZE;
    const nextRow = Math.max(0, Math.min(SIZE - 1, row + rowOffset));
    const nextColumn = Math.max(0, Math.min(SIZE - 1, column + columnOffset));
    state.selectedIndex = nextRow * SIZE + nextColumn;
    renderBoard();
    state.cells[state.selectedIndex].button.focus({ preventScroll: true });
  }

  difficultyButtons.forEach((button) => {
    button.addEventListener('click', () => {
      selectDifficulty(button.dataset.sudokuLevel);
    });
  });

  playerNameInput.addEventListener('input', () => playerNameInput.setCustomValidity(''));
  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const playerName = playerNameInput.value
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 20);
    if (!playerName) {
      playerNameInput.setCustomValidity('Please enter your name.');
      playerNameInput.reportValidity();
      return;
    }
    playerNameInput.setCustomValidity('');
    playerNameInput.value = playerName;
    state.playerName = playerName;
    startGame();
  });
  newGameButton.addEventListener('click', () => {
    if (state.gameOver) selectDifficulty('easy');
    startGame();
  });
  document.getElementById('sudokuChangeDifficulty').addEventListener('click', () => {
    stopTimer();
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });

  boardElement.addEventListener('click', (event) => {
    const button = event.target.closest('.sudoku-cell');
    if (!button || state.completed) return;
    state.selectedIndex = state.cells.findIndex((cell) => cell.button === button);
    renderBoard();
  });

  numberPad.addEventListener('click', (event) => {
    const button = event.target.closest('[data-sudoku-number]');
    if (!button) return;
    enterNumber(Number(button.dataset.sudokuNumber));
  });

  notesButton.addEventListener('click', () => {
    state.notesMode = !state.notesMode;
    notesButton.classList.toggle('active', state.notesMode);
    notesButton.setAttribute('aria-pressed', String(state.notesMode));
    notesButton.textContent = `Notes: ${state.notesMode ? 'On' : 'Off'}`;
    statusElement.textContent = state.notesMode ? 'Notes mode is on. Choose numbers to add or remove notes.' : 'Notes mode is off.';
  });
  eraseButton.addEventListener('click', eraseSelected);

  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (gamePanel.classList.contains('hidden') || state.completed) return;
    if (/^[1-9]$/.test(event.key)) {
      event.preventDefault();
      enterNumber(Number(event.key));
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      eraseSelected();
      return;
    }
    const movements = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1]
    };
    if (movements[event.key]) {
      event.preventDefault();
      changeSelectedCell(...movements[event.key]);
    }
  });
  updateStats();
})();
