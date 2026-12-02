(() => {
  const BOX_ROWS = 5;
  const BOX_COLUMNS = 5;
  const DOT_GAP = 100;
  const MARGIN = 50;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PLAYER_COLORS = ['#38bdf8', '#fb7185'];
  const setupPanel = document.getElementById('dotsSetup');
  const setupForm = document.getElementById('dotsSetupForm');
  const playerOneInput = document.getElementById('dotsPlayerOne');
  const playerTwoInput = document.getElementById('dotsPlayerTwo');
  const multiplayerModeButton = document.getElementById('dotsMultiplayerMode');
  const botModeButton = document.getElementById('dotsBotMode');
  const opponentNameField = document.getElementById('dotsOpponentNameField');
  const gamePanel = document.getElementById('dotsGame');
  const boardElement = document.getElementById('dotsBoard');
  const statusElement = document.getElementById('dotsStatus');
  const resultElement = document.getElementById('dotsResult');
  const playerCards = [
    document.getElementById('dotsPlayerOneCard'),
    document.getElementById('dotsPlayerTwoCard')
  ];
  const playerNameElements = [
    document.getElementById('dotsPlayerOneName'),
    document.getElementById('dotsPlayerTwoName')
  ];
  const playerScoreElements = [
    document.getElementById('dotsPlayerOneScore'),
    document.getElementById('dotsPlayerTwoScore')
  ];
  let playerNames = ['Player 1', 'Player 2'];
  let horizontalEdges = [];
  let verticalEdges = [];
  let boxes = [];
  let edgeElements = [];
  let boxElements = [];
  let scores = [0, 0];
  let currentPlayer = 0;
  let moves = 0;
  let active = false;
  let botMode = false;
  let botMoveTimer = null;
  let gameId = 0;

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function svgElement(tagName, attributes = {}) {
    const element = document.createElementNS(SVG_NS, tagName);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, String(value)));
    return element;
  }

  function buildBoard() {
    boardElement.replaceChildren();
    edgeElements = [];
    boxElements = Array.from({ length: BOX_ROWS }, () => Array(BOX_COLUMNS));

    for (let row = 0; row < BOX_ROWS; row += 1) {
      for (let column = 0; column < BOX_COLUMNS; column += 1) {
        const x = MARGIN + column * DOT_GAP;
        const y = MARGIN + row * DOT_GAP;
        const box = svgElement('rect', {
          x, y, width: DOT_GAP, height: DOT_GAP,
          class: 'dots-box'
        });
        boardElement.appendChild(box);
        boxElements[row][column] = box;
      }
    }

    horizontalEdges = Array.from({ length: BOX_ROWS + 1 }, () => Array(BOX_COLUMNS).fill(null));
    verticalEdges = Array.from({ length: BOX_ROWS }, () => Array(BOX_COLUMNS + 1).fill(null));

    for (let row = 0; row <= BOX_ROWS; row += 1) {
      for (let column = 0; column < BOX_COLUMNS; column += 1) {
        const x1 = MARGIN + column * DOT_GAP;
        const y = MARGIN + row * DOT_GAP;
        const edge = createEdge('horizontal', row, column, x1, y, x1 + DOT_GAP, y);
        horizontalEdges[row][column] = null;
        edgeElements.push(edge);
        boardElement.appendChild(edge.element);
      }
    }

    for (let row = 0; row < BOX_ROWS; row += 1) {
      for (let column = 0; column <= BOX_COLUMNS; column += 1) {
        const x = MARGIN + column * DOT_GAP;
        const y1 = MARGIN + row * DOT_GAP;
        const edge = createEdge('vertical', row, column, x, y1, x, y1 + DOT_GAP);
        verticalEdges[row][column] = null;
        edgeElements.push(edge);
        boardElement.appendChild(edge.element);
      }
    }

    for (let row = 0; row <= BOX_ROWS; row += 1) {
      for (let column = 0; column <= BOX_COLUMNS; column += 1) {
        boardElement.appendChild(svgElement('circle', {
          cx: MARGIN + column * DOT_GAP,
          cy: MARGIN + row * DOT_GAP,
          r: 8,
          class: 'dots-dot',
          'aria-hidden': 'true'
        }));
      }
    }
  }

  function createEdge(orientation, row, column, x1, y1, x2, y2) {
    const element = svgElement('g', {
      class: 'dots-edge',
      'data-orientation': orientation,
      'data-row': row,
      'data-column': column,
      tabindex: 0,
      role: 'button',
      'aria-label': `${orientation} line, row ${row + 1}, column ${column + 1}`
    });
    const line = svgElement('line', {
      x1, y1, x2, y2,
      class: 'dots-edge-line',
      'aria-hidden': 'true'
    });
    const hitArea = orientation === 'horizontal'
      ? svgElement('rect', {
          x: Math.min(x1, x2),
          y: y1 - 20,
          width: Math.abs(x2 - x1),
          height: 40,
          class: 'dots-edge-hit'
        })
      : svgElement('rect', {
          x: x1 - 20,
          y: Math.min(y1, y2),
          width: 40,
          height: Math.abs(y2 - y1),
          class: 'dots-edge-hit'
        });
    element.append(line, hitArea);
    return { element, line, orientation, row, column };
  }

  function getEdgeOwner(edge) {
    return edge.orientation === 'horizontal'
      ? horizontalEdges[edge.row][edge.column]
      : verticalEdges[edge.row][edge.column];
  }

  function getBoxEdgeRefs(row, column) {
    return [
      { orientation: 'horizontal', row, column },
      { orientation: 'horizontal', row: row + 1, column },
      { orientation: 'vertical', row, column },
      { orientation: 'vertical', row, column: column + 1 }
    ];
  }

  function getAdjacentBoxCoords(edge) {
    const candidates = edge.orientation === 'horizontal'
      ? [[edge.row - 1, edge.column], [edge.row, edge.column]]
      : [[edge.row, edge.column - 1], [edge.row, edge.column]];
    return candidates.filter(([row, column]) =>
      row >= 0 && row < BOX_ROWS && column >= 0 && column < BOX_COLUMNS
    );
  }

  function isSameEdge(first, second) {
    return first.orientation === second.orientation
      && first.row === second.row
      && first.column === second.column;
  }

  function setEdgeOwner(edge, owner) {
    if (edge.orientation === 'horizontal') horizontalEdges[edge.row][edge.column] = owner;
    else verticalEdges[edge.row][edge.column] = owner;
  }

  function updateBoard() {
    edgeElements.forEach((edge) => {
      const owner = getEdgeOwner(edge);
      const unavailable = owner !== null || !active || (botMode && currentPlayer === 1);
      edge.element.classList.toggle('is-claimed', owner !== null);
      edge.line.setAttribute('stroke', owner === null ? '#64748b' : PLAYER_COLORS[owner]);
      edge.element.setAttribute('aria-disabled', String(unavailable));
      edge.element.setAttribute('tabindex', unavailable ? '-1' : '0');
      edge.element.setAttribute('aria-label', owner === null
        ? `${edge.orientation} line, row ${edge.row + 1}, column ${edge.column + 1}, available`
        : `${edge.orientation} line, row ${edge.row + 1}, column ${edge.column + 1}, claimed by ${playerNames[owner]}`);
    });

    boxes.forEach((row, rowIndex) => {
      row.forEach((owner, columnIndex) => {
        const box = boxElements[rowIndex][columnIndex];
        box.setAttribute('fill', owner === null ? '#0f172a' : PLAYER_COLORS[owner]);
        box.setAttribute('fill-opacity', owner === null ? '0' : '1');
        box.setAttribute('aria-label', owner === null ? 'Unclaimed box' : `Box claimed by ${playerNames[owner]}`);
      });
    });
  }

  function updateScoreboard() {
    playerNames.forEach((name, index) => {
      playerNameElements[index].textContent = name;
      playerScoreElements[index].textContent = String(scores[index]);
      playerCards[index].style.setProperty('--dots-player-color', PLAYER_COLORS[index]);
      playerCards[index].classList.toggle('is-current', active && currentPlayer === index);
    });
  }

  function boxIsComplete(row, column) {
    return getBoxEdgeRefs(row, column).every((edge) => getEdgeOwner(edge) !== null);
  }

  function checkAdjacentBoxes(edge) {
    let completed = 0;
    getAdjacentBoxCoords(edge).forEach(([row, column]) => {
      if (boxes[row][column] !== null || !boxIsComplete(row, column)) return;
      boxes[row][column] = currentPlayer;
      scores[currentPlayer] += 1;
      completed += 1;
    });
    return completed;
  }

  function chooseBotMove() {
    const availableEdges = edgeElements.filter((edge) => getEdgeOwner(edge) === null);
    const evaluatedMoves = availableEdges.map((edge) => {
      const adjacentBoxes = getAdjacentBoxCoords(edge)
        .filter(([row, column]) => boxes[row][column] === null);
      const completedBoxes = adjacentBoxes.filter(([row, column]) =>
        getBoxEdgeRefs(row, column).every((side) =>
          isSameEdge(side, edge) || getEdgeOwner(side) !== null
        )
      ).length;
      const exposedBoxes = adjacentBoxes.filter(([row, column]) => {
        const ownedSides = getBoxEdgeRefs(row, column)
          .filter((side) => getEdgeOwner(side) !== null).length;
        return ownedSides === 2;
      }).length;
      return { edge, completedBoxes, exposedBoxes };
    });

    const completingMoves = evaluatedMoves.filter((move) => move.completedBoxes > 0);
    if (completingMoves.length) {
      const mostBoxes = Math.max(...completingMoves.map((move) => move.completedBoxes));
      return completingMoves.find((move) => move.completedBoxes === mostBoxes).edge;
    }

    const safeMoves = evaluatedMoves.filter((move) => move.exposedBoxes === 0);
    const choices = safeMoves.length
      ? safeMoves
      : evaluatedMoves.filter((move) => move.exposedBoxes === Math.min(
          ...evaluatedMoves.map((candidate) => candidate.exposedBoxes)
        ));
    return choices[Math.floor(Math.random() * choices.length)].edge;
  }

  function scheduleBotMove() {
    const scheduledGameId = gameId;
    botMoveTimer = setTimeout(() => {
      botMoveTimer = null;
      if (!active || !botMode || currentPlayer !== 1 || gameId !== scheduledGameId) return;
      makeMove(chooseBotMove(), true);
    }, 550);
  }

  function finishGame() {
    active = false;
    playerCards.forEach((card) => card.classList.remove('is-current'));
    const [scoreOne, scoreTwo] = scores;
    if (scoreOne === scoreTwo) {
      statusElement.textContent = `It's a tie! ${scoreOne} boxes each.`;
      resultElement.textContent = `The game is a draw: ${scoreOne}–${scoreTwo}.`;
    } else {
      const winner = scoreOne > scoreTwo ? 0 : 1;
      const loser = 1 - winner;
      statusElement.textContent = `${playerNames[winner]} wins!`;
      resultElement.textContent = `${playerNames[winner]} wins ${scores[winner]}–${scores[loser]}!`;
      window.showGameWinner(boardElement, `${playerNames[winner]} won!`);
    }
    resultElement.classList.remove('hidden');
    updateScoreboard();
  }

  function makeMove(edge, fromBot = false) {
    const isBotTurn = botMode && currentPlayer === 1;
    if (isBotTurn !== fromBot) return;
    if (!active || getEdgeOwner(edge) !== null) return;
    setEdgeOwner(edge, currentPlayer);
    moves += 1;
    const completedBoxes = checkAdjacentBoxes(edge);
    if (!completedBoxes) currentPlayer = 1 - currentPlayer;
    updateBoard();
    updateScoreboard();

    if (moves === (BOX_ROWS + 1) * BOX_COLUMNS + BOX_ROWS * (BOX_COLUMNS + 1)) {
      finishGame();
      return;
    }

    const botThinking = botMode && currentPlayer === 1;
    if (botThinking) {
      statusElement.textContent = completedBoxes
        ? `Bot completed ${completedBoxes} ${completedBoxes === 1 ? 'box' : 'boxes'} and gets another turn. Bot is thinking...`
        : 'Bot is thinking...';
      scheduleBotMove();
    } else {
      statusElement.textContent = completedBoxes
        ? `${playerNames[currentPlayer]} completed ${completedBoxes} ${completedBoxes === 1 ? 'box' : 'boxes'} and gets another turn.`
        : `${playerNames[currentPlayer]}'s turn.`;
    }
  }

  function startGame() {
    window.clearGameWinner();
    clearTimeout(botMoveTimer);
    botMoveTimer = null;
    gameId += 1;
    horizontalEdges = Array.from({ length: BOX_ROWS + 1 }, () => Array(BOX_COLUMNS).fill(null));
    verticalEdges = Array.from({ length: BOX_ROWS }, () => Array(BOX_COLUMNS + 1).fill(null));
    boxes = Array.from({ length: BOX_ROWS }, () => Array(BOX_COLUMNS).fill(null));
    scores = [0, 0];
    moves = 0;
    currentPlayer = 0;
    active = true;
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    resultElement.classList.add('hidden');
    buildBoard();
    updateBoard();
    updateScoreboard();
    statusElement.textContent = `${playerNames[currentPlayer]}'s turn.`;
  }

  setupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const firstName = sanitizePlayerName(playerOneInput.value);
    const secondName = sanitizePlayerName(playerTwoInput.value);
    if (!firstName || (!botMode && !secondName)) {
      const invalidInput = firstName ? playerTwoInput : playerOneInput;
      invalidInput.setCustomValidity('Enter a name for both players.');
      invalidInput.reportValidity();
      return;
    }
    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    playerOneInput.value = firstName;
    if (!botMode) playerTwoInput.value = secondName;
    playerNames = [firstName, botMode ? 'Bot' : secondName];
    startGame();
  });

  function setOpponentType(type) {
    botMode = type === 'bot';
    multiplayerModeButton.classList.toggle('active', !botMode);
    multiplayerModeButton.setAttribute('aria-pressed', String(!botMode));
    botModeButton.classList.toggle('active', botMode);
    botModeButton.setAttribute('aria-pressed', String(botMode));
    opponentNameField.classList.toggle('hidden', botMode);
    playerTwoInput.required = !botMode;
    playerTwoInput.disabled = botMode;
  }

  [playerOneInput, playerTwoInput].forEach((input) => {
    input.addEventListener('input', () => input.setCustomValidity(''));
  });

  boardElement.addEventListener('click', (event) => {
    const edgeElement = event.target.closest('.dots-edge');
    if (!edgeElement) return;
    makeMove({
      orientation: edgeElement.dataset.orientation,
      row: Number(edgeElement.dataset.row),
      column: Number(edgeElement.dataset.column)
    });
  });

  boardElement.addEventListener('keydown', (event) => {
    const edgeElement = event.target.closest('.dots-edge');
    if (!edgeElement || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    makeMove({
      orientation: edgeElement.dataset.orientation,
      row: Number(edgeElement.dataset.row),
      column: Number(edgeElement.dataset.column)
    });
  });

  document.getElementById('dotsNewGame').addEventListener('click', startGame);
  multiplayerModeButton.addEventListener('click', () => setOpponentType('multiplayer'));
  botModeButton.addEventListener('click', () => setOpponentType('bot'));
  document.getElementById('dotsChangePlayers').addEventListener('click', () => {
    clearTimeout(botMoveTimer);
    botMoveTimer = null;
    gameId += 1;
    active = false;
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });
  setOpponentType('multiplayer');
})();
