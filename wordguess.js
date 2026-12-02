(() => {
  const setupStage = document.getElementById('wordSetupStage');
  const chooserStage = document.getElementById('wordChooserStage');
  const handoffStage = document.getElementById('wordHandoffStage');
  const gameStage = document.getElementById('wordGameStage');
  const resultStage = document.getElementById('wordResultStage');
  const setupForm = document.getElementById('wordSetupForm');
  const playerOneInput = document.getElementById('wordPlayerOneName');
  const playerTwoInput = document.getElementById('wordPlayerTwoName');
  const playerOneLabel = document.getElementById('wordPlayerOneLabel');
  const playerTwoGroup = document.getElementById('wordPlayerTwoGroup');
  const soloOptions = document.getElementById('wordSoloOptions');
  const difficultySelect = document.getElementById('wordDifficulty');
  const modeButtons = document.querySelectorAll('[data-word-mode]');
  const secretWordForm = document.getElementById('secretWordForm');
  const secretWordInput = document.getElementById('secretWordInput');
  const secretWordVisibility = document.getElementById('secretWordVisibility');
  const chooserName = document.getElementById('wordChooserName');
  const handoffTitle = document.getElementById('handoffTitle');
  const handoffMessage = document.getElementById('handoffMessage');
  const handoffButton = document.getElementById('handoffButton');
  const guesserName = document.getElementById('wordGuesserName');
  const guesserRole = document.getElementById('wordGuesserRole');
  const wrongGuessCount = document.getElementById('wrongGuessCount');
  const maskedWord = document.getElementById('maskedWord');
  const wordTypeLabel = document.getElementById('wordTypeLabel');
  const hintStatus = document.getElementById('soloWordHint');
  const wordFeedback = document.getElementById('wordFeedback');
  const letterKeyboard = document.getElementById('letterKeyboard');
  const resultTitle = document.getElementById('roundResultTitle');
  const resultMessage = document.getElementById('roundResultMessage');
  const nextRoundButton = document.getElementById('nextRoundButton');
  const soloResultActions = document.getElementById('soloWordResultActions');
  const soloPlayAgainButton = document.getElementById('soloPlayAgainButton');
  const changeSettingsButton = document.getElementById('soloChangeDifficultyButton');
  const status = document.getElementById('wordGameStatus');
  const hangmanParts = document.querySelectorAll('.hangman-part');

  const WORDS = {
    easy: ['CAT', 'DOG', 'SUN', 'MAP', 'HAT', 'CUP', 'FISH', 'MOON', 'BOOK', 'FROG', 'RAIN', 'LEAF', 'APPLE', 'GRAPE', 'BREAD'],
    medium: ['PLANET', 'GARDEN', 'FOREST', 'SILVER', 'BRIDGE', 'THUNDER', 'BLANKET', 'DOLPHIN', 'DIAMOND', 'MONSTER', 'MOUNTAIN', 'AIRPLANE'],
    hard: ['ADVENTURE', 'BUTTERFLY', 'LIGHTHOUSE', 'WATERMELON', 'STRAWBERRY', 'PLAYGROUND', 'CROCODILE', 'TELESCOPE', 'SUNFLOWER', 'PINEAPPLE', 'ENCYCLOPEDIA']
  };
  const WORD_CATEGORIES = {
    CAT: 'Animal', DOG: 'Animal', SUN: 'Space', MAP: 'Geography', HAT: 'Clothing', CUP: 'Kitchen',
    FISH: 'Animal', MOON: 'Space', BOOK: 'Reading', FROG: 'Animal', RAIN: 'Weather', LEAF: 'Nature',
    APPLE: 'Food', GRAPE: 'Food', BREAD: 'Food', PLANET: 'Space', GARDEN: 'Outdoors', FOREST: 'Nature',
    SILVER: 'Metal', BRIDGE: 'Structure', THUNDER: 'Weather', BLANKET: 'Bedding', DOLPHIN: 'Animal',
    DIAMOND: 'Gemstone', MONSTER: 'Folklore', MOUNTAIN: 'Geography', AIRPLANE: 'Travel',
    ADVENTURE: 'Experience', BUTTERFLY: 'Insect', LIGHTHOUSE: 'Coast', WATERMELON: 'Food',
    STRAWBERRY: 'Food', PLAYGROUND: 'Recreation', CROCODILE: 'Animal', TELESCOPE: 'Science',
    SUNFLOWER: 'Plant', PINEAPPLE: 'Food', ENCYCLOPEDIA: 'Reference'
  };
  const SETTINGS = {
    easy: { hints: 1, label: 'Easy' },
    medium: { hints: 2, label: 'Medium' },
    hard: { hints: 3, label: 'Hard' }
  };
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const maxMisses = 6;
  const finalDrawingDelayMs = 1000;

  let mode = new URLSearchParams(window.location.search).get('mode') === 'solo' ? 'solo' : 'multiplayer';
  let playerNames = ['Player 1', 'Player 2'];
  let playerName = 'Player';
  let difficulty = 'easy';
  let wordSetterIndex = 0;
  let guesserIndex = 1;
  let secretWord = '';
  let guessedLetters = new Set();
  let misses = 0;
  let phase = 'setup';
  let keyboardBuilt = false;
  let finishTimer = null;

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function sanitizeWord(value) {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function showStage(activeStage) {
    [setupStage, chooserStage, handoffStage, gameStage, resultStage].forEach((stage) => {
      stage.classList.toggle('hidden', stage !== activeStage);
    });
  }

  function makeKeyboard() {
    letterKeyboard.replaceChildren();
    alphabet.split('').forEach((letter) => {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'wordguess-key';
      key.dataset.letter = letter;
      key.textContent = letter;
      key.setAttribute('aria-label', `Guess ${letter}`);
      key.addEventListener('click', () => guessLetter(letter));
      letterKeyboard.append(key);
    });
    keyboardBuilt = true;
  }

  function renderWord() {
    maskedWord.replaceChildren();
    Array.from(secretWord).forEach((character) => {
      const slot = document.createElement('span');
      if (character === ' ') {
        slot.className = 'wordguess-space';
        slot.setAttribute('aria-hidden', 'true');
      } else {
        slot.className = 'wordguess-letter-slot';
        slot.textContent = guessedLetters.has(character) ? character : '';
      }
      maskedWord.append(slot);
    });
  }

  function updateKeyboard() {
    letterKeyboard.querySelectorAll('[data-letter]').forEach((key) => {
      const used = guessedLetters.has(key.dataset.letter);
      key.disabled = used || phase !== 'guessing';
      key.classList.toggle('used', used);
    });
  }

  function updateModeUI() {
    playerTwoInput.setCustomValidity('');
    modeButtons.forEach((button) => {
      button.classList.toggle('active', button.dataset.wordMode === mode);
    });
    const solo = mode === 'solo';
    playerOneLabel.textContent = solo ? 'Player name' : 'Player 1 name';
    playerTwoGroup.classList.toggle('hidden', solo);
    soloOptions.classList.toggle('hidden', !solo);
    playerTwoInput.required = !solo;
    playerOneInput.required = true;
  }

  function resetVisuals() {
    hangmanParts.forEach((part) => part.classList.remove('visible'));
    wrongGuessCount.textContent = '0';
    wordFeedback.textContent = 'Pick a letter.';
  }

  function startMatch(event) {
    event.preventDefault();
    const firstName = sanitizePlayerName(playerOneInput.value);
    const secondName = sanitizePlayerName(playerTwoInput.value);
    playerOneInput.value = firstName;
    playerTwoInput.value = secondName;

    if (!firstName) {
      playerOneInput.setCustomValidity('Enter your name.');
      playerOneInput.reportValidity();
      playerOneInput.focus();
      return;
    }
    if (mode === 'multiplayer' && !secondName) {
      playerTwoInput.setCustomValidity('Enter Player 2 name.');
      playerTwoInput.reportValidity();
      playerTwoInput.focus();
      return;
    }
    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    window.clearGameWinner();

    if (mode === 'solo') {
      playerName = firstName;
      difficulty = difficultySelect.value;
      startSoloGame();
      return;
    }

    playerNames = [firstName, secondName];
    wordSetterIndex = 0;
    beginMultiplayerRound();
  }

  function beginMultiplayerRound() {
    if (finishTimer) window.clearTimeout(finishTimer);
    guesserIndex = wordSetterIndex === 0 ? 1 : 0;
    secretWord = '';
    guessedLetters = new Set();
    misses = 0;
    phase = 'choosing';
    secretWordInput.type = 'password';
    secretWordVisibility.setAttribute('aria-pressed', 'false');
    secretWordVisibility.setAttribute('aria-label', 'Show secret word');
    secretWordVisibility.title = 'Show secret word';
    chooserName.textContent = playerNames[wordSetterIndex];
    secretWordInput.value = '';
    secretWordInput.setCustomValidity('');
    showStage(chooserStage);
    status.textContent = `${playerNames[wordSetterIndex]} is choosing a secret word.`;
    secretWordInput.focus();
  }

  function startSoloGame() {
    window.clearGameWinner();
    if (finishTimer) window.clearTimeout(finishTimer);
    const wordList = WORDS[difficulty];
    secretWord = wordList[Math.floor(Math.random() * wordList.length)];
    guessedLetters = new Set();
    const lettersInWord = [...new Set(secretWord)];
    for (let index = lettersInWord.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [lettersInWord[index], lettersInWord[swapIndex]] = [lettersInWord[swapIndex], lettersInWord[index]];
    }
    guessedLetters = new Set(lettersInWord.slice(0, SETTINGS[difficulty].hints));
    misses = 0;
    phase = 'guessing';
    guesserName.textContent = playerName;
    guesserRole.textContent = SETTINGS[difficulty].label.toUpperCase();
    wordTypeLabel.textContent = "COMPUTER'S WORD";
    hintStatus.textContent = WORD_CATEGORIES[secretWord];
    hintStatus.classList.remove('hidden');
    resetVisuals();
    renderWord();
    if (!keyboardBuilt) makeKeyboard();
    updateKeyboard();
    showStage(gameStage);
    status.textContent = `${playerName}, guess the computer's ${difficulty} word.`;
    letterKeyboard.querySelector('button:not(:disabled)')?.focus();
  }

  function setSecretWord(event) {
    event.preventDefault();
    const word = sanitizeWord(secretWordInput.value);
    if (!word || !/[A-Z]/.test(word)) {
      secretWordInput.setCustomValidity('Enter a word using letters A to Z.');
      secretWordInput.reportValidity();
      secretWordInput.focus();
      return;
    }

    secretWord = word;
    secretWordInput.value = '';
    secretWordInput.type = 'password';
    secretWordVisibility.setAttribute('aria-pressed', 'false');
    secretWordVisibility.setAttribute('aria-label', 'Show secret word');
    secretWordVisibility.title = 'Show secret word';
    secretWordInput.setCustomValidity('');
    guessedLetters = new Set();
    misses = 0;
    phase = 'handoff-to-guesser';
    handoffTitle.textContent = `Pass to ${playerNames[guesserIndex]}`;
    handoffMessage.textContent = `${playerNames[wordSetterIndex]}, your word is hidden. Give the device to ${playerNames[guesserIndex]} before continuing.`;
    handoffButton.textContent = 'Ready to Guess';
    showStage(handoffStage);
    status.textContent = 'Waiting for the guesser.';
  }

  function startMultiplayerGuessing() {
    phase = 'guessing';
    guesserName.textContent = playerNames[guesserIndex];
    guesserRole.textContent = 'GUESSER';
    wordTypeLabel.textContent = 'MYSTERY WORD';
    hintStatus.classList.add('hidden');
    resetVisuals();
    renderWord();
    if (!keyboardBuilt) makeKeyboard();
    updateKeyboard();
    showStage(gameStage);
    status.textContent = `${playerNames[guesserIndex]} is guessing.`;
    letterKeyboard.querySelector('button:not(:disabled)')?.focus();
  }

  function finishRound(guessed) {
    phase = 'result';
    updateKeyboard();
    showStage(resultStage);
    if (mode === 'solo') {
      nextRoundButton.classList.add('hidden');
      soloResultActions.classList.remove('hidden');
      if (guessed) {
        resultTitle.textContent = 'You got it!';
        resultMessage.textContent = `${playerName}, you guessed “${secretWord}”.`;
        status.textContent = 'Word guessed. Nice work.';
        window.showGameWinner(resultStage, 'You won!');
      } else {
        resultTitle.textContent = 'Out of guesses';
        resultMessage.textContent = `The word was “${secretWord}”. Better luck on the next one.`;
        status.textContent = "The computer's word was revealed.";
      }
      return;
    }

    nextRoundButton.classList.remove('hidden');
    soloResultActions.classList.add('hidden');
    if (guessed) {
      resultTitle.textContent = `${playerNames[guesserIndex]} guessed it!`;
      resultMessage.textContent = `The word was “${secretWord}”. ${playerNames[wordSetterIndex]} chooses next round.`;
      status.textContent = `${playerNames[guesserIndex]} wins the round.`;
    } else {
      resultTitle.textContent = `${playerNames[wordSetterIndex]} wins!`;
      resultMessage.textContent = `${playerNames[guesserIndex]} used all ${maxMisses} misses. The word was “${secretWord}”.`;
      status.textContent = `${playerNames[wordSetterIndex]} wins the round.`;
    }
    nextRoundButton.textContent = `Next Round · ${playerNames[guesserIndex]} sets the word`;
    const winnerName = guessed ? playerNames[guesserIndex] : playerNames[wordSetterIndex];
    window.showGameWinner(resultStage, `${winnerName} won!`);
  }

  function guessLetter(letter) {
    if (phase !== 'guessing' || guessedLetters.has(letter)) return;
    guessedLetters.add(letter);
    if (secretWord.includes(letter)) {
      wordFeedback.textContent = mode === 'solo'
        ? 'Good letter. Every matching position is revealed.'
        : 'Good letter.';
      renderWord();
      const remainingLetters = Array.from(secretWord).some((character) => character !== ' ' && !guessedLetters.has(character));
      if (!remainingLetters) {
        finishRound(true);
        return;
      }
    } else {
      misses += 1;
      wrongGuessCount.textContent = String(misses);
      wordFeedback.textContent = 'That letter is not in the word.';
      hangmanParts.forEach((part) => {
        if (Number(part.dataset.miss) <= misses) part.classList.add('visible');
      });
      if (misses >= maxMisses) {
        phase = 'finishing';
        updateKeyboard();
        wordFeedback.textContent = 'No guesses left. The full drawing is shown briefly.';
        status.textContent = 'The final part appears before the result.';
        finishTimer = window.setTimeout(() => finishRound(false), finalDrawingDelayMs);
        return;
      }
    }
    updateKeyboard();
  }

  setupForm.addEventListener('submit', startMatch);
  secretWordForm.addEventListener('submit', setSecretWord);
  secretWordVisibility.addEventListener('click', () => {
    const showWord = secretWordInput.type === 'password';
    secretWordInput.type = showWord ? 'text' : 'password';
    secretWordVisibility.setAttribute('aria-pressed', String(showWord));
    secretWordVisibility.setAttribute('aria-label', showWord ? 'Hide secret word' : 'Show secret word');
    secretWordVisibility.title = showWord ? 'Hide secret word' : 'Show secret word';
  });
  secretWordInput.addEventListener('input', () => secretWordInput.setCustomValidity(''));
  playerOneInput.addEventListener('input', () => playerOneInput.setCustomValidity(''));
  playerTwoInput.addEventListener('input', () => playerTwoInput.setCustomValidity(''));

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      mode = button.dataset.wordMode;
      updateModeUI();
    });
  });

  handoffButton.addEventListener('click', () => {
    if (phase === 'handoff-to-guesser') startMultiplayerGuessing();
  });
  nextRoundButton.addEventListener('click', () => {
    window.clearGameWinner();
    wordSetterIndex = guesserIndex;
    beginMultiplayerRound();
  });
  soloPlayAgainButton.addEventListener('click', startSoloGame);
  changeSettingsButton.addEventListener('click', () => {
    window.clearGameWinner();
    phase = 'setup';
    showStage(setupStage);
    status.textContent = 'Choose a mode and start a new word challenge.';
    playerOneInput.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (phase !== 'guessing') return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (/^[a-z]$/i.test(event.key)) guessLetter(event.key.toUpperCase());
  });

  updateModeUI();
  makeKeyboard();
})();
