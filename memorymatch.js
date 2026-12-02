(() => {
  const setupPanel = document.getElementById('memorySetupPanel');
  const setupForm = document.getElementById('memorySetupForm');
  const gameArea = document.getElementById('memoryGameArea');
  const boardElement = document.getElementById('memoryBoard');
  const statusElement = document.getElementById('memoryStatus');
  const playerOneInput = document.getElementById('memoryPlayerOneName');
  const playerTwoInput = document.getElementById('memoryPlayerTwoName');
  const playerTwoGroup = document.getElementById('memoryPlayerTwoGroup');
  const playerOneLabel = document.getElementById('memoryPlayerOneLabel');
  const playerTwoLabel = document.getElementById('memoryPlayerTwoLabel');
  const playerOneScore = document.getElementById('memoryPlayerOneScore');
  const playerTwoScore = document.getElementById('memoryPlayerTwoScore');
  const playerTwoStat = document.getElementById('memoryPlayerTwoStat');
  const pairsElement = document.getElementById('memoryPairs');
  const turnsElement = document.getElementById('memoryTurns');
  const timeElement = document.getElementById('memoryTime');
  const resultElement = document.getElementById('memoryResult');
  const winnerElement = document.getElementById('memoryWinner');
  const summaryElement = document.getElementById('memorySummary');
  const gameActions = document.getElementById('memoryGameActions');
  const modeButtons = document.querySelectorAll('[data-memory-mode]');
  const sizeButtons = document.querySelectorAll('[data-memory-size]');

  const CARD_SET = [
    { emoji: '🐳', name: 'whale' },
    { emoji: '🦊', name: 'fox' },
    { emoji: '🐸', name: 'frog' },
    { emoji: '🦉', name: 'owl' },
    { emoji: '🐼', name: 'panda' },
    { emoji: '🦋', name: 'butterfly' },
    { emoji: '🐙', name: 'octopus' },
    { emoji: '🦄', name: 'unicorn' },
    { emoji: '🐢', name: 'turtle' },
    { emoji: '🐝', name: 'bee' },
    { emoji: '🦖', name: 'dinosaur' },
    { emoji: '🐬', name: 'dolphin' },
    { emoji: '🦁', name: 'lion' },
    { emoji: '🐧', name: 'penguin' },
    { emoji: '🦓', name: 'zebra' },
    { emoji: '🦒', name: 'giraffe' },
    { emoji: '🦈', name: 'shark' },
    { emoji: '🐱', name: 'cat' },
    { emoji: '🐻', name: 'bear' },
    { emoji: '🦜', name: 'parrot' },
    { emoji: '🐵', name: 'monkey' },
    { emoji: '🐰', name: 'rabbit' },
    { emoji: '🐴', name: 'horse' },
    { emoji: '🐑', name: 'sheep' }
  ];

  const state = {
    mode: 'multiplayer',
    boardSize: 16,
    playerNames: ['Player 1', 'Player 2'],
    scores: [0, 0],
    currentPlayer: 0,
    deck: [],
    buttons: [],
    openCards: [],
    turns: 0,
    matchedPairs: 0,
    elapsedSeconds: 0,
    active: false,
    locked: false,
    flipTimer: null,
    clockTimer: null
  };

  function sanitizeName(value, fallback) {
    return String(value || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18) || fallback;
  }

  function clearTimers() {
    if (state.flipTimer !== null) {
      clearTimeout(state.flipTimer);
      state.flipTimer = null;
    }
    if (state.clockTimer !== null) {
      clearInterval(state.clockTimer);
      state.clockTimer = null;
    }
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  }

  function updateStats() {
    playerOneLabel.textContent = state.mode === 'single' ? 'Pairs Found' : state.playerNames[0];
    playerTwoLabel.textContent = state.playerNames[1];
    playerOneScore.textContent = String(state.scores[0]);
    playerTwoScore.textContent = String(state.scores[1]);
    playerTwoStat.classList.toggle('hidden', state.mode === 'single');
    pairsElement.textContent = `${state.matchedPairs} / ${state.boardSize / 2}`;
    turnsElement.textContent = String(state.turns);
    timeElement.textContent = formatTime(state.elapsedSeconds);
  }

  function updateStatus(message) {
    statusElement.textContent = message;
  }

  function createDeck() {
    const pairCount = state.boardSize / 2;
    const deck = CARD_SET.slice(0, pairCount).flatMap((card, pairId) => [
      { ...card, pairId },
      { ...card, pairId }
    ]);

    for (let index = deck.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [deck[index], deck[swapIndex]] = [deck[swapIndex], deck[index]];
    }
    return deck;
  }

  function renderBoard() {
    boardElement.replaceChildren();
    boardElement.classList.toggle('memory-board-large', state.boardSize === 24);
    boardElement.classList.toggle('memory-board-extra-large', state.boardSize === 36);
    boardElement.classList.toggle('memory-board-master', state.boardSize === 48);
    state.buttons = state.deck.map((card, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'memory-card';
      button.setAttribute('aria-label', `Card ${index + 1}, face down`);
      button.setAttribute('aria-pressed', 'false');

      const back = document.createElement('span');
      back.className = 'memory-card-back';
      back.setAttribute('aria-hidden', 'true');
      back.textContent = '?';

      const face = document.createElement('span');
      face.className = 'memory-card-face';
      face.setAttribute('aria-hidden', 'true');
      face.textContent = card.emoji;

      button.append(back, face);
      button.addEventListener('click', () => revealCard(index));
      boardElement.appendChild(button);
      return button;
    });
  }

  function updateTurnStatus(message) {
    if (message) {
      updateStatus(message);
      return;
    }
    const name = state.playerNames[state.currentPlayer];
    updateStatus(state.mode === 'single' ? `${name}, find a matching pair.` : `${name}'s turn. Find a matching pair.`);
  }

  function finishGame() {
    state.active = false;
    clearTimers();
    state.buttons.forEach((button) => { button.disabled = true; });
    resultElement.classList.remove('hidden');
    gameActions.classList.remove('hidden');

    if (state.mode === 'single') {
      winnerElement.textContent = `Great job, ${state.playerNames[0]}!`;
      summaryElement.textContent = `You found every pair in ${state.turns} turns and ${formatTime(state.elapsedSeconds)}.`;
      updateStatus('All pairs found!');
      window.showGameWinner(boardElement, 'You won!');
      return;
    }

    if (state.scores[0] === state.scores[1]) {
      winnerElement.textContent = "It's a tie!";
    } else {
      const winnerIndex = state.scores[0] > state.scores[1] ? 0 : 1;
      winnerElement.textContent = `${state.playerNames[winnerIndex]} wins!`;
      window.showGameWinner(boardElement, `${state.playerNames[winnerIndex]} won!`);
    }
    summaryElement.textContent = `${state.playerNames[0]}: ${state.scores[0]} pairs · ${state.playerNames[1]}: ${state.scores[1]} pairs`;
    updateStatus(winnerElement.textContent);
  }

  function resolveTurn(firstIndex, secondIndex) {
    const firstCard = state.deck[firstIndex];
    const secondCard = state.deck[secondIndex];
    state.turns += 1;

    if (firstCard.pairId === secondCard.pairId) {
      state.matchedPairs += 1;
      state.scores[state.currentPlayer] += 1;
      state.buttons[firstIndex].classList.add('is-matched');
      state.buttons[secondIndex].classList.add('is-matched');
      state.buttons[firstIndex].disabled = true;
      state.buttons[secondIndex].disabled = true;
      state.openCards = [];
      updateStats();

      if (state.matchedPairs === state.boardSize / 2) {
        finishGame();
        return;
      }

      const name = state.playerNames[state.currentPlayer];
      updateTurnStatus(state.mode === 'single' ? 'A match! Find another pair.' : `${name} found a pair! Take another turn.`);
      return;
    }

    state.locked = true;
    updateStats();
    updateTurnStatus(state.mode === 'single' ? 'No match. Keep searching!' : 'No match. Cards will turn over.');
    state.flipTimer = setTimeout(() => {
      state.buttons[firstIndex].classList.remove('is-revealed');
      state.buttons[secondIndex].classList.remove('is-revealed');
      state.buttons[firstIndex].setAttribute('aria-label', `Card ${firstIndex + 1}, face down`);
      state.buttons[secondIndex].setAttribute('aria-label', `Card ${secondIndex + 1}, face down`);
      state.buttons[firstIndex].setAttribute('aria-pressed', 'false');
      state.buttons[secondIndex].setAttribute('aria-pressed', 'false');
      state.openCards = [];
      state.locked = false;
      state.flipTimer = null;

      if (state.mode === 'multiplayer') {
        state.currentPlayer = 1 - state.currentPlayer;
        updateTurnStatus();
      } else {
        updateTurnStatus('Try to find another pair.');
      }
    }, 850);
  }

  function revealCard(index) {
    if (!state.active || state.locked || state.buttons[index].disabled || state.openCards.includes(index)) return;

    const button = state.buttons[index];
    const card = state.deck[index];
    button.classList.add('is-revealed');
    button.setAttribute('aria-label', `Card ${index + 1}, ${card.name}`);
    button.setAttribute('aria-pressed', 'true');
    state.openCards.push(index);

    if (state.openCards.length === 2) {
      resolveTurn(state.openCards[0], state.openCards[1]);
    }
  }

  function startRound() {
    window.clearGameWinner();
    clearTimers();
    state.playerNames = [
      sanitizeName(playerOneInput.value, 'Player 1'),
      sanitizeName(playerTwoInput.value, 'Player 2')
    ];
    playerOneInput.value = state.playerNames[0];
    playerTwoInput.value = state.playerNames[1];
    state.scores = [0, 0];
    state.currentPlayer = 0;
    state.deck = createDeck();
    state.openCards = [];
    state.turns = 0;
    state.matchedPairs = 0;
    state.elapsedSeconds = 0;
    state.active = true;
    state.locked = false;
    resultElement.classList.add('hidden');
    gameActions.classList.add('hidden');
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    renderBoard();
    updateStats();
    updateTurnStatus();
    state.clockTimer = setInterval(() => {
      state.elapsedSeconds += 1;
      timeElement.textContent = formatTime(state.elapsedSeconds);
    }, 1000);
  }

  function updateModeUI() {
    const isSolo = state.mode === 'single';
    modeButtons.forEach((button) => {
      button.classList.toggle('active', button.dataset.memoryMode === state.mode);
    });
    playerTwoGroup.classList.toggle('hidden', isSolo);
    playerTwoInput.required = !isSolo;
  }

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    startRound();
  });

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.mode = button.dataset.memoryMode;
      updateModeUI();
    });
  });

  sizeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.boardSize = Number(button.dataset.memorySize);
      sizeButtons.forEach((item) => item.classList.toggle('active', item === button));
    });
  });

  document.getElementById('memoryPlayAgain').addEventListener('click', startRound);
  document.getElementById('memoryChangeSetup').addEventListener('click', () => {
    clearTimers();
    state.active = false;
    gameArea.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });

  updateModeUI();
})();
