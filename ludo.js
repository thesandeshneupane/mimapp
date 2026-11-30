(() => {
  const BOARD_SIZE = 15;
  const TRACK_LENGTH = 52;
  const FINISH_PROGRESS = 59;
  const MOVE_STEP_DELAY_MS = 120;
  const CAPTURE_STEP_DELAY_MS = 65;
  const TRACK_COORDS = [
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7], [0, 8],
    [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14], [8, 14],
    [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [14, 7], [14, 6],
    [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0], [6, 0]
  ];
  const COLORS = ['red', 'green', 'yellow', 'blue'];
  const DIE_FACE_ROTATIONS = {
    1: { x: -12, y: -15, z: 0 },
    2: { x: -12, y: -105, z: 0 },
    3: { x: -102, y: -15, z: 0 },
    4: { x: 78, y: -15, z: 0 },
    5: { x: -12, y: 75, z: 0 },
    6: { x: -12, y: 165, z: 0 }
  };
  const COLOR_LABELS = {
    red: 'Red',
    green: 'Green',
    yellow: 'Yellow',
    blue: 'Blue'
  };
  const START_INDEX = { red: 0, green: 13, yellow: 26, blue: 39 };
  const SAFE_TRACK_INDEXES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const DEFAULT_PLAYER_COLORS = {
    2: ['red', 'yellow'],
    3: ['red', 'green', 'yellow'],
    4: ['red', 'green', 'yellow', 'blue']
  };
  const HOME_LANES = {
    red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
    green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
    yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
    blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]]
  };
  const YARD_COORDS = {
    red: [[1, 1], [1, 4], [4, 1], [4, 4]],
    green: [[1, 10], [1, 13], [4, 10], [4, 13]],
    yellow: [[10, 10], [10, 13], [13, 10], [13, 13]],
    blue: [[10, 1], [10, 4], [13, 1], [13, 4]]
  };

  const setupPanel = document.getElementById('ludoSetup');
  const setupForm = document.getElementById('ludoSetupForm');
  const playerCountSelect = document.getElementById('ludoPlayerCount');
  const botCountSelect = document.getElementById('ludoBotCount');
  const participantSetupElement = document.getElementById('ludoParticipantSetup');
  const setupErrorElement = document.getElementById('ludoSetupError');
  const gameArea = document.getElementById('ludoGameArea');
  const boardElement = document.getElementById('ludoBoard');
  const playerListElement = document.getElementById('ludoPlayerList');
  const currentPlayerElement = document.getElementById('ludoCurrentPlayer');
  const dieValueElement = document.getElementById('ludoDieValue');
  const boardWrapperElement = document.getElementById('ludoBoardWrap');
  const boardDieElement = document.getElementById('ludoBoardDie');
  const dieCubeElement = document.getElementById('ludoDieCube');
  const statusElement = document.getElementById('ludoStatus');
  const rollButton = document.getElementById('ludoRollButton');

  let dieOrientation = { ...DIE_FACE_ROTATIONS[1] };
  let diePosition = { left: 16.67, top: 16.67 };
  let activeDiePointer = null;

  const state = {
    players: [],
    currentPlayerIndex: 0,
    dieValue: null,
    legalTokenIndexes: [],
    phase: 'setup',
    status: '',
    running: false,
    actionTimer: null,
    cells: []
  };

  function getCellIndex(row, column) {
    return row * BOARD_SIZE + column;
  }

  function getBoardCell(row, column) {
    return state.cells[getCellIndex(row, column)];
  }

  function addCellClass(coordinates, className) {
    const [row, column] = coordinates;
    getBoardCell(row, column).classList.add(className);
  }

  function buildBoard() {
    boardElement.replaceChildren();
    state.cells = [];

    for (let index = 0; index < BOARD_SIZE * BOARD_SIZE; index += 1) {
      const row = Math.floor(index / BOARD_SIZE);
      const column = index % BOARD_SIZE;
      const cell = document.createElement('div');
      cell.className = 'ludo-cell';

      if (row < 6 && column < 6) cell.classList.add('ludo-base-red');
      else if (row < 6 && column > 8) cell.classList.add('ludo-base-green');
      else if (row > 8 && column > 8) cell.classList.add('ludo-base-yellow');
      else if (row > 8 && column < 6) cell.classList.add('ludo-base-blue');

      boardElement.appendChild(cell);
      state.cells.push(cell);
    }

    TRACK_COORDS.forEach((coordinates, index) => {
      addCellClass(coordinates, 'ludo-track');
      if (SAFE_TRACK_INDEXES.has(index)) addCellClass(coordinates, 'ludo-safe');
    });

    COLORS.forEach((color) => {
      addCellClass(TRACK_COORDS[START_INDEX[color]], `ludo-start-${color}`);
      HOME_LANES[color].forEach((coordinates) => addCellClass(coordinates, `ludo-home-lane-${color}`));
      YARD_COORDS[color].forEach((coordinates) => addCellClass(coordinates, 'ludo-yard-slot'));
    });

    addCellClass([7, 7], 'ludo-goal');
  }

  function getTokenCoordinates(player, token) {
    if (token.progress === -1) return YARD_COORDS[player.color][token.index];
    if (token.progress === FINISH_PROGRESS) return [7, 7];
    if (token.progress > TRACK_LENGTH) return HOME_LANES[player.color][token.progress - TRACK_LENGTH - 1];
    return TRACK_COORDS[(player.startIndex + token.progress) % TRACK_LENGTH];
  }

  function renderBoard() {
    state.cells.forEach((cell) => {
      cell.querySelector('.ludo-token-stack')?.remove();
    });

    if (!state.players.length) return;

    const tokensByCell = new Map();
    state.players.forEach((player, playerIndex) => {
      player.tokens.forEach((token) => {
        const [row, column] = getTokenCoordinates(player, token);
        const cellIndex = getCellIndex(row, column);
        if (!tokensByCell.has(cellIndex)) tokensByCell.set(cellIndex, []);
        tokensByCell.get(cellIndex).push({ player, playerIndex, token });
      });
    });

    tokensByCell.forEach((tokens, cellIndex) => {
      const stack = document.createElement('div');
      stack.className = `ludo-token-stack${tokens.length > 1 ? ' is-stacked' : ''}`;

      tokens.forEach(({ player, playerIndex, token }) => {
        const tokenButton = document.createElement('button');
        tokenButton.type = 'button';
        tokenButton.className = `ludo-token ludo-token-${player.color}`;
        tokenButton.textContent = String(token.index + 1);
        tokenButton.dataset.playerIndex = String(playerIndex);
        tokenButton.dataset.tokenIndex = String(token.index);
        tokenButton.disabled = !(
          state.running
          && state.phase === 'move'
          && !player.isBot
          && playerIndex === state.currentPlayerIndex
          && state.legalTokenIndexes.includes(token.index)
        );
        if (!tokenButton.disabled) tokenButton.classList.add('is-legal');
        const position = token.progress === -1 ? 'in the yard' : token.progress === FINISH_PROGRESS ? 'home' : 'on the board';
        tokenButton.setAttribute('aria-label', `${player.name}, piece ${token.index + 1}, ${position}`);
        stack.appendChild(tokenButton);
      });

      state.cells[cellIndex].appendChild(stack);
    });
  }

  function renderPlayerList() {
    playerListElement.replaceChildren();
    state.players.forEach((player, index) => {
      const card = document.createElement('div');
      card.className = `ludo-player-card ludo-player-${player.color}${index === state.currentPlayerIndex ? ' is-active' : ''}`;

      const marker = document.createElement('span');
      marker.className = 'ludo-player-marker';
      marker.setAttribute('aria-hidden', 'true');

      const details = document.createElement('span');
      details.className = 'ludo-player-details';

      const name = document.createElement('strong');
      name.textContent = player.name;

      const type = document.createElement('span');
      type.textContent = player.isBot ? 'Bot' : 'Human';

      const homeCount = document.createElement('span');
      homeCount.className = 'ludo-home-count';
      homeCount.textContent = `${player.tokens.filter((token) => token.progress === FINISH_PROGRESS).length}/4 home`;

      details.append(name, type);
      card.append(marker, details, homeCount);
      playerListElement.appendChild(card);
    });
  }

  function updateInterface() {
    const currentPlayer = state.players[state.currentPlayerIndex];
    if (!currentPlayer) return;

    currentPlayerElement.textContent = `${currentPlayer.name} (${COLOR_LABELS[currentPlayer.color]})`;
    updateDieDisplay(state.dieValue);
    statusElement.textContent = state.status;
    rollButton.disabled = !state.running || state.phase !== 'roll' || currentPlayer.isBot;
    rollButton.textContent = currentPlayer.isBot && state.running ? 'Bot is thinking…' : 'Roll Dice';
    renderPlayerList();
    renderBoard();
  }

  function stopActionTimer() {
    if (state.actionTimer !== null) {
      clearTimeout(state.actionTimer);
      state.actionTimer = null;
    }
  }

  function applyDieTransform(x, y, z) {
    dieCubeElement.style.transform = `rotateX(${x}deg) rotateY(${y}deg) rotateZ(${z}deg)`;
  }

  function updateDieDisplay(value) {
    dieValueElement.textContent = value === null ? '—' : String(value);
    const currentPlayer = state.players[state.currentPlayerIndex];
    boardDieElement.dataset.playerColor = currentPlayer.color;
    const canRoll = state.running && state.phase === 'roll' && currentPlayer && !currentPlayer.isBot;
    const instruction = canRoll
      ? 'Click or release a drag to roll.'
      : 'Drag to move and tilt it; roll on your turn.';
    boardDieElement.setAttribute(
      'aria-label',
      `${currentPlayer.name}'s ${COLOR_LABELS[currentPlayer.color]} die. ${value === null ? 'Ready to roll. ' : `Showing ${value}. `}${instruction}`
    );
  }

  function animateDieRoll(value) {
    const result = DIE_FACE_ROTATIONS[value];
    const currentTransform = getComputedStyle(dieCubeElement).transform;
    const finalTransform = `rotateX(${result.x + 720}deg) rotateY(${result.y + 1080}deg) rotateZ(${result.z + 360}deg)`;
    dieOrientation = { ...result };
    dieCubeElement.style.setProperty('--die-roll-start', currentTransform === 'none'
      ? 'rotateX(0deg) rotateY(0deg) rotateZ(0deg)'
      : currentTransform);
    dieCubeElement.style.setProperty('--die-roll-end', finalTransform);
    boardDieElement.classList.remove('is-rolling');
    void dieCubeElement.offsetWidth;
    boardDieElement.classList.add('is-rolling');
  }

  function resetBoardDie() {
    diePosition = { left: 16.67, top: 16.67 };
    dieOrientation = { ...DIE_FACE_ROTATIONS[1] };
    activeDiePointer = null;
    boardDieElement.style.left = `${diePosition.left}%`;
    boardDieElement.style.top = `${diePosition.top}%`;
    boardDieElement.classList.remove('is-rolling', 'is-dragging');
    applyDieTransform(dieOrientation.x, dieOrientation.y, dieOrientation.z);
  }

  function handleDiePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    activeDiePointer = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      startLeft: diePosition.left,
      startTop: diePosition.top,
      moved: false
    };
    boardDieElement.setPointerCapture(event.pointerId);
    boardDieElement.classList.add('is-dragging');
  }

  function handleDiePointerMove(event) {
    if (activeDiePointer && activeDiePointer.pointerId === event.pointerId) {
      const pointer = activeDiePointer;
      const totalX = event.clientX - pointer.startX;
      const totalY = event.clientY - pointer.startY;
      if (!pointer.moved && Math.hypot(totalX, totalY) > 4) pointer.moved = true;
      if (!pointer.moved) return;

      const boardBounds = boardWrapperElement.getBoundingClientRect();
      const dieBounds = boardDieElement.getBoundingClientRect();
      const halfWidth = (dieBounds.width / 2 / boardBounds.width) * 100;
      const halfHeight = (dieBounds.height / 2 / boardBounds.height) * 100;
      diePosition.left = Math.max(halfWidth, Math.min(100 - halfWidth, pointer.startLeft + (totalX / boardBounds.width) * 100));
      diePosition.top = Math.max(halfHeight, Math.min(100 - halfHeight, pointer.startTop + (totalY / boardBounds.height) * 100));
      boardDieElement.style.left = `${diePosition.left}%`;
      boardDieElement.style.top = `${diePosition.top}%`;

      const deltaX = event.clientX - pointer.lastX;
      const deltaY = event.clientY - pointer.lastY;
      dieOrientation.x = (dieOrientation.x - deltaY * 1.4) % 360;
      dieOrientation.y = (dieOrientation.y + deltaX * 1.4) % 360;
      dieOrientation.z = (dieOrientation.z + (deltaX + deltaY) * 0.3) % 360;
      applyDieTransform(dieOrientation.x, dieOrientation.y, dieOrientation.z);
      pointer.lastX = event.clientX;
      pointer.lastY = event.clientY;
      return;
    }

    if (event.pointerType !== 'mouse' || boardDieElement.classList.contains('is-rolling')) return;
    const dieBounds = boardDieElement.getBoundingClientRect();
    const offsetX = (event.clientX - dieBounds.left) / dieBounds.width - 0.5;
    const offsetY = (event.clientY - dieBounds.top) / dieBounds.height - 0.5;
    applyDieTransform(
      dieOrientation.x - offsetY * 24,
      dieOrientation.y + offsetX * 24,
      dieOrientation.z
    );
  }

  function handleDiePointerUp(event) {
    if (!activeDiePointer || activeDiePointer.pointerId !== event.pointerId) return;
    activeDiePointer = null;
    boardDieElement.classList.remove('is-dragging');
    rollDice();
  }

  function handleDiePointerCancel(event) {
    if (!activeDiePointer || activeDiePointer.pointerId !== event.pointerId) return;
    activeDiePointer = null;
    boardDieElement.classList.remove('is-dragging');
    applyDieTransform(dieOrientation.x, dieOrientation.y, dieOrientation.z);
  }

  function handleDiePointerLeave(event) {
    if (event.pointerType === 'mouse' && !activeDiePointer && !boardDieElement.classList.contains('is-rolling')) {
      applyDieTransform(dieOrientation.x, dieOrientation.y, dieOrientation.z);
    }
  }

  function getLegalTokenIndexes(player, dieValue) {
    return player.tokens
      .filter((token) => token.progress !== FINISH_PROGRESS)
      .filter((token) => token.progress === -1 ? dieValue === 6 : token.progress + dieValue <= FINISH_PROGRESS)
      .map((token) => token.index);
  }

  function beginTurn(playerIndex, extraTurn = false, message = '') {
    state.currentPlayerIndex = playerIndex;
    state.phase = 'roll';
    state.legalTokenIndexes = [];
    if (!extraTurn) state.dieValue = null;
    state.status = message || `${state.players[playerIndex].name}'s turn. Roll the dice.`;
    updateInterface();
    if (state.players[playerIndex].isBot) scheduleBotAction();
  }

  function getDestinationProgress(token, dieValue) {
    return token.progress === -1 ? 0 : token.progress + dieValue;
  }

  function getCaptureCount(player, destinationProgress) {
    if (destinationProgress > TRACK_LENGTH) return 0;
    const trackIndex = (player.startIndex + destinationProgress) % TRACK_LENGTH;
    if (SAFE_TRACK_INDEXES.has(trackIndex)) return 0;

    return state.players
      .filter((otherPlayer) => otherPlayer !== player)
      .reduce((count, otherPlayer) => count + otherPlayer.tokens.filter((token) => (
        token.progress >= 0
        && token.progress <= TRACK_LENGTH
        && (otherPlayer.startIndex + token.progress) % TRACK_LENGTH === trackIndex
      )).length, 0);
  }

  function chooseBotToken(player) {
    const moves = state.legalTokenIndexes.map((tokenIndex) => {
      const token = player.tokens[tokenIndex];
      const destination = getDestinationProgress(token, state.dieValue);
      let priority = destination;
      if (destination === FINISH_PROGRESS) priority += 10000;
      if (getCaptureCount(player, destination)) priority += 1000;
      if (token.progress === -1) priority += 100;
      if (destination >= TRACK_LENGTH) priority += 50;
      return { tokenIndex, priority };
    });

    const highestPriority = Math.max(...moves.map((move) => move.priority));
    const bestMoves = moves.filter((move) => move.priority === highestPriority);
    return bestMoves[Math.floor(Math.random() * bestMoves.length)].tokenIndex;
  }

  function scheduleBotAction() {
    stopActionTimer();
    state.actionTimer = setTimeout(() => {
      state.actionTimer = null;
      if (!state.running) return;
      if (state.phase === 'roll') {
        rollDice();
      } else if (state.phase === 'move') {
        moveToken(chooseBotToken(state.players[state.currentPlayerIndex]));
      }
    }, 650);
  }

  function resolveNoLegalMove(player, dieValue) {
    const currentPlayerIndex = state.currentPlayerIndex;
    state.phase = 'resolving';
    state.legalTokenIndexes = [];
    state.status = `${player.name} rolled ${dieValue}, but has no legal move.`;
    updateInterface();
    stopActionTimer();
    state.actionTimer = setTimeout(() => {
      state.actionTimer = null;
      if (!state.running || state.phase !== 'resolving') return;
      if (dieValue === 6) {
        beginTurn(currentPlayerIndex, true, `${player.name} rolled a 6 but could not move. Roll again.`);
      } else {
        const nextPlayerIndex = (currentPlayerIndex + 1) % state.players.length;
        beginTurn(nextPlayerIndex, false);
      }
    }, 850);
  }

  function rollDice() {
    if (!state.running || state.phase !== 'roll') return;
    const player = state.players[state.currentPlayerIndex];
    state.dieValue = Math.floor(Math.random() * 6) + 1;
    animateDieRoll(state.dieValue);
    state.legalTokenIndexes = getLegalTokenIndexes(player, state.dieValue);

    if (!state.legalTokenIndexes.length) {
      resolveNoLegalMove(player, state.dieValue);
      return;
    }

    state.phase = 'move';
    const hasOneHumanMove = !player.isBot && state.legalTokenIndexes.length === 1;
    state.status = hasOneHumanMove
      ? `${player.name} rolled ${state.dieValue}. Moving the only legal piece.`
      : `${player.name} rolled ${state.dieValue}. Select a highlighted piece.`;
    updateInterface();
    if (player.isBot) scheduleBotAction();
    else if (hasOneHumanMove) {
      const [tokenIndex] = state.legalTokenIndexes;
      state.actionTimer = setTimeout(() => {
        state.actionTimer = null;
        moveToken(tokenIndex);
      }, 350);
    }
  }

  function finishGame(winner) {
    stopActionTimer();
    state.running = false;
    state.phase = 'finished';
    state.legalTokenIndexes = [];
    state.status = `${winner.name} wins! All four pieces are home.`;
    updateInterface();
  }

  function animateTokenTo(token, destinationProgress, onComplete) {
    state.actionTimer = setTimeout(() => {
      state.actionTimer = null;
      if (!state.running || state.phase !== 'animating') return;

      token.progress = token.progress === -1 ? 0 : token.progress + 1;
      updateInterface();
      if (token.progress === destinationProgress) onComplete();
      else animateTokenTo(token, destinationProgress, onComplete);
    }, MOVE_STEP_DELAY_MS);
  }

  function animateCapturedTokens(capturedTokens, onComplete) {
    const movingTokens = capturedTokens.filter(({ token }) => token.progress >= 0);
    if (!movingTokens.length) {
      onComplete();
      return;
    }

    state.actionTimer = setTimeout(() => {
      state.actionTimer = null;
      if (!state.running || state.phase !== 'animating') return;

      movingTokens.forEach(({ token }) => {
        token.progress = token.progress === 0 ? -1 : token.progress - 1;
      });
      updateInterface();
      animateCapturedTokens(capturedTokens, onComplete);
    }, CAPTURE_STEP_DELAY_MS);
  }

  function completeMove(player, dieValue, capturedCount) {
    if (!state.running || state.phase !== 'animating') return;

    const didWin = player.tokens.every((piece) => piece.progress === FINISH_PROGRESS);
    if (didWin) {
      finishGame(player);
      return;
    }

    if (dieValue === 6) {
      const message = capturedCount
        ? `${player.name} captured ${capturedCount} piece${capturedCount === 1 ? '' : 's'} and rolled a 6. Go again.`
        : `${player.name} rolled a 6. Go again.`;
      beginTurn(state.currentPlayerIndex, true, message);
      return;
    }

    const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    const message = capturedCount
      ? `${player.name} captured ${capturedCount} piece${capturedCount === 1 ? '' : 's'}. ${state.players[nextPlayerIndex].name}'s turn.`
      : `${state.players[nextPlayerIndex].name}'s turn. Roll the dice.`;
    beginTurn(nextPlayerIndex, false, message);
  }

  function moveToken(tokenIndex) {
    const player = state.players[state.currentPlayerIndex];
    if (!state.running || state.phase !== 'move' || !state.legalTokenIndexes.includes(tokenIndex)) return;

    stopActionTimer();
    const token = player.tokens[tokenIndex];
    const dieValue = state.dieValue;
    const destinationProgress = getDestinationProgress(token, dieValue);
    const destinationTrackIndex = destinationProgress <= TRACK_LENGTH
      ? (player.startIndex + destinationProgress) % TRACK_LENGTH
      : -1;
    const capturedTokens = [];

    if (destinationTrackIndex !== -1 && !SAFE_TRACK_INDEXES.has(destinationTrackIndex)) {
      state.players.forEach((otherPlayer) => {
        if (otherPlayer === player) return;
        otherPlayer.tokens.forEach((otherToken) => {
          if (
            otherToken.progress >= 0
            && otherToken.progress <= TRACK_LENGTH
            && (otherPlayer.startIndex + otherToken.progress) % TRACK_LENGTH === destinationTrackIndex
          ) {
            capturedTokens.push({ player: otherPlayer, token: otherToken });
          }
        });
      });
    }

    state.phase = 'animating';
    state.legalTokenIndexes = [];
    state.status = `${player.name} moves piece ${token.index + 1}.`;
    updateInterface();

    animateTokenTo(token, destinationProgress, () => {
      if (!capturedTokens.length) {
        completeMove(player, dieValue, 0);
        return;
      }

      const pronoun = capturedTokens.length === 1 ? 'it' : 'them';
      state.status = `${player.name} captured ${capturedTokens.length} piece${capturedTokens.length === 1 ? '' : 's'}. Sending ${pronoun} back to the yard.`;
      updateInterface();
      animateCapturedTokens(capturedTokens, () => completeMove(player, dieValue, capturedTokens.length));
    });
  }

  function makePlayers(playerCount, botCount, participantSettings) {
    const humanCount = playerCount - botCount;
    return participantSettings.map((settings, index) => {
      const isBot = index >= humanCount;
      return {
        name: settings.name,
        color: settings.color,
        startIndex: START_INDEX[settings.color],
        isBot,
        tokens: Array.from({ length: 4 }, (_, tokenIndex) => ({
          index: tokenIndex,
          progress: -1
        }))
      };
    });
  }

  function updateParticipantColorOptions() {
    const colorSelects = [...participantSetupElement.querySelectorAll('.ludo-participant-color')];
    const selectedColors = new Set(colorSelects.map((select) => select.value));
    colorSelects.forEach((select) => {
      [...select.options].forEach((option) => {
        option.disabled = selectedColors.has(option.value) && option.value !== select.value;
      });
    });
  }

  function renderParticipantSetup() {
    const playerCount = Number(playerCountSelect.value);
    const botCount = Number(botCountSelect.value);
    const humanCount = playerCount - botCount;
    const previousSettings = [...participantSetupElement.querySelectorAll('.ludo-participant-card')].map((card) => ({
      name: card.querySelector('.ludo-participant-name').value,
      color: card.querySelector('.ludo-participant-color').value,
      isBot: card.dataset.bot === 'true',
      nameCustomized: card.querySelector('.ludo-participant-name').dataset.customized === 'true'
    }));
    const selectedColors = new Set();
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < playerCount; index += 1) {
      const isBot = index >= humanCount;
      const botNumber = index - humanCount + 1;
      const defaultName = isBot ? `Bot ${botNumber}` : '';
      const previous = previousSettings[index];
      let color = previous && COLORS.includes(previous.color) && !selectedColors.has(previous.color)
        ? previous.color
        : DEFAULT_PLAYER_COLORS[playerCount][index];
      if (selectedColors.has(color)) color = COLORS.find((candidate) => !selectedColors.has(candidate));
      selectedColors.add(color);

      const card = document.createElement('div');
      card.className = 'ludo-participant-card';
      card.dataset.bot = String(isBot);

      const title = document.createElement('strong');
      title.className = 'ludo-participant-title';
      title.textContent = isBot ? `Bot ${botNumber}` : `Player ${index + 1}`;

      const nameLabel = document.createElement('label');
      nameLabel.appendChild(document.createTextNode(`${title.textContent} name`));
      const nameInput = document.createElement('input');
      nameInput.className = 'ludo-participant-name';
      nameInput.type = 'text';
      nameInput.maxLength = 20;
      nameInput.required = true;
      nameInput.autocomplete = 'off';
      nameInput.placeholder = isBot ? 'Bot name' : 'Enter player name';
      const keepPreviousName = previous
        && previous.isBot === isBot
        && (!isBot || previous.nameCustomized);
      nameInput.value = keepPreviousName ? previous.name : defaultName;
      nameInput.dataset.customized = String(Boolean(keepPreviousName && previous.nameCustomized));
      nameInput.addEventListener('input', () => {
        nameInput.dataset.customized = 'true';
      });
      nameLabel.appendChild(nameInput);

      const colorLabel = document.createElement('label');
      colorLabel.textContent = 'Color';
      const colorSelect = document.createElement('select');
      colorSelect.className = 'ludo-participant-color';
      colorSelect.setAttribute('aria-label', `${title.textContent} color`);
      COLORS.forEach((colorName) => {
        const option = document.createElement('option');
        option.value = colorName;
        option.textContent = COLOR_LABELS[colorName];
        option.selected = colorName === color;
        colorSelect.appendChild(option);
      });
      colorSelect.addEventListener('change', updateParticipantColorOptions);
      colorLabel.appendChild(colorSelect);

      card.append(title, nameLabel, colorLabel);
      fragment.appendChild(card);
    }

    participantSetupElement.replaceChildren(fragment);
    updateParticipantColorOptions();
  }

  function getParticipantSettings(playerCount, botCount) {
    const cards = [...participantSetupElement.querySelectorAll('.ludo-participant-card')];
    const settings = cards.map((card, index) => ({
      name: card.querySelector('.ludo-participant-name').value.trim(),
      color: card.querySelector('.ludo-participant-color').value
    }));
    const usedColors = new Set();
    const hasInvalidSetting = settings.some(({ name, color }) => {
      if (!name || name.length > 20 || !COLORS.includes(color) || usedColors.has(color)) return true;
      usedColors.add(color);
      return false;
    });

    if (settings.length !== playerCount || hasInvalidSetting) {
      setupErrorElement.textContent = 'Enter a name for every player and choose a different color for each player.';
      setupErrorElement.classList.remove('hidden');
      return null;
    }
    return settings;
  }

  function startGame() {
    stopActionTimer();
    const playerCount = Number(playerCountSelect.value);
    const botCount = Number(botCountSelect.value);
    if (![2, 3, 4].includes(playerCount) || !Number.isInteger(botCount) || botCount < 0 || botCount >= playerCount) {
      setupErrorElement.textContent = 'Choose 2 to 4 players and keep at least one human player.';
      setupErrorElement.classList.remove('hidden');
      return;
    }

    const participantSettings = getParticipantSettings(playerCount, botCount);
    if (!participantSettings) return;

    resetBoardDie();
    setupErrorElement.textContent = '';
    setupErrorElement.classList.add('hidden');
    state.players = makePlayers(playerCount, botCount, participantSettings);
    state.currentPlayerIndex = 0;
    state.dieValue = null;
    state.legalTokenIndexes = [];
    state.phase = 'roll';
    state.status = `${state.players[0].name}'s turn. Roll the dice.`;
    state.running = true;
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    boardElement.setAttribute('aria-hidden', 'false');
    updateInterface();
  }

  function updateBotOptions() {
    const playerCount = Number(playerCountSelect.value);
    const previousBotCount = Number(botCountSelect.value);
    botCountSelect.replaceChildren();
    for (let count = 0; count < playerCount; count += 1) {
      const option = document.createElement('option');
      option.value = String(count);
      option.textContent = `${count} ${count === 1 ? 'bot' : 'bots'}`;
      botCountSelect.appendChild(option);
    }
    botCountSelect.value = String(Math.min(previousBotCount, playerCount - 1));
    renderParticipantSetup();
  }

  function handleTokenClick(event) {
    const tokenButton = event.target.closest('.ludo-token');
    if (!tokenButton || tokenButton.disabled || !boardElement.contains(tokenButton)) return;
    moveToken(Number(tokenButton.dataset.tokenIndex));
  }

  function handleSetupSubmit(event) {
    event.preventDefault();
    startGame();
  }

  function handleChangeSetup() {
    stopActionTimer();
    state.running = false;
    state.phase = 'setup';
    gameArea.classList.add('hidden');
    setupPanel.classList.remove('hidden');
    boardElement.setAttribute('aria-hidden', 'true');
  }

  buildBoard();
  updateBotOptions();
  playerCountSelect.addEventListener('change', updateBotOptions);
  botCountSelect.addEventListener('change', renderParticipantSetup);
  setupForm.addEventListener('submit', handleSetupSubmit);
  boardElement.addEventListener('click', handleTokenClick);
  rollButton.addEventListener('click', rollDice);
  boardDieElement.addEventListener('click', rollDice);
  boardDieElement.addEventListener('pointerdown', handleDiePointerDown);
  boardDieElement.addEventListener('pointermove', handleDiePointerMove);
  boardDieElement.addEventListener('pointerup', handleDiePointerUp);
  boardDieElement.addEventListener('pointercancel', handleDiePointerCancel);
  boardDieElement.addEventListener('pointerleave', handleDiePointerLeave);
  dieCubeElement.addEventListener('animationend', (event) => {
    if (event.animationName !== 'ludo-die-roll') return;
    boardDieElement.classList.remove('is-rolling');
    applyDieTransform(dieOrientation.x, dieOrientation.y, dieOrientation.z);
  });
  document.getElementById('ludoNewGame').addEventListener('click', startGame);
  document.getElementById('ludoChangeSetup').addEventListener('click', handleChangeSetup);
})();
