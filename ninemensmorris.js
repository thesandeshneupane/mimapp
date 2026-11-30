(() => {
  const PLAYER_ONE = 0;
  const PLAYER_TWO = 1;
  const PIECES_PER_PLAYER = 9;
  const BOT_DELAY = 450;
  const POINT_POSITIONS = [
    [40, 40], [300, 40], [560, 40], [560, 300],
    [560, 560], [300, 560], [40, 560], [40, 300],
    [130, 130], [300, 130], [470, 130], [470, 300],
    [470, 470], [300, 470], [130, 470], [130, 300],
    [220, 220], [300, 220], [380, 220], [380, 300],
    [380, 380], [300, 380], [220, 380], [220, 300]
  ];
  const MILLS = [];
  for (let ring = 0; ring < 3; ring += 1) {
    const start = ring * 8;
    MILLS.push(
      [start, start + 1, start + 2],
      [start + 2, start + 3, start + 4],
      [start + 4, start + 5, start + 6],
      [start + 6, start + 7, start]
    );
  }
  MILLS.push([1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23]);

  const ADJACENCY = Array.from({ length: 24 }, () => new Set());
  function connectPoints(first, second) {
    ADJACENCY[first].add(second);
    ADJACENCY[second].add(first);
  }
  for (let ring = 0; ring < 3; ring += 1) {
    const start = ring * 8;
    for (let offset = 0; offset < 8; offset += 1) {
      connectPoints(start + offset, start + ((offset + 1) % 8));
    }
  }
  [[1, 9], [3, 11], [5, 13], [7, 15], [9, 17], [11, 19], [13, 21], [15, 23]]
    .forEach(([first, second]) => connectPoints(first, second));

  const setupPanel = document.getElementById('morrisSetup');
  const setupForm = document.getElementById('morrisSetupForm');
  const playerOneInput = document.getElementById('morrisPlayerOne');
  const playerTwoInput = document.getElementById('morrisPlayerTwo');
  const opponentNameGroup = document.getElementById('morrisOpponentNameGroup');
  const multiplayerModeButton = document.getElementById('morrisMultiplayerMode');
  const botModeButton = document.getElementById('morrisBotMode');
  const botLevelGroup = document.getElementById('morrisBotLevelGroup');
  const botLevelButtons = document.querySelectorAll('[data-morris-bot-level]');
  const gamePanel = document.getElementById('morrisGame');
  const boardElement = document.getElementById('morrisBoard');
  const nodesElement = document.getElementById('morrisNodes');
  const statusElement = document.getElementById('morrisStatus');
  const helpElement = document.getElementById('morrisHelp');
  const resultElement = document.getElementById('morrisResult');
  const playerCards = [
    document.getElementById('morrisPlayerOneCard'),
    document.getElementById('morrisPlayerTwoCard')
  ];
  const playerNamesElements = [
    document.getElementById('morrisPlayerOneName'),
    document.getElementById('morrisPlayerTwoName')
  ];
  const playerCountElements = [
    document.getElementById('morrisPlayerOneCount'),
    document.getElementById('morrisPlayerTwoCount')
  ];
  const playerHandElements = [
    document.getElementById('morrisPlayerOneHand'),
    document.getElementById('morrisPlayerTwoHand')
  ];

  let board = Array(24).fill(null);
  let nodeButtons = [];
  let piecesInHand = [PIECES_PER_PLAYER, PIECES_PER_PLAYER];
  let names = ['Player 1', 'Player 2'];
  let currentPlayer = PLAYER_ONE;
  let gamePhase = 'placement';
  let gameActive = false;
  let botMode = false;
  let botLevel = 'easy';
  let selectedPoint = null;
  let millCapturePending = false;
  let movesWithoutCapture = 0;
  let positionOccurrences = new Map();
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

  function getPieceCount(player, state = board) {
    return state.reduce((total, piece) => total + (piece === player ? 1 : 0), 0);
  }

  function canFly(player, state = board) {
    return gamePhase === 'movement' && getPieceCount(player, state) === 3;
  }

  function hasMillAt(point, player, state = board) {
    return isInMill(point, player, state);
  }

  function isInMill(point, player, state = board) {
    return MILLS.some((mill) => (
      mill.includes(point) && mill.every((position) => state[position] === player)
    ));
  }

  function getPotentialMillPoints(player, state = board) {
    const points = new Set();
    MILLS.forEach((mill) => {
      const ownedPoints = mill.filter((point) => state[point] === player);
      const emptyPoints = mill.filter((point) => state[point] === null);
      if (ownedPoints.length === 2 && emptyPoints.length === 1) {
        points.add(emptyPoints[0]);
      }
    });
    return points;
  }

  function getPotentialMillCount(player, state = board) {
    return MILLS.filter((mill) => (
      mill.filter((point) => state[point] === player).length === 2
      && mill.filter((point) => state[point] === null).length === 1
    )).length;
  }

  function getLegalMoves(player, state = board) {
    if (gamePhase === 'placement') {
      return state.flatMap((piece, point) => (piece === null ? [point] : []));
    }

    const playerPieces = [];
    state.forEach((piece, point) => {
      if (piece === player) playerPieces.push(point);
    });
    const emptyPoints = state.flatMap((piece, point) => (piece === null ? [point] : []));
    if (canFly(player, state)) {
      return playerPieces.flatMap((from) => emptyPoints.map((to) => ({ from, to })));
    }
    return playerPieces.flatMap((from) => (
      Array.from(ADJACENCY[from])
        .filter((to) => state[to] === null)
        .map((to) => ({ from, to }))
    ));
  }

  function getValidDestinations(from, player = currentPlayer) {
    if (gamePhase !== 'movement') return [];
    if (canFly(player)) {
      return board.flatMap((piece, point) => (piece === null ? [point] : []));
    }
    return Array.from(ADJACENCY[from]).filter((point) => board[point] === null);
  }

  function getCapturablePieces(player, state = board) {
    const enemy = 1 - player;
    const enemyPoints = state.flatMap((piece, point) => (piece === enemy ? [point] : []));
    const unprotected = enemyPoints.filter((point) => !isInMill(point, enemy, state));
    return unprotected.length > 0 ? unprotected : enemyPoints;
  }

  function getTurnMessage() {
    if (millCapturePending) {
      return `${names[currentPlayer]} formed a mill. Capture an opposing piece.`;
    }
    return gamePhase === 'placement'
      ? `${names[currentPlayer]}'s turn to place a piece.`
      : `${names[currentPlayer]}'s turn to move a piece.`;
  }

  function buildBoard() {
    nodesElement.replaceChildren();
    nodeButtons = POINT_POSITIONS.map(([x, y], point) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'morris-node';
      button.dataset.point = String(point);
      button.style.left = `${(x / 600) * 100}%`;
      button.style.top = `${(y / 600) * 100}%`;
      button.title = `Point ${point + 1}`;
      button.addEventListener('click', () => handlePointClick(point));

      const piece = document.createElement('span');
      piece.className = 'morris-piece';
      piece.setAttribute('aria-hidden', 'true');
      button.appendChild(piece);
      nodesElement.appendChild(button);
      return button;
    });
  }

  function renderBoard() {
    const canInteract = gameActive && !(botMode && currentPlayer === PLAYER_TWO);
    const validTargets = selectedPoint === null || millCapturePending
      ? new Set()
      : new Set(getValidDestinations(selectedPoint));
    const capturablePoints = millCapturePending
      ? new Set(getCapturablePieces(currentPlayer))
      : new Set();

    nodeButtons.forEach((button, point) => {
      const owner = board[point];
      const piece = button.firstElementChild;
      button.disabled = !canInteract;
      button.classList.toggle('has-piece', owner !== null);
      button.classList.toggle('player-one-piece', owner === PLAYER_ONE);
      button.classList.toggle('player-two-piece', owner === PLAYER_TWO);
      button.classList.toggle('is-selected', selectedPoint === point);
      button.classList.toggle('is-valid-target', validTargets.has(point));
      button.classList.toggle('is-capturable', capturablePoints.has(point));
      piece.className = `morris-piece${owner === PLAYER_ONE ? ' player-one' : ''}${owner === PLAYER_TWO ? ' player-two' : ''}`;

      let label = owner === null
        ? `Point ${point + 1}, empty`
        : `Point ${point + 1}, ${names[owner]}'s piece`;
      if (selectedPoint === point) label += ', selected';
      if (capturablePoints.has(point)) label += ', available to capture';
      button.setAttribute('aria-label', label);
    });

    playerCards.forEach((card, player) => {
      card.classList.toggle('is-current', gameActive && currentPlayer === player);
      playerNamesElements[player].textContent = names[player];
      playerCountElements[player].textContent = String(getPieceCount(player));
      playerHandElements[player].textContent = String(piecesInHand[player]);
    });

    boardElement.setAttribute('aria-label', `${names[currentPlayer]}'s turn, ${gamePhase} phase`);
    helpElement.textContent = gamePhase === 'placement'
      ? 'Place pieces on empty points. Form a line of three to capture an opposing piece.'
      : 'Move along a line to an adjacent empty point. With exactly three pieces, you may fly to any empty point. Repeating the same position three times is a draw.';
  }

  function finishGame(winner, isDraw = false, drawMessage = 'Draw! Neither player could secure a win.') {
    gameActive = false;
    gameGeneration += 1;
    if (botTimer !== null) {
      clearTimeout(botTimer);
      botTimer = null;
    }
    selectedPoint = null;
    renderBoard();
    if (isDraw) {
      statusElement.textContent = drawMessage;
      resultElement.textContent = drawMessage;
    } else {
      statusElement.textContent = `${names[winner]} wins!`;
      resultElement.textContent = `${names[winner]} wins the game!`;
    }
    resultElement.classList.remove('hidden');
  }

  function advanceTurn() {
    currentPlayer = 1 - currentPlayer;
    selectedPoint = null;
    if (gamePhase === 'movement') {
      const firstCount = getPieceCount(PLAYER_ONE);
      const secondCount = getPieceCount(PLAYER_TWO);
      if (firstCount < 3 && secondCount < 3) {
        finishGame(null, true);
        return;
      }
      if (firstCount < 3) {
        finishGame(PLAYER_TWO);
        return;
      }
      if (secondCount < 3) {
        finishGame(PLAYER_ONE);
        return;
      }
      if (getLegalMoves(currentPlayer).length === 0) {
        finishGame(1 - currentPlayer);
        return;
      }
      if (movesWithoutCapture >= 50) {
        finishGame(null, true, 'Draw! Fifty moves passed without a capture.');
        return;
      }
    }

    if (recordPosition() >= 3) {
      finishGame(null, true, 'Draw! The same position occurred three times.');
      return;
    }

    renderBoard();
    statusElement.textContent = getTurnMessage();
    if (botMode && currentPlayer === PLAYER_TWO) scheduleBotTurn();
  }

  function requestMillCapture(point) {
    if (!hasMillAt(point, currentPlayer)) return false;
    if (getCapturablePieces(currentPlayer).length === 0) {
      advanceTurn();
      return true;
    }
    millCapturePending = true;
    selectedPoint = null;
    renderBoard();
    statusElement.textContent = getTurnMessage();
    if (botMode && currentPlayer === PLAYER_TWO) scheduleBotTurn();
    return true;
  }

  function placePiece(point) {
    board[point] = currentPlayer;
    piecesInHand[currentPlayer] -= 1;
    selectedPoint = null;
    if (piecesInHand[PLAYER_ONE] === 0 && piecesInHand[PLAYER_TWO] === 0) {
      gamePhase = 'movement';
    }

    if (requestMillCapture(point)) return;
    advanceTurn();
  }

  function movePiece(from, to) {
    board[from] = null;
    board[to] = currentPlayer;
    selectedPoint = null;
    movesWithoutCapture += 1;
    if (requestMillCapture(to)) return;
    advanceTurn();
  }

  function capturePiece(point) {
    if (!getCapturablePieces(currentPlayer).includes(point)) return;
    board[point] = null;
    millCapturePending = false;
    movesWithoutCapture = 0;
    selectedPoint = null;
    advanceTurn();
  }

  function handlePointClick(point) {
    if (!gameActive || (botMode && currentPlayer === PLAYER_TWO)) return;

    if (millCapturePending) {
      if (getCapturablePieces(currentPlayer).includes(point)) capturePiece(point);
      return;
    }

    if (gamePhase === 'placement') {
      if (board[point] === null) placePiece(point);
      return;
    }

    if (selectedPoint === point) {
      selectedPoint = null;
      renderBoard();
      statusElement.textContent = getTurnMessage();
      return;
    }
    if (board[point] === currentPlayer) {
      selectedPoint = point;
      renderBoard();
      statusElement.textContent = `${names[currentPlayer]} selected point ${point + 1}.`;
      return;
    }
    if (selectedPoint !== null && getValidDestinations(selectedPoint).includes(point)) {
      movePiece(selectedPoint, point);
    }
  }

  function chooseBestCandidate(candidates) {
    const highestScore = Math.max(...candidates.map((candidate) => candidate.score));
    const bestCandidates = candidates.filter((candidate) => candidate.score === highestScore);
    return bestCandidates[Math.floor(Math.random() * bestCandidates.length)];
  }

  function chooseRandomCandidate(candidates) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function chooseBotPlacement() {
    const enemyThreats = getPotentialMillPoints(PLAYER_ONE);
    const currentThreatCount = getPotentialMillCount(PLAYER_TWO);
    const candidates = board.flatMap((piece, point) => {
      if (piece !== null) return [];
      const nextBoard = board.slice();
      nextBoard[point] = PLAYER_TWO;
      const makesMill = hasMillAt(point, PLAYER_TWO, nextBoard);
      const createsThreats = getPotentialMillCount(PLAYER_TWO, nextBoard) - currentThreatCount;
      const score = botLevel === 'hard'
        ? (makesMill ? 1000 : 0)
          + (enemyThreats.has(point) ? 240 : 0)
          + createsThreats * 80
          + ADJACENCY[point].size * 4
        : (makesMill ? 100 : 0)
          + (enemyThreats.has(point) ? 55 : 0)
          + createsThreats * 14
          + ADJACENCY[point].size;
      return [{ point, score }];
    });
    if (botLevel === 'easy') return chooseRandomCandidate(candidates).point;
    return chooseBestCandidate(candidates).point;
  }

  function chooseBotMove() {
    const legalMoves = getLegalMoves(PLAYER_TWO);
    if (botLevel === 'easy') return chooseRandomCandidate(legalMoves);

    const ownThreatCount = getPotentialMillCount(PLAYER_TWO);
    const enemyThreatCount = getPotentialMillCount(PLAYER_ONE);
    const enemyThreatPoints = getPotentialMillPoints(PLAYER_ONE);
    const candidates = legalMoves.map(({ from, to }) => {
      const nextBoard = board.slice();
      nextBoard[from] = null;
      nextBoard[to] = PLAYER_TWO;
      const makesMill = hasMillAt(to, PLAYER_TWO, nextBoard);
      const ownThreatChange = getPotentialMillCount(PLAYER_TWO, nextBoard) - ownThreatCount;
      const blockedThreats = enemyThreatPoints.has(to) ? 1 : 0;
      const enemyThreatChange = enemyThreatCount - getPotentialMillCount(PLAYER_ONE, nextBoard);
      const score = botLevel === 'hard'
        ? (makesMill ? 1000 : 0)
          + ownThreatChange * 55
          + blockedThreats * 100
          + enemyThreatChange * 60
          + getLegalMoves(PLAYER_TWO, nextBoard).length * 2
          - getLegalMoves(PLAYER_ONE, nextBoard).length
          + ADJACENCY[to].size * 4
        : (makesMill ? 100 : 0)
          + ownThreatChange * 16
          + blockedThreats * 24
          + enemyThreatChange * 12
          + ADJACENCY[to].size;
      return { from, to, score };
    });
    return chooseBestCandidate(candidates);
  }

  function chooseBotCapture() {
    const capturablePieces = getCapturablePieces(PLAYER_TWO);
    if (botLevel === 'easy') return chooseRandomCandidate(capturablePieces);

    const currentThreatCount = getPotentialMillCount(PLAYER_ONE);
    const candidates = capturablePieces.map((point) => {
      const nextBoard = board.slice();
      nextBoard[point] = null;
      const threatsRemoved = currentThreatCount - getPotentialMillCount(PLAYER_ONE, nextBoard);
      return {
        point,
        score: threatsRemoved * (botLevel === 'hard' ? 100 : 20)
          + ADJACENCY[point].size * (botLevel === 'hard' ? 5 : 1)
      };
    });
    return chooseBestCandidate(candidates).point;
  }

  function getPositionKey() {
    const boardKey = board.map((piece) => (piece === null ? '_' : String(piece))).join('');
    return `${gamePhase}:${currentPlayer}:${piecesInHand.join(',')}:${boardKey}`;
  }

  function recordPosition() {
    const key = getPositionKey();
    const occurrences = (positionOccurrences.get(key) ?? 0) + 1;
    positionOccurrences.set(key, occurrences);
    return occurrences;
  }

  function scheduleBotTurn() {
    if (!gameActive || !botMode || currentPlayer !== PLAYER_TWO || botTimer !== null) return;
    statusElement.textContent = 'Bot is thinking...';
    renderBoard();
    const scheduledGeneration = gameGeneration;
    botTimer = setTimeout(() => {
      botTimer = null;
      if (!gameActive || !botMode || currentPlayer !== PLAYER_TWO || scheduledGeneration !== gameGeneration) return;
      if (millCapturePending) {
        capturePiece(chooseBotCapture());
      } else if (gamePhase === 'placement') {
        placePiece(chooseBotPlacement());
      } else {
        const move = chooseBotMove();
        movePiece(move.from, move.to);
      }
    }, BOT_DELAY);
  }

  function cancelBotTurn() {
    gameGeneration += 1;
    if (botTimer !== null) {
      clearTimeout(botTimer);
      botTimer = null;
    }
  }

  function startGame() {
    cancelBotTurn();
    board = Array(24).fill(null);
    piecesInHand = [PIECES_PER_PLAYER, PIECES_PER_PLAYER];
    currentPlayer = PLAYER_ONE;
    gamePhase = 'placement';
    gameActive = true;
    selectedPoint = null;
    millCapturePending = false;
    movesWithoutCapture = 0;
    positionOccurrences = new Map();
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    resultElement.classList.add('hidden');
    buildBoard();
    renderBoard();
    recordPosition();
    statusElement.textContent = getTurnMessage();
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
      botLevel = button.dataset.morrisBotLevel;
      botLevelButtons.forEach((levelButton) => {
        const selected = levelButton === button;
        levelButton.classList.toggle('active', selected);
        levelButton.setAttribute('aria-pressed', String(selected));
      });
    });
  });

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const playerOneName = sanitizePlayerName(playerOneInput.value);
    const playerTwoName = sanitizePlayerName(playerTwoInput.value);
    if (!playerOneName || (!botMode && !playerTwoName)) {
      const invalidInput = playerOneName ? playerTwoInput : playerOneInput;
      invalidInput.setCustomValidity('Enter a name for each human player.');
      invalidInput.reportValidity();
      invalidInput.focus();
      return;
    }

    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    playerOneInput.value = playerOneName;
    if (!botMode) playerTwoInput.value = playerTwoName;
    names = [playerOneName, botMode ? 'Bot' : playerTwoName];
    startGame();
  });

  [playerOneInput, playerTwoInput].forEach((input) => {
    input.addEventListener('input', () => input.setCustomValidity(''));
  });

  multiplayerModeButton.addEventListener('click', () => setOpponentType('multiplayer'));
  botModeButton.addEventListener('click', () => setOpponentType('bot'));
  document.getElementById('morrisNewGame').addEventListener('click', startGame);
  document.getElementById('morrisChangePlayers').addEventListener('click', () => {
    cancelBotTurn();
    gameActive = false;
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });

  buildBoard();
  renderBoard();
  setOpponentType('multiplayer');
})();
