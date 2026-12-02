(() => {
  const PLAYER_COLORS = ['#38bdf8', '#fb7185'];
  const PLAYER_ONE_STORE = 6;
  const PLAYER_TWO_STORE = 13;
  const SEED_MOVE_DURATION = 360;
  const BOT_THINK_DELAY = 500;

  const setupPanel = document.getElementById('mancalaSetup');
  const setupForm = document.getElementById('mancalaSetupForm');
  const playerOneInput = document.getElementById('mancalaPlayerOne');
  const playerTwoInput = document.getElementById('mancalaPlayerTwo');
  const multiplayerModeButton = document.getElementById('mancalaMultiplayerMode');
  const botModeButton = document.getElementById('mancalaBotMode');
  const opponentNameGroup = document.getElementById('mancalaOpponentNameGroup');
  const botLevelGroup = document.getElementById('mancalaBotLevelGroup');
  const botLevelButtons = document.querySelectorAll('[data-mancala-bot-level]');
  const gamePanel = document.getElementById('mancalaGame');
  const statusElement = document.getElementById('mancalaStatus');
  const resultElement = document.getElementById('mancalaResult');
  const playerTwoRow = document.getElementById('mancalaPlayerTwoPits');
  const playerOneRow = document.getElementById('mancalaPlayerOnePits');
  const playerNames = [
    document.getElementById('mancalaPlayerOneName'),
    document.getElementById('mancalaPlayerTwoName')
  ];
  const playerScores = [
    document.getElementById('mancalaPlayerOneScore'),
    document.getElementById('mancalaPlayerTwoScore')
  ];
  const stores = [
    document.getElementById('mancalaStoreOne'),
    document.getElementById('mancalaStoreTwo')
  ];

  let board = Array(14).fill(0);
  let pitButtons = new Map();
  let names = ['Player 1', 'Player 2'];
  let currentPlayer = 0;
  let active = false;
  let botMode = false;
  let botLevel = 'easy';
  let moveInProgress = false;
  let botTimer = null;
  let gameGeneration = 0;

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function getPitOwner(pitIndex) {
    if (pitIndex >= 0 && pitIndex <= 5) return 0;
    if (pitIndex >= 7 && pitIndex <= 12) return 1;
    return null;
  }

  function getStoreIndex(player) {
    return player === 0 ? PLAYER_ONE_STORE : PLAYER_TWO_STORE;
  }

  function getSowTargets(pitIndex, seedCount, player) {
    const targets = [];
    let position = pitIndex;
    while (seedCount > 0) {
      position = (position + 1) % 14;
      if (position === getStoreIndex(1 - player)) continue;
      targets.push(position);
      seedCount -= 1;
    }
    return targets;
  }

  function captureSeeds(state, lastPosition, player) {
    const oppositePit = 12 - lastPosition;
    if (
      getPitOwner(lastPosition) !== player
      || state[lastPosition] !== 1
      || state[oppositePit] === 0
    ) {
      return 0;
    }

    const captured = state[lastPosition] + state[oppositePit];
    state[getStoreIndex(player)] += captured;
    state[lastPosition] = 0;
    state[oppositePit] = 0;
    return captured;
  }

  function isSideEmptyOnBoard(state, player) {
    const firstPit = player === 0 ? 0 : 7;
    for (let offset = 0; offset < 6; offset += 1) {
      if (state[firstPit + offset] > 0) return false;
    }
    return true;
  }

  function sweepRemainingSeedsOnBoard(state) {
    for (let pit = 0; pit < 6; pit += 1) {
      state[PLAYER_ONE_STORE] += state[pit];
      state[pit] = 0;
      state[PLAYER_TWO_STORE] += state[pit + 7];
      state[pit + 7] = 0;
    }
  }

  function simulateMove(state, pitIndex, player) {
    const nextBoard = state.slice();
    const targets = getSowTargets(pitIndex, nextBoard[pitIndex], player);
    nextBoard[pitIndex] = 0;
    targets.forEach((target) => {
      nextBoard[target] += 1;
    });
    const lastPosition = targets[targets.length - 1];
    const capturedSeeds = captureSeeds(nextBoard, lastPosition, player);
    const gameOver = isSideEmptyOnBoard(nextBoard, 0) || isSideEmptyOnBoard(nextBoard, 1);
    if (gameOver) sweepRemainingSeedsOnBoard(nextBoard);
    return {
      nextBoard,
      lastPosition,
      capturedSeeds,
      nextPlayer: lastPosition === getStoreIndex(player) ? player : 1 - player,
      gameOver
    };
  }

  function getSlotElement(slotIndex) {
    if (slotIndex === PLAYER_ONE_STORE) return stores[0];
    if (slotIndex === PLAYER_TWO_STORE) return stores[1];
    return pitButtons.get(slotIndex)?.button;
  }

  function animateSeed(sourceIndex, targetIndex, generation) {
    const source = getSlotElement(sourceIndex);
    const target = getSlotElement(targetIndex);
    if (!source || !target) {
      throw new Error(`Cannot animate Mancala seed from ${sourceIndex} to ${targetIndex}.`);
    }

    const sourceRect = source.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const seed = document.createElement('span');
    seed.className = 'mancala-flying-seed';
    document.body.appendChild(seed);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animation = seed.animate([
      {
        left: `${sourceRect.left + sourceRect.width / 2}px`,
        top: `${sourceRect.top + sourceRect.height / 2}px`
      },
      {
        left: `${targetRect.left + targetRect.width / 2}px`,
        top: `${targetRect.top + targetRect.height / 2}px`
      }
    ], {
      duration: reducedMotion ? 140 : SEED_MOVE_DURATION,
      easing: 'ease-in-out'
    });

    return new Promise((resolve) => {
      let completed = false;
      const finish = (arrived) => {
        if (completed) return;
        completed = true;
        seed.remove();
        resolve(arrived && generation === gameGeneration);
      };
      animation.onfinish = () => finish(true);
      animation.oncancel = () => finish(false);
    });
  }

  function cancelPendingActions() {
    gameGeneration += 1;
    if (botTimer !== null) {
      clearTimeout(botTimer);
      botTimer = null;
    }
    document.querySelectorAll('.mancala-flying-seed').forEach((seed) => {
      seed.getAnimations().forEach((animation) => animation.cancel());
      seed.remove();
    });
    moveInProgress = false;
  }

  function getLegalMoves(state, player) {
    const firstPit = player === 0 ? 0 : 7;
    return Array.from({ length: 6 }, (_, offset) => firstPit + offset)
      .filter((pitIndex) => state[pitIndex] > 0);
  }

  function evaluateBoard(state) {
    const botPitSeeds = state.slice(7, 13).reduce((total, seeds) => total + seeds, 0);
    const humanPitSeeds = state.slice(0, 6).reduce((total, seeds) => total + seeds, 0);
    return (state[PLAYER_TWO_STORE] - state[PLAYER_ONE_STORE]) * 10 + botPitSeeds - humanPitSeeds;
  }

  function searchBotMoves(state, player, depth, alpha, beta, gameOver = false) {
    if (depth === 0 || gameOver) return evaluateBoard(state);

    const legalMoves = getLegalMoves(state, player);
    if (!legalMoves.length) return evaluateBoard(state);

    if (player === 1) {
      let bestScore = -Infinity;
      for (const pitIndex of legalMoves) {
        const move = simulateMove(state, pitIndex, player);
        bestScore = Math.max(
          bestScore,
          searchBotMoves(move.nextBoard, move.nextPlayer, depth - 1, alpha, beta, move.gameOver)
        );
        alpha = Math.max(alpha, bestScore);
        if (alpha >= beta) break;
      }
      return bestScore;
    }

    let bestScore = Infinity;
    for (const pitIndex of legalMoves) {
      const move = simulateMove(state, pitIndex, player);
      bestScore = Math.min(
        bestScore,
        searchBotMoves(move.nextBoard, move.nextPlayer, depth - 1, alpha, beta, move.gameOver)
      );
      beta = Math.min(beta, bestScore);
      if (alpha >= beta) break;
    }
    return bestScore;
  }

  function chooseBotPit() {
    const possibleMoves = getLegalMoves(board, 1)
      .map((pitIndex) => ({
        pitIndex,
        ...simulateMove(board, pitIndex, 1)
      }));

    if (!possibleMoves.length) {
      throw new Error('The Mancala bot has no legal pit to play.');
    }

    if (botLevel === 'easy') {
      return possibleMoves[Math.floor(Math.random() * possibleMoves.length)].pitIndex;
    }

    if (botLevel === 'medium') {
      const scoreMove = (move) => (
        (move.lastPosition === PLAYER_TWO_STORE ? 10000 : 0)
        + move.capturedSeeds * 100
        + move.nextBoard[PLAYER_TWO_STORE] - board[PLAYER_TWO_STORE]
      );
      const bestScore = Math.max(...possibleMoves.map(scoreMove));
      const bestMoves = possibleMoves.filter((move) => scoreMove(move) === bestScore);
      return bestMoves[Math.floor(Math.random() * bestMoves.length)].pitIndex;
    }

    let bestScore = -Infinity;
    let bestMoves = [];
    possibleMoves.forEach((move) => {
      const score = searchBotMoves(move.nextBoard, move.nextPlayer, 4, -Infinity, Infinity, move.gameOver);
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [move.pitIndex];
      } else if (score === bestScore) {
        bestMoves.push(move.pitIndex);
      }
    });
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  function scheduleBotTurn(message = 'Bot is thinking...') {
    if (!active || !botMode || currentPlayer !== 1 || moveInProgress) return;
    statusElement.textContent = message;
    renderBoard();
    const scheduledGeneration = gameGeneration;
    botTimer = setTimeout(() => {
      botTimer = null;
      if (!active || !botMode || currentPlayer !== 1 || gameGeneration !== scheduledGeneration) return;
      makeMove(chooseBotPit(), true);
    }, BOT_THINK_DELAY);
  }

  function createPitButton(pitIndex, displayPosition, owner) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mancala-pit';
    button.dataset.pit = String(pitIndex);
    button.dataset.owner = String(owner);
    button.style.setProperty('--mancala-mobile-row', String(displayPosition + 1));
    button.style.setProperty('--mancala-player-color', PLAYER_COLORS[owner]);

    const seedPile = document.createElement('span');
    seedPile.className = 'mancala-seed-pile';
    seedPile.setAttribute('aria-hidden', 'true');

    const count = document.createElement('span');
    count.className = 'mancala-pit-count';

    button.append(seedPile, count);
    button.addEventListener('click', () => makeMove(pitIndex));
    pitButtons.set(pitIndex, { button, seedPile, count, owner, displayPosition });
    return button;
  }

  function buildBoard() {
    playerOneRow.replaceChildren();
    playerTwoRow.replaceChildren();
    pitButtons = new Map();

    for (let column = 0; column < 6; column += 1) {
      playerTwoRow.appendChild(createPitButton(12 - column, column + 1, 1));
      playerOneRow.appendChild(createPitButton(column, column + 1, 0));
    }
  }

  function renderPit(pitIndex, pit) {
    const { button, seedPile, count, owner, displayPosition } = pit;
    const seedCount = board[pitIndex];
    count.textContent = String(seedCount);
    seedPile.replaceChildren();

    for (let seedIndex = 0; seedIndex < Math.min(seedCount, 12); seedIndex += 1) {
      const seed = document.createElement('span');
      seed.className = 'mancala-seed';
      seed.style.setProperty('--seed-rotation', `${(seedIndex * 37) % 46 - 23}deg`);
      seedPile.appendChild(seed);
    }

    button.disabled = !active || moveInProgress || (botMode && currentPlayer === 1) || owner !== currentPlayer || seedCount === 0;
    button.classList.toggle('is-current-side', active && owner === currentPlayer);
    button.setAttribute(
      'aria-label',
      `${names[owner]}, pit ${displayPosition}, ${seedCount} ${seedCount === 1 ? 'seed' : 'seeds'}`
    );
  }

  function renderBoard() {
    pitButtons.forEach((pit, pitIndex) => renderPit(pitIndex, pit));
    playerOneRow.setAttribute('aria-label', `${names[0]} pits`);
    playerTwoRow.setAttribute('aria-label', `${names[1]} pits`);
    playerScores.forEach((scoreElement, player) => {
      scoreElement.textContent = String(board[getStoreIndex(player)]);
      playerNames[player].textContent = names[player];
      stores[player].style.setProperty('--mancala-player-color', PLAYER_COLORS[player]);
      stores[player].classList.toggle('is-current', active && currentPlayer === player);
    });
  }

  function isSideEmpty(player) {
    return isSideEmptyOnBoard(board, player);
  }

  function sweepRemainingSeeds() {
    sweepRemainingSeedsOnBoard(board);
  }

  function finishGame() {
    moveInProgress = false;
    sweepRemainingSeeds();
    active = false;
    renderBoard();

    const scoreOne = board[PLAYER_ONE_STORE];
    const scoreTwo = board[PLAYER_TWO_STORE];
    if (scoreOne === scoreTwo) {
      statusElement.textContent = `It's a draw! ${scoreOne} seeds each.`;
      resultElement.textContent = `The game is a draw: ${scoreOne}–${scoreTwo}.`;
    } else {
      const winner = scoreOne > scoreTwo ? 0 : 1;
      const loser = 1 - winner;
      statusElement.textContent = `${names[winner]} wins!`;
      resultElement.textContent = `${names[winner]} wins ${board[getStoreIndex(winner)]}–${board[getStoreIndex(loser)]}!`;
      window.showGameWinner(boardElement, `${names[winner]} won!`);
    }
    resultElement.classList.remove('hidden');
  }

  async function makeMove(pitIndex, fromBot = false) {
    const botTurn = botMode && currentPlayer === 1;
    if (
      !active
      || moveInProgress
      || botTurn !== fromBot
      || getPitOwner(pitIndex) !== currentPlayer
      || board[pitIndex] === 0
    ) return;

    const movingPlayer = currentPlayer;
    const targets = getSowTargets(pitIndex, board[pitIndex], movingPlayer);
    const thisGame = gameGeneration;
    board[pitIndex] = 0;
    moveInProgress = true;
    renderBoard();
    statusElement.textContent = `${names[movingPlayer]} is sowing seeds...`;

    for (const target of targets) {
      const arrived = await animateSeed(pitIndex, target, thisGame);
      if (!arrived || thisGame !== gameGeneration) return;
      board[target] += 1;
      renderBoard();
    }

    const lastPosition = targets[targets.length - 1];
    const capturedSeeds = captureSeeds(board, lastPosition, movingPlayer);
    const earnsAnotherTurn = lastPosition === getStoreIndex(movingPlayer);
    if (isSideEmpty(0) || isSideEmpty(1)) {
      finishGame();
      return;
    }

    if (!earnsAnotherTurn) currentPlayer = 1 - movingPlayer;
    moveInProgress = false;
    renderBoard();

    let moveMessage;
    if (capturedSeeds > 0) {
      moveMessage = `${names[movingPlayer]} captured ${capturedSeeds} seeds.`;
    } else if (earnsAnotherTurn) {
      moveMessage = `${names[movingPlayer]} landed in their store and gets another turn.`;
    } else {
      moveMessage = `${names[currentPlayer]}'s turn.`;
    }

    if (botMode && currentPlayer === 1) {
      scheduleBotTurn(capturedSeeds > 0 || earnsAnotherTurn
        ? `${moveMessage} Bot is thinking...`
        : 'Bot is thinking...');
    } else {
      statusElement.textContent = capturedSeeds > 0 && !earnsAnotherTurn
        ? `${moveMessage} ${names[currentPlayer]}'s turn.`
        : moveMessage;
    }
  }

  function startGame() {
    window.clearGameWinner();
    cancelPendingActions();
    board = Array(14).fill(0);
    for (let pit = 0; pit < 6; pit += 1) {
      board[pit] = 4;
      board[pit + 7] = 4;
    }
    currentPlayer = 0;
    active = true;
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    resultElement.classList.add('hidden');
    buildBoard();
    renderBoard();
    statusElement.textContent = `${names[currentPlayer]}'s turn.`;
  }

  function setOpponentType(type) {
    botMode = type === 'bot';
    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    multiplayerModeButton.classList.toggle('active', !botMode);
    multiplayerModeButton.setAttribute('aria-pressed', String(!botMode));
    botModeButton.classList.toggle('active', botMode);
    botModeButton.setAttribute('aria-pressed', String(botMode));
    opponentNameGroup.classList.toggle('hidden', botMode);
    botLevelGroup.classList.toggle('hidden', !botMode);
    playerTwoInput.required = !botMode;
    playerTwoInput.disabled = botMode;
  }

  botLevelButtons.forEach((button) => {
    button.addEventListener('click', () => {
      botLevel = button.dataset.mancalaBotLevel;
      botLevelButtons.forEach((levelButton) => {
        const selected = levelButton === button;
        levelButton.classList.toggle('active', selected);
        levelButton.setAttribute('aria-pressed', String(selected));
      });
    });
  });

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const firstName = sanitizePlayerName(playerOneInput.value);
    const secondName = sanitizePlayerName(playerTwoInput.value);
    if (!firstName || (!botMode && !secondName)) {
      const invalidInput = firstName ? playerTwoInput : playerOneInput;
      invalidInput.setCustomValidity('Enter a name for each human player.');
      invalidInput.reportValidity();
      invalidInput.focus();
      return;
    }

    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    playerOneInput.value = firstName;
    if (!botMode) playerTwoInput.value = secondName;
    names = [firstName, botMode ? 'Bot' : secondName];
    startGame();
  });

  [playerOneInput, playerTwoInput].forEach((input) => {
    input.addEventListener('input', () => input.setCustomValidity(''));
  });

  multiplayerModeButton.addEventListener('click', () => setOpponentType('multiplayer'));
  botModeButton.addEventListener('click', () => setOpponentType('bot'));
  document.getElementById('mancalaNewGame').addEventListener('click', startGame);
  document.getElementById('mancalaChangePlayers').addEventListener('click', () => {
    cancelPendingActions();
    active = false;
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });

  buildBoard();
  renderBoard();
  setOpponentType('multiplayer');
})();
