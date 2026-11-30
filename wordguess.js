(() => {
  const setupStage = document.getElementById('wordSetupStage');
  const chooserStage = document.getElementById('wordChooserStage');
  const handoffStage = document.getElementById('wordHandoffStage');
  const gameStage = document.getElementById('wordGameStage');
  const resultStage = document.getElementById('wordResultStage');
  const setupForm = document.getElementById('wordSetupForm');
  const secretWordForm = document.getElementById('secretWordForm');
  const playerOneInput = document.getElementById('wordPlayerOneName');
  const playerTwoInput = document.getElementById('wordPlayerTwoName');
  const secretWordInput = document.getElementById('secretWordInput');
  const secretWordVisibility = document.getElementById('secretWordVisibility');
  const chooserName = document.getElementById('wordChooserName');
  const handoffTitle = document.getElementById('handoffTitle');
  const handoffMessage = document.getElementById('handoffMessage');
  const handoffButton = document.getElementById('handoffButton');
  const guesserName = document.getElementById('wordGuesserName');
  const wrongGuessCount = document.getElementById('wrongGuessCount');
  const maskedWord = document.getElementById('maskedWord');
  const wordFeedback = document.getElementById('wordFeedback');
  const letterKeyboard = document.getElementById('letterKeyboard');
  const resultTitle = document.getElementById('roundResultTitle');
  const resultMessage = document.getElementById('roundResultMessage');
  const nextRoundButton = document.getElementById('nextRoundButton');
  const status = document.getElementById('wordGameStatus');
  const hangmanParts = document.querySelectorAll('.hangman-part');
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const maxMisses = 6;
  const finalDrawingDelayMs = 1000;

  let playerNames = ['Player 1', 'Player 2'];
  let wordSetterIndex = 0;
  let guesserIndex = 1;
  let secretWord = '';
  let guessedLetters = new Set();
  let misses = 0;
  let phase = 'setup';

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

  function startMatch() {
    const firstName = sanitizePlayerName(playerOneInput.value);
    const secondName = sanitizePlayerName(playerTwoInput.value);
    playerOneInput.value = firstName;
    playerTwoInput.value = secondName;

    if (!firstName) {
      playerOneInput.setCustomValidity('Enter Player 1 name.');
      playerOneInput.reportValidity();
      playerOneInput.focus();
      return;
    }
    if (!secondName) {
      playerTwoInput.setCustomValidity('Enter Player 2 name.');
      playerTwoInput.reportValidity();
      playerTwoInput.focus();
      return;
    }

    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    playerNames = [firstName, secondName];
    wordSetterIndex = 0;
    beginRound();
  }

  function beginRound() {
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
    phase = 'handoff-to-guesser';
    handoffTitle.textContent = `Pass to ${playerNames[guesserIndex]}`;
    handoffMessage.textContent = `${playerNames[wordSetterIndex]}, your word is hidden. Give the device to ${playerNames[guesserIndex]} before continuing.`;
    handoffButton.textContent = 'Ready to Guess';
    showStage(handoffStage);
    status.textContent = 'Waiting for the guesser.';
  }

  function startGuessing() {
    phase = 'guessing';
    guesserName.textContent = playerNames[guesserIndex];
    wrongGuessCount.textContent = '0';
    hangmanParts.forEach((part) => part.classList.remove('visible'));
    wordFeedback.textContent = 'Pick a letter.';
    renderWord();
    updateKeyboard();
    makeKeyboard();
    updateKeyboard();
    showStage(gameStage);
    status.textContent = `${playerNames[guesserIndex]} is guessing.`;
    letterKeyboard.querySelector('button:not(:disabled)')?.focus();
  }

  function finishRound(guessed) {
    phase = 'result';
    updateKeyboard();
    showStage(resultStage);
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
  }

  function guessLetter(letter) {
    if (phase !== 'guessing' || guessedLetters.has(letter)) return;
    guessedLetters.add(letter);

    if (secretWord.includes(letter)) {
      wordFeedback.textContent = 'Good letter.';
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
      document.querySelectorAll('.hangman-part').forEach((part) => {
        if (Number(part.dataset.miss) <= misses) part.classList.add('visible');
      });
      if (misses >= maxMisses) {
        phase = 'finishing';
        updateKeyboard();
        wordFeedback.textContent = 'No guesses left. The full drawing is shown briefly.';
        status.textContent = 'The last part appears before the result.';
        window.setTimeout(() => finishRound(false), finalDrawingDelayMs);
        return;
      }
    }
    updateKeyboard();
  }

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    startMatch();
  });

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

  handoffButton.addEventListener('click', () => {
    if (phase === 'handoff-to-guesser') startGuessing();
  });

  nextRoundButton.addEventListener('click', () => {
    wordSetterIndex = guesserIndex;
    beginRound();
  });

  document.addEventListener('keydown', (event) => {
    if (phase !== 'guessing') return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (/^[a-z]$/i.test(event.key)) guessLetter(event.key.toUpperCase());
  });

  makeKeyboard();
})();
