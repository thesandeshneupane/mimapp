(() => {
  const LADDERS = new Map([
    [1, 38], [4, 14], [9, 31], [21, 42], [28, 84],
    [36, 44], [51, 67], [71, 91], [80, 100]
  ]);
  const SNAKES = new Map([
    [16, 6], [47, 26], [49, 11], [56, 53], [62, 19],
    [64, 60], [87, 24], [93, 73], [95, 75], [98, 78]
  ]);
  const COLORS = ['red', 'blue'];

  const setupPanel = document.getElementById('snlSetup');
  const setupForm = document.getElementById('snlSetupForm');
  const playerNameInput = document.getElementById('snlPlayerName');
  const multiplayerModeButton = document.getElementById('snlMultiplayerMode');
  const botModeButton = document.getElementById('snlBotMode');
  const fairPlayNotice = document.getElementById('snlFairPlayNotice');
  const opponentNameField = document.getElementById('snlOpponentNameField');
  const opponentNameInput = document.getElementById('snlOpponentName');
  const setupErrorElement = document.getElementById('snlSetupError');
  const gameArea = document.getElementById('snlGameArea');
  const boardElement = document.getElementById('snlBoard');
  const currentPlayerElement = document.getElementById('snlCurrentPlayer');
  const statusElement = document.getElementById('snlStatus');
  const winnerElement = document.getElementById('snlWinner');
  const dieValueElement = document.getElementById('snlDieValue');
  const dieButton = document.getElementById('snlBoardDie');
  const dieController = window.createBoardDie({
    container: document.getElementById('snlBoardWrap'),
    button: dieButton,
    cube: document.getElementById('snlDieCube'),
    onRoll: rollDice
  });
  const playerListElement = document.getElementById('snlPlayerList');
  const rollButton = document.getElementById('snlRollButton');

  const cells = new Map();
  let opponentType = 'multiplayer';
  const state = {
    players: [],
    currentPlayerIndex: 0,
    dieValue: null,
    phase: 'setup',
    status: '',
    running: false,
    actionTimer: null
  };

  function getSquareAt(rowFromTop, column) {
    const rowFromBottom = 9 - rowFromTop;
    const offset = rowFromBottom % 2 === 0 ? column : 9 - column;
    return rowFromBottom * 10 + offset + 1;
  }

  function getSquareCenter(square) {
    const rowFromBottom = Math.floor((square - 1) / 10);
    const offset = (square - 1) % 10;
    const column = rowFromBottom % 2 === 0 ? offset : 9 - offset;
    return {
      x: 50 + column * 100,
      y: 50 + (9 - rowFromBottom) * 100
    };
  }

  function createSvgElement(tagName, attributes = {}) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tagName);
    Object.entries(attributes).forEach(([name, value]) => {
      element.setAttribute(name, String(value));
    });
    return element;
  }

  function addLadderArt(svg, fromSquare, toSquare) {
    const from = getSquareCenter(fromSquare);
    const to = getSquareCenter(toSquare);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    const alongX = dx / length;
    const alongY = dy / length;
    const acrossX = -alongY;
    const acrossY = alongX;
    const start = { x: from.x + alongX * 20, y: from.y + alongY * 20 };
    const end = { x: to.x - alongX * 20, y: to.y - alongY * 20 };
    const railOffset = 11;
    const group = createSvgElement('g', { class: 'snl-ladder-art' });

    [-1, 1].forEach((side) => {
      const offsetX = acrossX * railOffset * side;
      const offsetY = acrossY * railOffset * side;
      const railStart = { x: start.x + offsetX, y: start.y + offsetY };
      const railEnd = { x: end.x + offsetX, y: end.y + offsetY };
      const railAttributes = {
        x1: railStart.x, y1: railStart.y, x2: railEnd.x, y2: railEnd.y
      };
      group.appendChild(createSvgElement('line', { ...railAttributes, class: 'snl-ladder-outline' }));
      group.appendChild(createSvgElement('line', { ...railAttributes, class: 'snl-ladder-wood' }));
      group.appendChild(createSvgElement('line', {
        ...railAttributes,
        class: 'snl-ladder-highlight',
        x1: railStart.x + acrossX * 3,
        y1: railStart.y + acrossY * 3,
        x2: railEnd.x + acrossX * 3,
        y2: railEnd.y + acrossY * 3
      }));
    });

    const rungCount = Math.max(3, Math.min(9, Math.floor(length / 75)));
    for (let rung = 1; rung <= rungCount; rung += 1) {
      const progress = rung / (rungCount + 1);
      const center = {
        x: start.x + (end.x - start.x) * progress,
        y: start.y + (end.y - start.y) * progress
      };
      const rungStart = {
        x: center.x - acrossX * railOffset,
        y: center.y - acrossY * railOffset
      };
      const rungEnd = {
        x: center.x + acrossX * railOffset,
        y: center.y + acrossY * railOffset
      };
      const attributes = {
        x1: rungStart.x, y1: rungStart.y, x2: rungEnd.x, y2: rungEnd.y
      };
      group.appendChild(createSvgElement('line', { ...attributes, class: 'snl-rung-outline' }));
      group.appendChild(createSvgElement('line', { ...attributes, class: 'snl-rung-wood' }));
      group.appendChild(createSvgElement('line', {
        ...attributes,
        class: 'snl-rung-highlight',
        y1: rungStart.y - 1,
        y2: rungEnd.y - 1
      }));
    }

    svg.appendChild(group);
  }

  function addSnakeArt(svg, headSquare, tailSquare, index) {
    const head = getSquareCenter(headSquare);
    const tail = getSquareCenter(tailSquare);
    const dx = tail.x - head.x;
    const dy = tail.y - head.y;
    const length = Math.hypot(dx, dy);
    const alongX = dx / length;
    const alongY = dy / length;
    const acrossX = -alongY;
    const acrossY = alongX;
    const amplitude = Math.min(72, Math.max(25, length * 0.16));
    const pointAt = (progress, curve) => ({
      x: Math.max(24, Math.min(976, head.x + dx * progress + acrossX * curve)),
      y: Math.max(24, Math.min(976, head.y + dy * progress + acrossY * curve))
    });
    const start = { x: head.x + alongX * 13, y: head.y + alongY * 13 };
    const end = { x: tail.x - alongX * 12, y: tail.y - alongY * 12 };
    const firstBend = pointAt(0.22, amplitude);
    const secondBend = pointAt(0.34, amplitude);
    const middle = pointAt(0.5, -amplitude * 0.8);
    const thirdBend = pointAt(0.66, -amplitude);
    const fourthBend = pointAt(0.8, amplitude * 0.55);
    const path = [
      `M ${start.x} ${start.y}`,
      `C ${firstBend.x} ${firstBend.y}, ${secondBend.x} ${secondBend.y}, ${middle.x} ${middle.y}`,
      `C ${thirdBend.x} ${thirdBend.y}, ${fourthBend.x} ${fourthBend.y}, ${end.x} ${end.y}`
    ].join(' ');
    const group = createSvgElement('g', {
      class: `snl-snake-art snl-snake-art-${index}`,
      filter: 'url(#snl-board-shadow)'
    });

    group.appendChild(createSvgElement('path', { d: path, class: 'snl-snake-outline' }));
    group.appendChild(createSvgElement('path', { d: path, class: 'snl-snake-body' }));
    group.appendChild(createSvgElement('path', { d: path, class: 'snl-snake-scales' }));
    group.appendChild(createSvgElement('path', { d: path, class: 'snl-snake-spine' }));

    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const headGroup = createSvgElement('g', {
      transform: `translate(${head.x} ${head.y}) rotate(${angle})`,
      class: 'snl-snake-head'
    });
    headGroup.appendChild(createSvgElement('ellipse', { cx: 0, cy: 0, rx: 19, ry: 15, class: 'snl-snake-hood' }));
    headGroup.appendChild(createSvgElement('ellipse', { cx: 2, cy: 0, rx: 14, ry: 11, class: 'snl-snake-face' }));
    [-5, 5].forEach((eyeY) => {
      headGroup.appendChild(createSvgElement('circle', { cx: 7, cy: eyeY, r: 3.2, class: 'snl-snake-eye' }));
      headGroup.appendChild(createSvgElement('circle', { cx: 8, cy: eyeY, r: 1.4, class: 'snl-snake-pupil' }));
    });
    headGroup.appendChild(createSvgElement('path', { d: 'M 15 0 L 22 0 M 22 0 L 28 -4 M 22 0 L 28 4', class: 'snl-snake-tongue' }));
    group.appendChild(headGroup);
    svg.appendChild(group);
  }

  function buildBoardArt() {
    const svg = createSvgElement('svg', {
      class: 'snl-board-art',
      viewBox: '0 0 1000 1000',
      preserveAspectRatio: 'none',
      role: 'presentation',
      focusable: 'false',
      'aria-hidden': 'true'
    });
    const defs = createSvgElement('defs');
    const woodGradient = createSvgElement('linearGradient', { id: 'snl-ladder-gradient', x1: '0', y1: '0', x2: '1', y2: '1' });
    woodGradient.append(
      createSvgElement('stop', { offset: '0%', 'stop-color': '#f6d29c' }),
      createSvgElement('stop', { offset: '48%', 'stop-color': '#c88745' }),
      createSvgElement('stop', { offset: '100%', 'stop-color': '#79451f' })
    );
    const snakeGradient = createSvgElement('linearGradient', { id: 'snl-snake-gradient', x1: '0', y1: '0', x2: '1', y2: '0' });
    snakeGradient.append(
      createSvgElement('stop', { offset: '0%', 'stop-color': '#15803d' }),
      createSvgElement('stop', { offset: '50%', 'stop-color': '#84cc16' }),
      createSvgElement('stop', { offset: '100%', 'stop-color': '#166534' })
    );
    const shadow = createSvgElement('filter', { id: 'snl-board-shadow', x: '-30%', y: '-30%', width: '160%', height: '160%' });
    shadow.appendChild(createSvgElement('feDropShadow', {
      dx: '5', dy: '7', stdDeviation: '5', 'flood-color': '#020617', 'flood-opacity': '0.72'
    }));
    defs.append(woodGradient, snakeGradient, shadow);
    svg.appendChild(defs);

    LADDERS.forEach((destination, square) => addLadderArt(svg, square, destination));
    SNAKES.forEach((destination, square) => addSnakeArt(svg, square, destination, square));
    boardElement.appendChild(svg);
  }

  function buildBoard() {
    boardElement.replaceChildren();
    cells.clear();

    for (let row = 0; row < 10; row += 1) {
      for (let column = 0; column < 10; column += 1) {
        const square = getSquareAt(row, column);
        const ladderDestination = LADDERS.get(square);
        const snakeDestination = SNAKES.get(square);
        const cell = document.createElement('div');
        cell.className = `snl-cell${(row + column) % 2 === 0 ? ' is-light' : ''}`;
        cell.dataset.square = String(square);
        cell.setAttribute('role', 'gridcell');

        const number = document.createElement('span');
        number.className = 'snl-square-number';
        number.textContent = String(square);
        cell.appendChild(number);

        if (ladderDestination) {
          cell.setAttribute('aria-label', `Square ${square}, ladder to ${ladderDestination}`);
        } else if (snakeDestination) {
          cell.setAttribute('aria-label', `Square ${square}, snake down to ${snakeDestination}`);
        } else {
          cell.setAttribute('aria-label', `Square ${square}`);
        }

        if (square === 100) cell.classList.add('is-finish');
        const tokenStack = document.createElement('span');
        tokenStack.className = 'snl-token-stack';
        tokenStack.setAttribute('aria-hidden', 'true');
        cell.appendChild(tokenStack);
        boardElement.appendChild(cell);
        cells.set(square, { cell, tokenStack });
      }
    }
    buildBoardArt();
  }

  function stopActionTimer() {
    if (state.actionTimer !== null) {
      clearTimeout(state.actionTimer);
      state.actionTimer = null;
    }
  }

  function renderPlayerList() {
    playerListElement.replaceChildren();
    state.players.forEach((player, index) => {
      const card = document.createElement('div');
      card.className = `ludo-player-card ludo-player-${player.color}${index === state.currentPlayerIndex && state.running ? ' is-active' : ''}`;

      const marker = document.createElement('span');
      marker.className = 'ludo-player-marker';
      marker.setAttribute('aria-hidden', 'true');

      const details = document.createElement('span');
      details.className = 'ludo-player-details';
      const name = document.createElement('strong');
      name.textContent = player.name;
      const position = document.createElement('span');
      const location = player.position === 0 ? 'At the start' : `Square ${player.position}`;
      position.textContent = location;
      details.append(name, position);
      card.append(marker, details);
      playerListElement.appendChild(card);
    });
  }

  function renderTokens() {
    cells.forEach(({ tokenStack }) => tokenStack.replaceChildren());
    state.players.forEach((player) => {
      if (player.position === 0) return;
      const cell = cells.get(player.position);
      if (!cell) return;
      const piece = document.createElement('span');
      piece.className = `snl-piece snl-piece-${player.color}`;
      piece.textContent = player.name.slice(0, 1).toUpperCase();
      piece.setAttribute('aria-label', `${player.name} on square ${player.position}`);
      cell.tokenStack.appendChild(piece);
    });
  }

  function renderInterface() {
    const currentPlayer = state.players[state.currentPlayerIndex];
    if (!currentPlayer) return;

    currentPlayerElement.textContent = currentPlayer.name;
    statusElement.textContent = state.status;
    dieValueElement.textContent = state.dieValue === null ? '—' : String(state.dieValue);
    winnerElement.classList.toggle('hidden', state.phase !== 'finished');
    if (state.phase === 'finished') winnerElement.textContent = `${currentPlayer.name} wins!`;

    const canRoll = state.running && state.phase === 'roll' && !currentPlayer.isBot;
    rollButton.disabled = !canRoll;
    dieController.setColor(currentPlayer.color);
    dieController.setLabel(
      `${currentPlayer.name}'s ${currentPlayer.color} die. ${state.dieValue === null ? 'Ready to roll. ' : `Showing ${state.dieValue}. `}${canRoll ? 'Click or release a drag to roll.' : 'Roll on your turn.'}`
    );
    renderPlayerList();
    renderTokens();
  }

  function finishGame(player) {
    state.running = false;
    state.phase = 'finished';
    state.currentPlayerIndex = player.index;
    state.status = `${player.name} reached square 100!`;
    stopActionTimer();
    renderInterface();
    window.showGameWinner(boardElement, `${player.name} won!`);
  }

  function finishTurn(message) {
    if (!state.running) return;
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    state.phase = 'roll';
    state.dieValue = null;
    const currentPlayer = state.players[state.currentPlayerIndex];
    state.status = message
      ? `${message} ${currentPlayer.name}'s turn.`
      : `${currentPlayer.name}'s turn. Roll the dice.`;
    renderInterface();
    if (currentPlayer.isBot) {
      state.actionTimer = setTimeout(rollDice, 650);
    }
  }

  function resolveLanding(player) {
    if (player.position === 100) {
      finishGame(player);
      return;
    }

    const ladderDestination = LADDERS.get(player.position);
    const snakeDestination = SNAKES.get(player.position);
    const destination = ladderDestination || snakeDestination;
    if (!destination) {
      finishTurn(`${player.name} is on square ${player.position}.`);
      return;
    }

    const isLadder = Boolean(ladderDestination);
    state.phase = 'moving';
    state.status = isLadder
      ? `${player.name} climbs the ladder from ${player.position} to ${destination}.`
      : `${player.name} slides down the snake from ${player.position} to ${destination}.`;
    renderInterface();
    state.actionTimer = setTimeout(() => {
      player.position = destination;
      renderInterface();
      if (destination === 100) finishGame(player);
      else finishTurn(`${player.name} arrived at square ${destination}.`);
    }, 550);
  }

  function movePlayer(player, target) {
    if (!state.running) return;
    if (player.position >= target) {
      resolveLanding(player);
      return;
    }

    player.position += 1;
    renderInterface();
    state.actionTimer = setTimeout(() => movePlayer(player, target), 110);
  }

  function rollDice() {
    if (!state.running || state.phase !== 'roll') return;
    const player = state.players[state.currentPlayerIndex];
    state.phase = 'moving';
    state.dieValue = Math.floor(Math.random() * 6) + 1;
    const target = player.position + state.dieValue;
    if (target > 100) {
      state.status = `${player.name} rolled ${state.dieValue} and needs an exact roll to reach 100.`;
    } else {
      state.status = `${player.name} rolled ${state.dieValue}.`;
    }
    dieController.roll(state.dieValue);
    renderInterface();

    state.actionTimer = setTimeout(() => {
      if (target > 100) finishTurn(`${player.name} stays on square ${player.position}.`);
      else movePlayer(player, target);
    }, 740);
  }

  function setOpponentType(type) {
    opponentType = type;
    const isBot = type === 'bot';
    multiplayerModeButton.classList.toggle('active', !isBot);
    multiplayerModeButton.setAttribute('aria-pressed', String(!isBot));
    botModeButton.classList.toggle('active', isBot);
    botModeButton.setAttribute('aria-pressed', String(isBot));
    opponentNameField.classList.toggle('hidden', isBot);
    opponentNameInput.required = !isBot;
    opponentNameInput.disabled = isBot;
    fairPlayNotice.classList.toggle('hidden', !isBot);
  }

  function startGame(event) {
    if (event) event.preventDefault();
    window.clearGameWinner();
    stopActionTimer();
    const playerName = playerNameInput.value.trim();
    const isBot = opponentType === 'bot';
    const opponentName = isBot ? 'Bot' : opponentNameInput.value.trim();
    if (!playerName || !opponentName) {
      setupErrorElement.textContent = 'Enter a name for each human player.';
      setupErrorElement.classList.remove('hidden');
      return;
    }

    state.players = [
      { index: 0, name: playerName, color: COLORS[0], position: 0, isBot: false },
      {
        index: 1,
        name: opponentName,
        color: COLORS[1],
        position: 0,
        isBot
      }
    ];
    state.currentPlayerIndex = 0;
    state.dieValue = null;
    state.phase = 'roll';
    state.status = `${playerName}'s turn. Roll the dice.`;
    state.running = true;
    setupErrorElement.textContent = '';
    setupErrorElement.classList.add('hidden');
    dieController.reset();
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    renderInterface();
  }

  function changeSetup() {
    stopActionTimer();
    state.running = false;
    state.phase = 'setup';
    gameArea.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  }

  buildBoard();
  setOpponentType('multiplayer');
  multiplayerModeButton.addEventListener('click', () => setOpponentType('multiplayer'));
  botModeButton.addEventListener('click', () => setOpponentType('bot'));
  setupForm.addEventListener('submit', startGame);
  rollButton.addEventListener('click', rollDice);
  document.getElementById('snlNewGame').addEventListener('click', () => startGame());
  document.getElementById('snlChangeSetup').addEventListener('click', changeSetup);
})();
