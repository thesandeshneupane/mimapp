(() => {
  const setupPanel = document.getElementById('guessSetupPanel');
  const gameArea = document.getElementById('guessGameArea');
  const setupForm = document.getElementById('guessSetupForm');
  const playerOneInput = document.getElementById('guessPlayerOneName');
  const playerTwoInput = document.getElementById('guessPlayerTwoName');
  const rangeButtons = document.querySelectorAll('.range-btn');
  const statusEl = document.getElementById('guessStatus');
  const turnNameEl = document.getElementById('guessTurnName');
  const turnContextEl = document.getElementById('guessTurnContext');
  const attemptsEl = document.getElementById('guessAttempts');
  const chancesEl = document.getElementById('guessChances');
  const rangeDisplayEl = document.getElementById('guessRangeDisplay');
  const secretForm = document.getElementById('guessSecretForm');
  const secretInput = document.getElementById('guessSecretInput');
  const secretLabel = document.getElementById('guessSecretLabel');
  const guessForm = document.getElementById('guessForm');
  const guessInput = document.getElementById('guessInput');
  const feedbackEl = document.getElementById('guessFeedback');
  const newGameBtn = document.getElementById('guessNewGameBtn');
  const menuBtn = document.getElementById('guessMenuBtn');

  const state = {
    range: 10,
    playerOneName: 'Player 1',
    playerTwoName: 'Player 2',
    roundNumber: 1,
    chooserIndex: 1,
    guesserIndex: 2,
    secretNumber: null,
    currentRoundAttempts: 0,
    totalGuesses: { one: 0, two: 0 },
    chances: 0,
    finished: false,
    winner: null,
    startedOnce: false
  };

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function getMaxChances(range) {
    return Math.max(5, Math.ceil(Math.log2(range)) + 1);
  }

  function updateRangeButtons() {
    rangeButtons.forEach((button) => {
      const selected = Number(button.dataset.range) === state.range;
      button.classList.toggle('active', selected);
    });
    state.chances = getMaxChances(state.range);
    rangeDisplayEl.textContent = `1 to ${state.range}`;
    chancesEl.textContent = String(state.chances);
  }

  function setStatus(message) {
    statusEl.textContent = message;
  }

  function setSecretView() {
    const chooserName = state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName;
    const guesserName = state.guesserIndex === 1 ? state.playerOneName : state.playerTwoName;

    secretLabel.textContent = `${chooserName} chooses a secret number`;
    secretInput.max = String(state.range);
    secretInput.min = '1';
    secretInput.value = '';
    secretInput.focus();

    guessForm.classList.add('hidden');
    secretForm.classList.remove('hidden');
    turnNameEl.textContent = chooserName;
    turnContextEl.textContent = `Choose a number for ${guesserName} to guess.`;
    attemptsEl.textContent = '0';
    chancesEl.textContent = String(state.chances);
    feedbackEl.textContent = `${guesserName} will guess the hidden number.`;
    setStatus(`${chooserName} chooses the secret number.`);
  }

  function setGuessView() {
    const chooserName = state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName;
    const guesserName = state.guesserIndex === 1 ? state.playerOneName : state.playerTwoName;

    secretForm.classList.add('hidden');
    guessForm.classList.remove('hidden');
    guessInput.max = String(state.range);
    guessInput.min = '1';
    guessInput.value = '';
    guessInput.focus();

    turnNameEl.textContent = guesserName;
    turnContextEl.textContent = `Guess ${chooserName}'s secret number.`;
    attemptsEl.textContent = String(state.currentRoundAttempts);
    chancesEl.textContent = String(Math.max(state.chances - state.currentRoundAttempts, 0));
    feedbackEl.textContent = `Make your first guess for ${chooserName}'s number.`;
    setStatus(`${guesserName} is guessing ${chooserName}'s number.`);
  }

  function finishRound() {
    const guesserName = state.guesserIndex === 1 ? state.playerOneName : state.playerTwoName;
    const chooserName = state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName;

    state.totalGuesses[state.guesserIndex === 1 ? 'one' : 'two'] += state.currentRoundAttempts;

    if (state.roundNumber >= 2) {
      const playerOneTotal = state.totalGuesses.one;
      const playerTwoTotal = state.totalGuesses.two;

      let winnerText = 'It was a tie!';
      if (playerOneTotal < playerTwoTotal) {
        state.winner = state.playerOneName;
        winnerText = `Winner: ${state.playerOneName} guessed the secret numbers in fewer attempts.`;
      } else if (playerTwoTotal < playerOneTotal) {
        state.winner = state.playerTwoName;
        winnerText = `Winner: ${state.playerTwoName} guessed the secret numbers in fewer attempts.`;
      } else {
        state.winner = 'Tie';
      }

      state.finished = true;
      feedbackEl.textContent = `${winnerText} Final totals: ${state.playerOneName} = ${playerOneTotal}, ${state.playerTwoName} = ${playerTwoTotal}.`;
      setStatus(winnerText);
      guessForm.classList.add('hidden');
      secretForm.classList.add('hidden');
      turnNameEl.textContent = state.winner === 'Tie' ? 'Tie' : state.winner;
      turnContextEl.textContent = 'Final result';
      attemptsEl.textContent = `${playerOneTotal} / ${playerTwoTotal}`;
      chancesEl.textContent = '0';
      return;
    }

    state.roundNumber += 1;
    state.chooserIndex = state.guesserIndex;
    state.guesserIndex = state.chooserIndex === 1 ? 2 : 1;
    state.currentRoundAttempts = 0;
    state.secretNumber = null;
    setSecretView();
    feedbackEl.textContent = `${guesserName} guessed ${chooserName}'s number. Now ${state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName} will choose the next secret number.`;
    setStatus(`${state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName} chooses the next secret number.`);
  }

  function handleSecretSubmit(event) {
    event.preventDefault();
    const value = Number(secretInput.value);
    if (!Number.isInteger(value) || value < 1 || value > state.range) {
      feedbackEl.textContent = `Choose a whole number from 1 to ${state.range}.`;
      secretInput.focus();
      return;
    }

    state.secretNumber = value;
    setGuessView();
  }

  function handleGuessSubmit(event) {
    event.preventDefault();
    if (state.finished || state.secretNumber === null) return;

    const value = Number(guessInput.value);
    if (!Number.isInteger(value) || value < 1 || value > state.range) {
      feedbackEl.textContent = `Enter a valid whole number from 1 to ${state.range}.`;
      guessInput.focus();
      return;
    }

    const guesserName = state.guesserIndex === 1 ? state.playerOneName : state.playerTwoName;
    const chooserName = state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName;
    state.currentRoundAttempts += 1;
    attemptsEl.textContent = String(state.currentRoundAttempts);
    chancesEl.textContent = String(Math.max(state.chances - state.currentRoundAttempts, 0));

    if (value === state.secretNumber) {
      feedbackEl.textContent = `${guesserName} guessed the number in ${state.currentRoundAttempts} ${state.currentRoundAttempts === 1 ? 'guess' : 'guesses'}!`;
      setStatus(`${guesserName} wins this round!`);
      finishRound();
      return;
    }

    if (state.currentRoundAttempts >= state.chances) {
      feedbackEl.textContent = `${guesserName} ran out of chances. The secret number was ${state.secretNumber}.`;
      setStatus(`${chooserName} wins this round!`);
      finishRound();
      return;
    }

    const clue = value < state.secretNumber ? 'Too low!' : 'Too high!';
    feedbackEl.textContent = `${clue} Try a ${value < state.secretNumber ? 'higher' : 'lower'} number.`;
    guessInput.value = '';
    guessInput.focus();
  }

  function resetRound() {
    state.roundNumber = 1;

    if (state.startedOnce) {
      state.chooserIndex = state.chooserIndex === 1 ? 2 : 1;
    } else {
      state.chooserIndex = 1;
    }

    state.guesserIndex = state.chooserIndex === 1 ? 2 : 1;
    state.secretNumber = null;
    state.currentRoundAttempts = 0;
    state.totalGuesses = { one: 0, two: 0 };
    state.finished = false;
    state.winner = null;
    setSecretView();
  }

  function startMatch() {
    const firstName = sanitizePlayerName(playerOneInput.value);
    const secondName = sanitizePlayerName(playerTwoInput.value);
    playerOneInput.value = firstName;
    playerTwoInput.value = secondName;

    if (!firstName) {
      playerOneInput.setCustomValidity('Enter Player 1 name to start.');
      playerOneInput.reportValidity();
      playerOneInput.focus();
      return;
    }

    if (!secondName) {
      playerTwoInput.setCustomValidity('Enter Player 2 name to start.');
      playerTwoInput.reportValidity();
      playerTwoInput.focus();
      return;
    }

    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');

    state.playerOneName = firstName;
    state.playerTwoName = secondName;
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    resetRound();
    state.startedOnce = true;
  }

  rangeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.range = Number(button.dataset.range);
      updateRangeButtons();
    });
  });

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    startMatch();
  });

  secretForm.addEventListener('submit', handleSecretSubmit);
  guessForm.addEventListener('submit', handleGuessSubmit);

  newGameBtn.addEventListener('click', () => {
    resetRound();
  });

  menuBtn.addEventListener('click', () => {
    window.location.href = 'menu.html';
  });

  updateRangeButtons();
  playerOneInput.addEventListener('input', () => playerOneInput.setCustomValidity(''));
  playerTwoInput.addEventListener('input', () => playerTwoInput.setCustomValidity(''));
})();
