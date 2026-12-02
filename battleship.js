(() => {
  const setupPanel = document.getElementById('battleshipSetupPanel');
  const setupForm = document.getElementById('battleshipSetupForm');
  const playerOneInput = document.getElementById('battleshipPlayerOneName');
  const playerTwoInput = document.getElementById('battleshipPlayerTwoName');
  const setupError = document.getElementById('battleshipSetupError');
  const gamePanel = document.querySelector('.battleship-panel');
  const playerTwoGroup = document.getElementById('battleshipPlayerTwoGroup');
  const difficultyGroup = document.getElementById('battleshipDifficultyGroup');
  const modeButtons = document.querySelectorAll('[data-battleship-mode]');
  const difficultyButtons = document.querySelectorAll('[data-battleship-difficulty]');
  const gameArea = document.getElementById('battleshipGameArea');
  const status = document.getElementById('battleshipStatus');
  const handoff = document.getElementById('battleshipHandoff');
  const handoffTitle = document.getElementById('battleshipHandoffTitle');
  const handoffMessage = document.getElementById('battleshipHandoffMessage');
  const handoffButton = document.getElementById('battleshipHandoffButton');
  const playPanel = document.getElementById('battleshipPlay');
  const placementControls = document.getElementById('battleshipPlacementControls');
  const placementProgress = document.getElementById('battleshipPlacementProgress');
  const rotateButton = document.getElementById('battleshipRotateButton');
  const autoPlaceButton = document.getElementById('battleshipAutoPlaceButton');
  const shipyard = document.getElementById('battleshipShipyard');
  const placementBoard = document.getElementById('battleshipPlacementBoard');
  const fleetStats = document.getElementById('battleshipFleetStats');
  const totalBoxes = document.getElementById('battleshipTotalBoxes');
  const hitsReceived = document.getElementById('battleshipHitsReceived');
  const boxesRemaining = document.getElementById('battleshipBoxesRemaining');
  const hitsScoredLabel = document.getElementById('battleshipHitsScoredLabel');
  const hitsScored = document.getElementById('battleshipHitsScored');
  const ownBoardPanel = document.getElementById('battleshipOwnBoardPanel');
  const ownBoardTitle = document.getElementById('battleshipOwnBoardTitle');
  const ownBoard = document.getElementById('battleshipOwnBoard');
  const battlePanel = document.getElementById('battleshipBattlePanel');
  const targetTitle = document.getElementById('battleshipTargetTitle');
  const targetBoard = document.getElementById('battleshipTargetBoard');
  const gameActions = document.getElementById('battleshipGameActions');
  const newGameButton = document.getElementById('battleshipNewGameButton');

  const BOARD_SIZE = 10;
  const SHIP_TYPES = [
    { name: 'Carrier', size: 5 },
    { name: 'Battleship', size: 4 },
    { name: 'Cruiser', size: 3 },
    { name: 'Submarine', size: 3 },
    { name: 'Destroyer', size: 2 }
  ];
  const TOTAL_SHIP_BOXES = SHIP_TYPES.reduce((total, ship) => total + ship.size, 0);

  let players = [];
  let placingPlayer = 0;
  let currentPlayer = 0;
  let selectedShipIndex = null;
  let orientation = 'horizontal';
  let gameMode = 'multiplayer';
  let difficulty = 'easy';
  let phase = 'setup';
  let botTargetHits = [];
  let botKnownSunkShipIds = new Set();

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function createPlayer(name) {
    return {
      name,
      ships: SHIP_TYPES.map((ship) => ({ ...ship, cells: [] })),
      board: Array(BOARD_SIZE * BOARD_SIZE).fill(null),
      shots: Array(BOARD_SIZE * BOARD_SIZE).fill(null)
    };
  }

  function cellLabel(index) {
    return `${String.fromCharCode(65 + index % BOARD_SIZE)}${Math.floor(index / BOARD_SIZE) + 1}`;
  }

  function renderBoard(container, {
    player,
    isTarget = false,
    canPlace = false,
    showShips = true,
    impactIndex = null,
    impactType = 'hit'
  }) {
    container.replaceChildren();

    const emptyCorner = document.createElement('span');
    emptyCorner.className = 'battleship-axis corner';
    emptyCorner.setAttribute('aria-hidden', 'true');
    container.append(emptyCorner);

    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const axis = document.createElement('span');
      axis.className = 'battleship-axis';
      axis.textContent = String.fromCharCode(65 + col);
      axis.setAttribute('aria-hidden', 'true');
      container.append(axis);
    }

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      const rowAxis = document.createElement('span');
      rowAxis.className = 'battleship-axis';
      rowAxis.textContent = String(row + 1);
      rowAxis.setAttribute('aria-hidden', 'true');
      container.append(rowAxis);

      for (let col = 0; col < BOARD_SIZE; col += 1) {
        const index = row * BOARD_SIZE + col;
        const cell = document.createElement('button');
        const shipId = player.board[index];
        const shot = player.shots[index];
        cell.type = 'button';
        cell.className = 'battleship-cell';
        cell.setAttribute('aria-label', `${cellLabel(index)}${shot ? `, ${shot}` : ''}${showShips && !isTarget && shipId !== null ? ', ship' : ''}`);

        if (showShips && !isTarget && shipId !== null) {
          const ship = player.ships[shipId];
          const segment = ship.cells.indexOf(index);
          const isHorizontal = ship.cells.length < 2 ||
            Math.floor(ship.cells[0] / BOARD_SIZE) === Math.floor(ship.cells[1] / BOARD_SIZE);
          cell.classList.add(
            'ship',
            `ship-${shipId}`,
            isHorizontal ? 'ship-horizontal' : 'ship-vertical',
            segment === 0 ? 'ship-bow' : segment === ship.cells.length - 1 ? 'ship-stern' : 'ship-middle'
          );
          if (segment === Math.floor(ship.cells.length / 2)) cell.classList.add('ship-bridge');
        }
        if (shot === 'hit') cell.classList.add('hit');
        if (shot === 'miss') cell.classList.add('miss');
        if (isTarget && index === impactIndex && shot) {
          const impact = document.createElement('span');
          impact.className = `battleship-impact ${shot === 'hit' ? impactType : 'miss'}`;
          impact.setAttribute('aria-hidden', 'true');
          impact.innerHTML = '<span class="battleship-bomb"></span><span class="battleship-blast"></span>';
          cell.append(impact);
        }
        if (canPlace) {
          cell.addEventListener('click', () => placeShip(index));
          cell.addEventListener('pointerenter', () => previewShipPlacement(index));
          cell.addEventListener('focus', () => previewShipPlacement(index));
        } else if (isTarget) {
          cell.disabled = phase !== 'playing' || shot !== null;
          cell.addEventListener('click', () => fireAt(index));
        } else {
          cell.disabled = true;
        }

        container.append(cell);
      }
    }
  }

  function renderShipyard(player) {
    shipyard.replaceChildren();
    player.ships.forEach((ship, shipIndex) => {
      const placed = ship.cells.length > 0;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `battleship-ship-choice ship-type-${shipIndex}`;
      button.disabled = placed;
      button.setAttribute('aria-pressed', String(selectedShipIndex === shipIndex));
      button.setAttribute('aria-label', `${ship.name}, ${ship.size} boxes${placed ? ', placed' : ', not placed'}`);

      const name = document.createElement('span');
      name.className = 'battleship-ship-choice-name';
      name.textContent = ship.name;
      button.append(name);

      const cells = document.createElement('span');
      cells.className = 'battleship-ship-choice-cells';
      cells.setAttribute('aria-hidden', 'true');
      for (let cellIndex = 0; cellIndex < ship.size; cellIndex += 1) {
        const cell = document.createElement('span');
        cell.className = 'battleship-ship-choice-cell';
        if (cellIndex === 0) cell.classList.add('ship-choice-bow');
        if (cellIndex === ship.size - 1) cell.classList.add('ship-choice-stern');
        if (cellIndex === Math.floor(ship.size / 2)) cell.classList.add('ship-choice-bridge');
        cells.append(cell);
      }
      button.append(cells);

      const count = document.createElement('span');
      count.className = 'battleship-ship-choice-count';
      count.textContent = placed ? 'Placed' : `${ship.size} boxes`;
      button.append(count);

      button.addEventListener('click', () => {
        selectedShipIndex = shipIndex;
        updatePlacementView();
        status.textContent = `${player.name}, choose a starting square for the ${ship.name}.`;
      });
      shipyard.append(button);
    });
  }

  function previewShipPlacement(start) {
    if (phase !== 'placement' || selectedShipIndex === null) return;
    const player = players[placingPlayer];
    const ship = player.ships[selectedShipIndex];
    if (!ship) return;
    const previewCells = getShipCells(start, ship.size, orientation);
    placementBoard.querySelectorAll('.battleship-cell.preview-valid, .battleship-cell.preview-invalid').forEach((cell) => {
      cell.classList.remove('preview-valid', 'preview-invalid');
    });
    if (!previewCells) return;

    const valid = previewCells.every((index) => player.board[index] === null);
    const cellClass = valid ? 'preview-valid' : 'preview-invalid';
    const boardCells = placementBoard.querySelectorAll('.battleship-cell');
    previewCells.forEach((index) => boardCells[index]?.classList.add(cellClass));
  }

  function updatePlacementView() {
    const player = players[placingPlayer];
    const selectedShip = selectedShipIndex === null ? null : player.ships[selectedShipIndex];
    const placedCount = player.ships.filter((ship) => ship.cells.length > 0).length;
    const remainingCount = player.ships.length - placedCount;
    placementProgress.textContent = selectedShip
      ? `${player.name}: ${selectedShip.name} selected (${selectedShip.size} sections). Preview the shape on the grid, then choose a starting square. ${placedCount} of ${player.ships.length} ships placed.`
      : `${player.name}: select a ship from your fleet, then place it on the grid. ${placedCount} of ${player.ships.length} ships placed.`;
    placementBoard.classList.toggle('hidden', remainingCount === 0);
    placementControls.classList.remove('hidden');
    fleetStats.classList.add('hidden');
    ownBoardPanel.classList.add('hidden');
    battlePanel.classList.add('hidden');
    placementBoard.parentElement.classList.toggle('hidden', remainingCount === 0);
    rotateButton.textContent = `Orientation: ${orientation === 'horizontal' ? 'Horizontal' : 'Vertical'}`;
    renderShipyard(player);
    renderBoard(placementBoard, { player, canPlace: selectedShip !== null });
  }

  function showHandoff(title, message, buttonText) {
    phase = 'handoff';
    status.textContent = 'The board is hidden until the next player is ready.';
    playPanel.classList.add('hidden');
    handoff.classList.remove('hidden');
    handoffTitle.textContent = title;
    handoffMessage.textContent = message;
    handoffButton.textContent = buttonText;
  }

  function showPlacement() {
    phase = 'placement';
    handoff.classList.add('hidden');
    playPanel.classList.remove('hidden');
    placementControls.classList.remove('hidden');
    fleetStats.classList.add('hidden');
    ownBoardPanel.classList.add('hidden');
    battlePanel.classList.add('hidden');
    updatePlacementView();
    status.textContent = `${players[placingPlayer].name}, choose a ship to place.`;
  }

  function updateFleetStats(ownPlayer, opponent, playerLabel) {
    const hitCount = ownPlayer.shots.filter((shot) => shot === 'hit').length;
    const scoredHitCount = opponent.shots.filter((shot) => shot === 'hit').length;
    totalBoxes.textContent = String(TOTAL_SHIP_BOXES);
    hitsReceived.textContent = String(hitCount);
    boxesRemaining.textContent = String(TOTAL_SHIP_BOXES - hitCount);
    hitsScoredLabel.textContent = playerLabel;
    hitsScored.textContent = String(scoredHitCount);
  }

  function showOwnBoard() {
    const human = players[0];
    ownBoardTitle.textContent = `${human.name}'s Grid`;
    ownBoardPanel.classList.remove('hidden');
    battlePanel.classList.add('hidden');
    renderBoard(ownBoard, { player: human, showShips: false });
    updateFleetStats(human, players[1], 'Your hits');
  }

  function showBattle() {
    phase = 'playing';
    handoff.classList.add('hidden');
    playPanel.classList.remove('hidden');
    placementControls.classList.add('hidden');
    placementBoard.parentElement.classList.add('hidden');
    fleetStats.classList.remove('hidden');
    ownBoardPanel.classList.add('hidden');
    battlePanel.classList.remove('hidden');
    gameActions.classList.add('hidden');
    const opponent = players[1 - currentPlayer];
    status.textContent = `${players[currentPlayer].name}'s turn to fire at ${opponent.name}.`;
    targetTitle.textContent = `${players[currentPlayer].name}'s Target Grid`;
    const ownPlayer = players[currentPlayer];
    const playerLabel = gameMode === 'single' ? 'Your hits' : `${ownPlayer.name}'s hits`;
    updateFleetStats(ownPlayer, opponent, playerLabel);
    renderBoard(targetBoard, { player: opponent, isTarget: true });
  }

  function getShipCells(start, size, shipOrientation) {
    const startRow = Math.floor(start / BOARD_SIZE);
    const startCol = start % BOARD_SIZE;
    const cells = [];

    for (let offset = 0; offset < size; offset += 1) {
      const row = startRow + (shipOrientation === 'vertical' ? offset : 0);
      const col = startCol + (shipOrientation === 'horizontal' ? offset : 0);
      if (row >= BOARD_SIZE || col >= BOARD_SIZE) return null;
      cells.push(row * BOARD_SIZE + col);
    }

    return cells;
  }

  function getRandomShipCells(player, size) {
    for (let attempt = 0; attempt < 300; attempt += 1) {
      const shipOrientation = Math.random() < 0.5 ? 'horizontal' : 'vertical';
      const start = Math.floor(Math.random() * BOARD_SIZE * BOARD_SIZE);
      const cells = getShipCells(start, size, shipOrientation);
      if (cells && cells.every((index) => player.board[index] === null)) return cells;
    }
    return null;
  }

  function autoPlaceFleet(player) {
    for (let shipIndex = 0; shipIndex < player.ships.length; shipIndex += 1) {
      const cells = getRandomShipCells(player, player.ships[shipIndex].size);
      if (!cells) return false;
      player.ships[shipIndex].cells = cells;
      cells.forEach((index) => { player.board[index] = shipIndex; });
    }
    return true;
  }

  function placeShip(start) {
    if (phase !== 'placement') return;
    const player = players[placingPlayer];
    if (selectedShipIndex === null) {
      status.textContent = `${player.name}, choose a ship from the tray first.`;
      return;
    }

    const shipId = selectedShipIndex;
    const ship = player.ships[shipId];
    if (!ship) return;

    const cells = getShipCells(start, ship.size, orientation);
    if (!cells || cells.some((index) => player.board[index] !== null)) {
      status.textContent = `${players[placingPlayer].name}, that ship does not fit there. Choose another starting square.`;
      return;
    }

    ship.cells = cells;
    cells.forEach((index) => { player.board[index] = shipId; });
    selectedShipIndex = null;

    if (player.ships.every((placedShip) => placedShip.cells.length > 0)) {
      finishPlacement();
    } else {
      updatePlacementView();
      status.textContent = `${player.name}, choose another ship or auto-place the rest.`;
    }
  }

  function finishPlacement() {
    selectedShipIndex = null;
    placementControls.classList.add('hidden');
    placementBoard.parentElement.classList.add('hidden');
    if (placingPlayer === 0) {
      if (gameMode === 'single') {
        currentPlayer = 0;
        showBattle();
        return;
      }
      placingPlayer = 1;
      orientation = 'horizontal';
      showHandoff(
        `Pass to ${players[placingPlayer].name}`,
        `${players[placingPlayer].name}, place your fleet without looking at ${players[0].name}'s ships.`,
        'Ready to place ships'
      );
    } else {
      currentPlayer = 0;
      showBattle();
    }
  }

  function autoPlaceRemaining() {
    if (phase !== 'placement') return;
    const player = players[placingPlayer];
    selectedShipIndex = null;

    for (let shipIndex = 0; shipIndex < player.ships.length; shipIndex += 1) {
      const ship = player.ships[shipIndex];
      if (ship.cells.length > 0) continue;
      const cells = getRandomShipCells(player, ship.size);
      if (!cells) {
        updatePlacementView();
        status.textContent = 'Could not place the remaining ships automatically. Place them manually.';
        return;
      }
      ship.cells = cells;
      cells.forEach((index) => { player.board[index] = shipIndex; });
    }

    finishPlacement();
  }

  function fireAt(index) {
    if (phase !== 'playing') return;
    const attacker = players[currentPlayer];
    const defender = players[1 - currentPlayer];
    if (defender.shots[index] !== null) return;

    defender.shots[index] = defender.board[index] === null ? 'miss' : 'hit';
    let shipSunk = false;
    if (defender.shots[index] === 'hit') {
      const shipId = defender.board[index];
      const ship = defender.ships[shipId];
      shipSunk = ship.cells.every((cell) => defender.shots[cell] === 'hit');
      status.textContent = shipSunk
        ? `${attacker.name} hit ${cellLabel(index)} and sank ${defender.name}'s ${ship.name}! Take another shot.`
        : `${attacker.name} hit a ship at ${cellLabel(index)}! Take another shot.`;
    } else {
      status.textContent = `${attacker.name} missed at ${cellLabel(index)}.`;
    }
    const hitAgain = defender.shots[index] === 'hit';
    const shotResult = status.textContent;

    renderBoard(targetBoard, {
      player: defender,
      isTarget: true,
      impactIndex: index,
      impactType: shipSunk ? 'sunk' : 'hit'
    });
    updateFleetStats(
      attacker,
      defender,
      gameMode === 'single' ? 'Your hits' : `${attacker.name}'s hits`
    );

    const allSunk = defender.ships.every((ship) => (
      ship.cells.every((cell) => defender.shots[cell] === 'hit')
    ));
    if (allSunk) {
      phase = 'finished';
      status.textContent = `${attacker.name} wins! All of ${defender.name}'s ships have been sunk.`;
      window.showGameWinner(targetBoard, `${attacker.name} won!`);
      targetBoard.querySelectorAll('button').forEach((cell) => { cell.disabled = true; });
      gameActions.classList.remove('hidden');
      return;
    }

    if (gameMode === 'single') {
      phase = 'turnTransition';
      targetBoard.querySelectorAll('button').forEach((cell) => { cell.disabled = true; });
      window.setTimeout(() => {
        if (hitAgain) {
          showBattle();
          status.textContent = shotResult;
        } else {
          currentPlayer = 1;
          runBotTurn();
        }
      }, 900);
      return;
    }

    const nextPlayer = hitAgain ? currentPlayer : 1 - currentPlayer;
    phase = 'turnTransition';
    targetBoard.querySelectorAll('button').forEach((cell) => { cell.disabled = true; });
    window.setTimeout(() => {
      currentPlayer = nextPlayer;
      showBattle();
      if (hitAgain) status.textContent = shotResult;
    }, 900);
  }

  function getBotShot() {
    const target = players[0];
    const available = target.shots
      .map((shot, index) => shot === null ? index : -1)
      .filter((index) => index >= 0);
    if (difficulty === 'easy' || botTargetHits.length === 0 && difficulty === 'medium') {
      return available[Math.floor(Math.random() * available.length)];
    }

    if (difficulty === 'medium') {
      const neighbors = botTargetHits.flatMap((index) => {
        const row = Math.floor(index / BOARD_SIZE);
        const col = index % BOARD_SIZE;
        return [
          row > 0 ? index - BOARD_SIZE : -1,
          row < BOARD_SIZE - 1 ? index + BOARD_SIZE : -1,
          col > 0 ? index - 1 : -1,
          col < BOARD_SIZE - 1 ? index + 1 : -1
        ];
      }).filter((index) => index >= 0 && target.shots[index] === null);
      const uniqueNeighbors = [...new Set(neighbors)];
      if (uniqueNeighbors.length) {
        return uniqueNeighbors[Math.floor(Math.random() * uniqueNeighbors.length)];
      }
      return available[Math.floor(Math.random() * available.length)];
    }

    const scores = Array(BOARD_SIZE * BOARD_SIZE).fill(0);
    const remainingShips = target.ships.filter((_, shipId) => !botKnownSunkShipIds.has(shipId));
    for (const ship of remainingShips) {
      for (let start = 0; start < BOARD_SIZE * BOARD_SIZE; start += 1) {
        for (const direction of ['horizontal', 'vertical']) {
          const cells = getShipCells(start, ship.size, direction);
          if (!cells) continue;
          if (cells.some((index) => {
            const shot = target.shots[index];
            return shot === 'miss' || (shot === 'hit' && !botTargetHits.includes(index));
          })) continue;

          const touchesKnownHit = cells.some((index) => botTargetHits.includes(index));
          const weight = touchesKnownHit ? 4 : 1;
          cells.forEach((index) => {
            if (target.shots[index] === null) scores[index] += weight;
          });
        }
      }
    }

    let bestScore = -1;
    let bestShots = [];
    available.forEach((index) => {
      if (scores[index] > bestScore) {
        bestScore = scores[index];
        bestShots = [index];
      } else if (scores[index] === bestScore) {
        bestShots.push(index);
      }
    });
    return bestShots[Math.floor(Math.random() * bestShots.length)] ?? available[0];
  }

  function runBotTurn() {
    phase = 'botThinking';
    showOwnBoard();
    status.textContent = 'Bot is thinking...';
    targetBoard.querySelectorAll('button').forEach((cell) => { cell.disabled = true; });

    window.setTimeout(() => {
      const index = getBotShot();
      const human = players[0];
      const shipId = human.board[index];
      human.shots[index] = shipId === null ? 'miss' : 'hit';
      let botShotResult;

      if (shipId !== null) {
        botTargetHits.push(index);
        const ship = human.ships[shipId];
        const shipSunk = ship.cells.every((cell) => human.shots[cell] === 'hit');
        if (shipSunk) {
          botKnownSunkShipIds.add(shipId);
          botTargetHits = botTargetHits.filter((hit) => !ship.cells.includes(hit));
          botShotResult = `Bot hit ${cellLabel(index)} and sank your ${ship.name}. Bot gets another shot.`;
        } else {
          botShotResult = `Bot hit one of your ships at ${cellLabel(index)}. Bot gets another shot.`;
        }
      } else {
        botShotResult = `Bot missed at ${cellLabel(index)}.`;
      }

      renderBoard(ownBoard, { player: human, showShips: false });
      updateFleetStats(human, players[1], 'Your hits');
      status.textContent = botShotResult;

      const allSunk = human.ships.every((ship) => (
        ship.cells.every((cell) => human.shots[cell] === 'hit')
      ));
      if (allSunk) {
        phase = 'finished';
        status.textContent = `Bot wins! All of ${human.name}'s ships have been sunk.`;
        window.showGameWinner(targetBoard, 'Bot won!');
        gameActions.classList.remove('hidden');
        return;
      }

      window.setTimeout(() => {
        if (shipId !== null) {
          runBotTurn();
        } else {
          currentPlayer = 0;
          showBattle();
          status.textContent = botShotResult;
        }
      }, 900);
    }, 1100);
  }

  function startMatch(event) {
    event.preventDefault();
    setupError.classList.add('hidden');
    setupError.textContent = '';
    const playerOneName = sanitizePlayerName(playerOneInput.value);
    const playerTwoName = sanitizePlayerName(playerTwoInput.value);
    playerOneInput.value = playerOneName;
    playerTwoInput.value = playerTwoName;

    if (!playerOneName) {
      playerOneInput.setCustomValidity('Enter Player 1 name.');
      playerOneInput.reportValidity();
      playerOneInput.focus();
      return;
    }
    if (gameMode === 'multiplayer' && !playerTwoName) {
      playerTwoInput.setCustomValidity('Enter Player 2 name.');
      playerTwoInput.reportValidity();
      playerTwoInput.focus();
      return;
    }
    playerOneInput.setCustomValidity('');
    playerTwoInput.setCustomValidity('');
    window.clearGameWinner();

    players = [
      createPlayer(playerOneName),
      createPlayer(gameMode === 'single' ? 'Bot' : playerTwoName)
    ];
    if (gameMode === 'single' && !autoPlaceFleet(players[1])) {
      setupError.textContent = 'Could not prepare the bot fleet. Please try starting again.';
      setupError.classList.remove('hidden');
      return;
    }
    placingPlayer = 0;
    currentPlayer = 0;
    selectedShipIndex = null;
    orientation = 'horizontal';
    botTargetHits = [];
    botKnownSunkShipIds = new Set();
    setupPanel.classList.add('hidden');
    gameArea.classList.remove('hidden');
    gameActions.classList.add('hidden');
    gamePanel.classList.add('in-game');
    showPlacement();
  }

  function updateModeUI() {
    const singlePlayer = gameMode === 'single';
    playerTwoGroup.classList.toggle('hidden', singlePlayer);
    playerTwoInput.required = !singlePlayer;
    difficultyGroup.classList.toggle('hidden', !singlePlayer);
    playerTwoInput.setCustomValidity('');
  }

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      gameMode = button.dataset.battleshipMode;
      modeButtons.forEach((item) => item.classList.toggle('active', item === button));
      updateModeUI();
    });
  });
  difficultyButtons.forEach((button) => {
    button.addEventListener('click', () => {
      difficulty = button.dataset.battleshipDifficulty;
      difficultyButtons.forEach((item) => item.classList.toggle('active', item === button));
    });
  });
  setupForm.addEventListener('submit', startMatch);
  [playerOneInput, playerTwoInput].forEach((input) => {
    input.addEventListener('input', () => input.setCustomValidity(''));
  });
  rotateButton.addEventListener('click', () => {
    orientation = orientation === 'horizontal' ? 'vertical' : 'horizontal';
    rotateButton.textContent = `Orientation: ${orientation === 'horizontal' ? 'Horizontal' : 'Vertical'}`;
    if (phase === 'placement') updatePlacementView();
  });
  autoPlaceButton.addEventListener('click', autoPlaceRemaining);
  handoffButton.addEventListener('click', showPlacement);
  newGameButton.addEventListener('click', () => {
    phase = 'setup';
    gamePanel.classList.remove('in-game');
    gameArea.classList.add('hidden');
    setupPanel.classList.remove('hidden');
    playerOneInput.focus();
  });
  updateModeUI();
})();
