(() => {
  const setupPanel = document.getElementById('guessSetupPanel');
  const gameArea = document.getElementById('guessGameArea');
  const setupForm = document.getElementById('guessSetupForm');
  const playerOneInput = document.getElementById('guessPlayerOneName');
  const playerTwoInput = document.getElementById('guessPlayerTwoName');
  const playerTwoGroup = document.getElementById('guessPlayerTwoGroup');
  const modeButtons = document.querySelectorAll('[data-guess-mode]');
  const rangeButtons = document.querySelectorAll('#guessRangeButtons .range-btn');
  const rangeLabel = document.getElementById('guessRangeLabel');
  const statusEl = document.getElementById('guessStatus');
  const turnLabelEl = document.getElementById('guessTurnLabel');
  const turnNameEl = document.getElementById('guessTurnName');
  const turnContextEl = document.getElementById('guessTurnContext');
  const attemptsEl = document.getElementById('guessAttempts');
  const chancesCard = document.getElementById('guessChancesCard');
  const difficultyCard = document.getElementById('guessDifficultyCard');
  const chancesEl = document.getElementById('guessChances');
  const difficultyEl = document.getElementById('guessDifficulty');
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
    mode: new URLSearchParams(window.location.search).get('mode') === 'solo' ? 'single' : 'multiplayer',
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

  function randomInt(max) {
    return Math.floor(Math.random() * max) + 1;
  }

  function getMaxChances(range) {
    return Math.max(5, Math.ceil(Math.log2(range)) + 1);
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
    if (range === 100000 && guesses <= 10) return 'You are the god of this game.';
    if (range === 10000 && guesses <= 5) return 'God mode is surely for you. Play it!';
    if (range === 1000 && guesses <= 4) return 'Extremely hard is surely for you. Play it!';
    if (range === 100 && guesses <= 2) return 'Hard mode is surely for you. Play it!';
    if (range === 10 && guesses === 1) return 'Medium mode is surely for you. Play it!';
    return 'Nice try! This was a strong run.';
  }

  function updateRangeButtons() {
    rangeButtons.forEach((button) => {
      button.classList.toggle('active', Number(button.dataset.range) === state.range);
      button.textContent = state.mode === 'single' ? button.dataset.soloLabel : button.dataset.multiLabel;
    });
    state.chances = getMaxChances(state.range);
    rangeDisplayEl.textContent = `1 to ${state.range}`;
    chancesEl.textContent = String(state.chances);
    difficultyEl.textContent = getDifficultyLabel(state.range);
  }

  function updateModeUI() {
    const isSolo = state.mode === 'single';
    modeButtons.forEach((button) => {
      button.classList.toggle('active', button.dataset.guessMode === state.mode);
    });
    playerTwoGroup.classList.toggle('hidden', isSolo);
    playerTwoInput.required = !isSolo;
    playerOneInput.required = true;
    rangeLabel.textContent = isSolo ? 'Choose a difficulty' : 'Choose a range';
    updateRangeButtons();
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
    secretForm.classList.remove('hidden');
    guessForm.classList.add('hidden');
    chancesCard.classList.remove('hidden');
    difficultyCard.classList.add('hidden');
    turnLabelEl.textContent = 'Current Turn';
    turnNameEl.textContent = chooserName;
    turnContextEl.textContent = `Choose a number for ${guesserName} to guess.`;
    attemptsEl.textContent = '0';
    chancesEl.textContent = String(state.chances);
    feedbackEl.textContent = `${guesserName} will guess the hidden number.`;
    setStatus(`${chooserName} chooses the secret number.`);
    secretInput.focus();
  }

  function setGuessView() {
    const chooserName = state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName;
    const guesserName = state.guesserIndex === 1 ? state.playerOneName : state.playerTwoName;

    secretForm.classList.add('hidden');
    guessForm.classList.remove('hidden');
    guessInput.max = String(state.range);
    guessInput.min = '1';
    guessInput.value = '';
    chancesCard.classList.remove('hidden');
    difficultyCard.classList.add('hidden');
    turnLabelEl.textContent = 'Current Turn';
    turnNameEl.textContent = guesserName;
    turnContextEl.textContent = `Guess ${chooserName}'s secret number.`;
    attemptsEl.textContent = String(state.currentRoundAttempts);
    chancesEl.textContent = String(Math.max(state.chances - state.currentRoundAttempts, 0));
    feedbackEl.textContent = `Make your first guess for ${chooserName}'s number.`;
    setStatus(`${guesserName} is guessing ${chooserName}'s number.`);
    guessInput.focus();
  }

  function startSoloRound() {
    state.secretNumber = randomInt(state.range);
    state.currentRoundAttempts = 0;
    state.finished = false;
    secretForm.classList.add('hidden');
    guessForm.classList.remove('hidden');
    chancesCard.classList.add('hidden');
    difficultyCard.classList.remove('hidden');
    guessInput.value = '';
    guessInput.disabled = false;
    guessInput.max = String(state.range);
    guessInput.min = '1';
    attemptsEl.textContent = '0';
    rangeDisplayEl.textContent = `1 to ${state.range}`;
    difficultyEl.textContent = getDifficultyLabel(state.range);
    turnLabelEl.textContent = 'Current Player';
    turnNameEl.textContent = state.playerOneName;
    turnContextEl.textContent = `Guess the hidden number from 1 to ${state.range}.`;
    feedbackEl.textContent = 'The number is hidden. Give your first guess.';
    setStatus(`${state.playerOneName} is playing ${getDifficultyLabel(state.range).toLowerCase()} mode.`);
    guessInput.focus();
  }

  function finishRound() {
    const guesserName = state.guesserIndex === 1 ? state.playerOneName : state.playerTwoName;
    const chooserName = state.chooserIndex === 1 ? state.playerOneName : state.playerTwoName;
    state.totalGuesses[state.guesserIndex === 1 ? 'one' : 'two'] += state.currentRoundAttempts;

    if (state.roundNumber >= 2) {
      const playerOneTotal = state.totalGuesses.one;
      const playerTwoTotal = state.totalGuesses.two;
      let winnerText = 'It was a tie!';
      let winner = 'Tie';
      if (playerOneTotal < playerTwoTotal) {
        winner = state.playerOneName;
        winnerText = `Winner: ${winner} guessed the secret numbers in fewer attempts.`;
      } else if (playerTwoTotal < playerOneTotal) {
        winner = state.playerTwoName;
        winnerText = `Winner: ${winner} guessed the secret numbers in fewer attempts.`;
      }

      state.finished = true;
      if (winner !== 'Tie') window.showGameWinner(gameArea, `${winner} won!`);
      feedbackEl.textContent = `${winnerText} Final totals: ${state.playerOneName} = ${playerOneTotal}, ${state.playerTwoName} = ${playerTwoTotal}.`;
      setStatus(winnerText);
      guessForm.classList.add('hidden');
      secretForm.classList.add('hidden');
      turnNameEl.textContent = winner;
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
    state.currentRoundAttempts = 0;
    setGuessView();
  }

  function handleSoloGuess(value) {
    state.currentRoundAttempts += 1;
    attemptsEl.textContent = String(state.currentRoundAttempts);
    if (value === state.secretNumber) {
      state.finished = true;
      guessInput.disabled = true;
      window.showGameWinner(gameArea, 'You won!');
      const message = getPerformanceMessage(state.range, state.currentRoundAttempts);
      feedbackEl.textContent = `${state.playerOneName}, you found the number in ${state.currentRoundAttempts} ${state.currentRoundAttempts === 1 ? 'guess' : 'guesses'}! ${message}`;
      setStatus(`${state.playerOneName} wins!`);
      turnNameEl.textContent = state.playerOneName;
      turnContextEl.textContent = 'Challenge complete';
      return;
    }
    feedbackEl.textContent = value < state.secretNumber
      ? 'Too low! Try a higher number.'
      : 'Too high! Try a lower number.';
    setStatus(`${state.playerOneName} is still guessing.`);
    guessInput.value = '';
    guessInput.focus();
  }

  function handleMultiplayerGuess(value) {
    if (state.finished || state.secretNumber === null) return;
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

    const tooLow = value < state.secretNumber;
    feedbackEl.textContent = tooLow ? 'Too low! Try a higher number.' : 'Too high! Try a lower number.';
    guessInput.value = '';
    guessInput.focus();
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
    if (state.mode === 'single') handleSoloGuess(value);
    else handleMultiplayerGuess(value);
  }

  function resetMultiplayerRound() {
    state.roundNumber = 1;
    if (state.startedOnce) state.chooserIndex = state.chooserIndex === 1 ? 2 : 1;
    else state.chooserIndex = 1;
    state.guesserIndex = state.chooserIndex === 1 ? 2 : 1;
    state.secretNumber = null;
    state.currentRoundAttempts = 0;
    state.totalGuesses = { one: 0, two: 0 };
    state.finished = false;
    setSecretView();
  }

  function startMatch(event) {
    event.preventDefault();
    const firstName = sanitizePlayerName(playerOneInput.value);
    const secondName = sanitizePlayerName(playerTwoInput.value);
    playerOneInput.value = firstName;
    playerTwoInput.value = secondName;

    if (!firstName) {
      playerOneInput.setCustomValidity('Enter a player name to start.');
      playerOneInput.reportValidity();
      playerOneInput.focus();
      return;
    }
    if (state.mode === 'multiplayer' && !secondName) {
      playerTwoInput.setCustomValidity('Enter Player 2 name to start.');
      playerTwoInput.reportValidity();
      playerTwoInput.focus();
      return;
    }

    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    window.clearGameWinner();
    state.playerOneName = firstName;
    state.playerTwoName = state.mode === 'single' ? 'Bot' : secondName;
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    if (state.mode === 'single') startSoloRound();
    else {
      resetMultiplayerRound();
      state.startedOnce = true;
    }
  }

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.mode = button.dataset.guessMode;
      updateModeUI();
    });
  });

  rangeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.range = Number(button.dataset.range);
      updateRangeButtons();
    });
  });

  setupForm.addEventListener('submit', startMatch);
  secretForm.addEventListener('submit', handleSecretSubmit);
  guessForm.addEventListener('submit', handleGuessSubmit);
  newGameBtn.addEventListener('click', () => {
    if (state.mode === 'single') startSoloRound();
    else resetMultiplayerRound();
  });
  menuBtn.addEventListener('click', () => { window.location.href = 'menu.html'; });
  [playerOneInput, playerTwoInput].forEach((input) => {
    input.addEventListener('input', () => input.setCustomValidity(''));
  });

  updateModeUI();
})();
