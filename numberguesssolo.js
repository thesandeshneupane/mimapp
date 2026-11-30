(() => {
  const setupPanel = document.getElementById('soloGuessSetupPanel');
  const gameArea = document.getElementById('soloGuessGameArea');
  const setupForm = document.getElementById('soloGuessSetupForm');
  const playerInput = document.getElementById('soloPlayerName');
  const rangeButtons = document.querySelectorAll('#soloGuessRangeButtons .range-btn');
  const statusEl = document.getElementById('soloGuessStatus');
  const turnNameEl = document.getElementById('soloGuessTurnName');
  const turnContextEl = document.getElementById('soloGuessTurnContext');
  const attemptsEl = document.getElementById('soloGuessAttempts');
  const rangeDisplayEl = document.getElementById('soloGuessRangeDisplay');
  const difficultyEl = document.getElementById('soloGuessDifficulty');
  const guessForm = document.getElementById('soloGuessForm');
  const guessInput = document.getElementById('soloGuessInput');
  const feedbackEl = document.getElementById('soloGuessFeedback');
  const newGameBtn = document.getElementById('soloGuessNewGameBtn');
  const menuBtn = document.getElementById('soloGuessMenuBtn');

  const state = {
    range: 10,
    playerName: 'Player',
    secretNumber: null,
    attempts: 0,
    finished: false
  };

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function randomInt(max) {
    return Math.floor(Math.random() * max) + 1;
  }

  function getDifficultyLabel(range) {
    if (range === 10) return 'Easy';
    if (range === 100) return 'Medium';
    if (range === 1000) return 'Hard';
    if (range === 10000) return 'Extremely Hard';
    if (range === 100000) return 'God Mode';
    return 'Custom';
  }

  function getPerformanceMessage(range, guesses) {
    if (range === 100000 && guesses === 10) {
      return 'You are the god of this game.';
    }

    if (range === 10000 && guesses === 5) {
      return 'God mode is surely for you. Play it!';
    }

    if (range === 1000 && (guesses === 3 || guesses === 4)) {
      return 'Extremely hard is surely for you. Play it!';
    }

    if (range === 100 && guesses === 2) {
      return 'Hard mode is surely for you. Play it!';
    }

    if (range === 10 && guesses === 1) {
      return 'Medium mode is surely for you. Play it!';
    }

    if (range === 100000 && guesses <= 10) {
      return 'You are the god of this game.';
    }

    if (range === 10000 && guesses <= 5) {
      return 'God mode is surely for you. Play it!';
    }

    if (range === 1000 && guesses <= 4) {
      return 'Extremely hard is surely for you. Play it!';
    }

    if (range === 100 && guesses <= 2) {
      return 'Hard mode is surely for you. Play it!';
    }

    if (range === 10 && guesses <= 1) {
      return 'Medium mode is surely for you. Play it!';
    }

    return 'Nice try! This was a strong run.';
  }

  function updateRangeButtons() {
    rangeButtons.forEach((button) => {
      const selected = Number(button.dataset.range) === state.range;
      button.classList.toggle('active', selected);
    });
    rangeDisplayEl.textContent = `1 to ${state.range}`;
    difficultyEl.textContent = getDifficultyLabel(state.range);
  }

  function startRound() {
    state.secretNumber = randomInt(state.range);
    state.attempts = 0;
    state.finished = false;
    guessInput.value = '';
    guessInput.disabled = false;
    guessInput.max = String(state.range);
    guessInput.min = '1';
    guessInput.focus();
    attemptsEl.textContent = '0';
    feedbackEl.textContent = 'The number is hidden. Give your first guess.';
    turnNameEl.textContent = state.playerName;
    turnContextEl.textContent = `Try to guess the hidden number from 1 to ${state.range}.`;
    statusEl.textContent = `${state.playerName} is playing ${getDifficultyLabel(state.range).toLowerCase()} mode.`;
  }

  function startGame() {
    const playerName = sanitizePlayerName(playerInput.value);
    playerInput.value = playerName;

    if (!playerName) {
      playerInput.setCustomValidity('Enter a player name to start.');
      playerInput.reportValidity();
      playerInput.focus();
      return;
    }

    playerInput.setCustomValidity('');
    state.playerName = playerName;
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    startRound();
  }

  function checkWin(value) {
    const guessNumber = Number(value);

    if (!Number.isInteger(guessNumber) || guessNumber < 1 || guessNumber > state.range) {
      feedbackEl.textContent = `Enter a valid whole number from 1 to ${state.range}.`;
      guessInput.focus();
      return;
    }

    state.attempts += 1;
    attemptsEl.textContent = String(state.attempts);

    if (guessNumber === state.secretNumber) {
      state.finished = true;
      guessInput.disabled = true;
      const message = getPerformanceMessage(state.range, state.attempts);
      feedbackEl.textContent = `${state.playerName}, you found the number in ${state.attempts} ${state.attempts === 1 ? 'guess' : 'guesses'}! ${message}`;
      statusEl.textContent = `${state.playerName} wins!`;
      turnNameEl.textContent = state.playerName;
      turnContextEl.textContent = 'Challenge complete';
      return;
    }

    if (guessNumber < state.secretNumber) {
      feedbackEl.textContent = 'Too low! Try a higher number.';
    } else {
      feedbackEl.textContent = 'Too high! Try a lower number.';
    }

    statusEl.textContent = `${state.playerName} is still guessing.`;
    guessInput.value = '';
    guessInput.focus();
  }

  rangeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.range = Number(button.dataset.range);
      updateRangeButtons();
    });
  });

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    startGame();
  });

  guessForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state.finished) return;
    checkWin(guessInput.value);
  });

  newGameBtn.addEventListener('click', () => {
    startRound();
  });

  menuBtn.addEventListener('click', () => {
    window.location.href = 'menu.html';
  });

  playerInput.addEventListener('input', () => playerInput.setCustomValidity(''));
  updateRangeButtons();
})();
