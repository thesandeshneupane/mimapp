(() => {
  const setupStage = document.getElementById('soloWordSetupStage');
  const gameStage = document.getElementById('soloWordGameStage');
  const resultStage = document.getElementById('soloWordResultStage');
  const setupForm = document.getElementById('soloWordSetupForm');
  const playerNameInput = document.getElementById('soloWordPlayerName');
  const difficultySelect = document.getElementById('soloWordDifficulty');
  const playerDisplay = document.getElementById('soloWordPlayerDisplay');
  const difficultyLabel = document.getElementById('soloWordDifficultyLabel');
  const wrongGuessCount = document.getElementById('soloWrongGuessCount');
  const maskedWord = document.getElementById('soloMaskedWord');
  const hintStatus = document.getElementById('soloWordHint');
  const feedback = document.getElementById('soloWordFeedback');
  const keyboard = document.getElementById('soloLetterKeyboard');
  const resultTitle = document.getElementById('soloResultTitle');
  const resultMessage = document.getElementById('soloResultMessage');
  const status = document.getElementById('soloWordStatus');
  const playAgainButton = document.getElementById('soloPlayAgainButton');
  const changeDifficultyButton = document.getElementById('soloChangeDifficultyButton');
  const hangmanParts = document.querySelectorAll('#soloWordGameStage .hangman-part');

  const WORDS = {
    easy: ['CAT', 'DOG', 'SUN', 'MAP', 'HAT', 'CUP', 'FISH', 'MOON', 'BOOK', 'FROG', 'RAIN', 'LEAF', 'APPLE', 'GRAPE', 'BREAD'],
    medium: ['PLANET', 'GARDEN', 'FOREST', 'SILVER', 'BRIDGE', 'THUNDER', 'BLANKET', 'DOLPHIN', 'DIAMOND', 'MONSTER', 'MOUNTAIN', 'AIRPLANE'],
    hard: ['ADVENTURE', 'BUTTERFLY', 'LIGHTHOUSE', 'WATERMELON', 'STRAWBERRY', 'PLAYGROUND', 'CROCODILE', 'TELESCOPE', 'SUNFLOWER', 'PINEAPPLE', 'ENCYCLOPEDIA']
  };
  const WORD_CATEGORIES = {
    CAT: 'Animal',
    DOG: 'Animal',
    SUN: 'Space',
    MAP: 'Geography',
    HAT: 'Clothing',
    CUP: 'Kitchen',
    FISH: 'Animal',
    MOON: 'Space',
    BOOK: 'Reading',
    FROG: 'Animal',
    RAIN: 'Weather',
    LEAF: 'Nature',
    APPLE: 'Food',
    GRAPE: 'Food',
    BREAD: 'Food',
    PLANET: 'Space',
    GARDEN: 'Outdoors',
    FOREST: 'Nature',
    SILVER: 'Metal',
    BRIDGE: 'Structure',
    THUNDER: 'Weather',
    BLANKET: 'Bedding',
    DOLPHIN: 'Animal',
    DIAMOND: 'Gemstone',
    MONSTER: 'Folklore',
    MOUNTAIN: 'Geography',
    AIRPLANE: 'Travel',
    ADVENTURE: 'Experience',
    BUTTERFLY: 'Insect',
    LIGHTHOUSE: 'Coast',
    WATERMELON: 'Food',
    STRAWBERRY: 'Food',
    PLAYGROUND: 'Recreation',
    CROCODILE: 'Animal',
    TELESCOPE: 'Science',
    SUNFLOWER: 'Plant',
    PINEAPPLE: 'Food',
    ENCYCLOPEDIA: 'Reference'
  };
  const SETTINGS = {
    easy: { hints: 1, label: 'Easy' },
    medium: { hints: 2, label: 'Medium' },
    hard: { hints: 3, label: 'Hard' }
  };
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const maxMisses = 6;
  const finalDrawingDelayMs = 1000;
  let playerName = 'Player';
  let difficulty = 'easy';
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

  function showStage(activeStage) {
    [setupStage, gameStage, resultStage].forEach((stage) => {
      stage.classList.toggle('hidden', stage !== activeStage);
    });
  }

  function makeKeyboard() {
    keyboard.replaceChildren();
    alphabet.split('').forEach((letter) => {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'wordguess-key';
      key.dataset.letter = letter;
      key.textContent = letter;
      key.setAttribute('aria-label', `Guess ${letter}`);
      key.addEventListener('click', () => guessLetter(letter));
      keyboard.append(key);
    });
  }

  function updateKeyboard() {
    keyboard.querySelectorAll('[data-letter]').forEach((key) => {
      const used = guessedLetters.has(key.dataset.letter);
      key.disabled = used || phase !== 'guessing';
      key.classList.toggle('used', used);
    });
  }

  function renderWord() {
    maskedWord.replaceChildren();
    Array.from(secretWord).forEach((character) => {
      const slot = document.createElement('span');
      slot.className = 'wordguess-letter-slot';
      slot.textContent = guessedLetters.has(character) ? character : '';
      maskedWord.append(slot);
    });
  }

  function startGame() {
    const cleanName = sanitizePlayerName(playerNameInput.value);
    playerNameInput.value = cleanName;
    if (!cleanName) {
      playerNameInput.setCustomValidity('Enter your name to start.');
      playerNameInput.reportValidity();
      playerNameInput.focus();
      return;
    }

    playerNameInput.setCustomValidity('');
    playerName = cleanName;
    difficulty = difficultySelect.value;
    const wordList = WORDS[difficulty];
    secretWord = wordList[Math.floor(Math.random() * wordList.length)];
    guessedLetters = new Set();
    misses = 0;

    const lettersInWord = [...new Set(secretWord.split(''))];
    for (let index = lettersInWord.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [lettersInWord[index], lettersInWord[swapIndex]] = [lettersInWord[swapIndex], lettersInWord[index]];
    }
    guessedLetters = new Set(lettersInWord.slice(0, SETTINGS[difficulty].hints));
    phase = 'guessing';

    playerDisplay.textContent = playerName;
    difficultyLabel.textContent = SETTINGS[difficulty].label.toUpperCase();
    wrongGuessCount.textContent = '0';
    hintStatus.textContent = WORD_CATEGORIES[secretWord];
    feedback.textContent = 'Pick a letter.';
    hangmanParts.forEach((part) => part.classList.remove('visible'));
    renderWord();
    makeKeyboard();
    updateKeyboard();
    showStage(gameStage);
    status.textContent = `${playerName}, guess the computer's ${difficulty} word.`;
    keyboard.querySelector('button:not(:disabled)')?.focus();
  }

  function finishGame(won) {
    phase = 'result';
    updateKeyboard();
    showStage(resultStage);
    if (won) {
      resultTitle.textContent = 'You got it!';
      resultMessage.textContent = `${playerName}, you guessed “${secretWord}”.`;
      status.textContent = 'Word guessed. Nice work.';
    } else {
      resultTitle.textContent = 'Out of guesses';
      resultMessage.textContent = `The word was “${secretWord}”. Better luck on the next one.`;
      status.textContent = "The computer's word was revealed.";
    }
  }

  function guessLetter(letter) {
    if (phase !== 'guessing' || guessedLetters.has(letter)) return;
    guessedLetters.add(letter);

    if (secretWord.includes(letter)) {
      feedback.textContent = 'Good letter. Every matching position is revealed.';
      renderWord();
      const stillHidden = secretWord.split('').some((character) => !guessedLetters.has(character));
      if (!stillHidden) {
        finishGame(true);
        return;
      }
    } else {
      misses += 1;
      wrongGuessCount.textContent = String(misses);
      feedback.textContent = 'That letter is not in the word.';
      hangmanParts.forEach((part) => {
        if (Number(part.dataset.miss) <= misses) part.classList.add('visible');
      });
      if (misses >= maxMisses) {
        phase = 'finishing';
        updateKeyboard();
        feedback.textContent = 'No guesses left. The full drawing is shown briefly.';
        status.textContent = 'The final part appears before the result.';
        window.setTimeout(() => finishGame(false), finalDrawingDelayMs);
        return;
      }
    }
    updateKeyboard();
  }

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    startGame();
  });
  playerNameInput.addEventListener('input', () => playerNameInput.setCustomValidity(''));
  playAgainButton.addEventListener('click', startGame);
  changeDifficultyButton.addEventListener('click', () => {
    phase = 'setup';
    showStage(setupStage);
    status.textContent = 'Choose a difficulty and start guessing.';
    playerNameInput.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (phase !== 'guessing') return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    if (/^[a-z]$/i.test(event.key)) guessLetter(event.key.toUpperCase());
  });

  makeKeyboard();
})();
