(() => {
  const boardElement = document.getElementById('arrowBoard');
  const levelValue = document.getElementById('arrowLevel');
  const countValue = document.getElementById('arrowCount');
  const turnsValue = document.getElementById('arrowTurns');
  const status = document.getElementById('arrowStatus');
  const resetButton = document.getElementById('arrowReset');
  const nextButton = document.getElementById('arrowNext');
  const startForm = document.getElementById('arrowStartForm');
  const playerNameInput = document.getElementById('arrowPlayerName');
  const playerDisplay = document.getElementById('arrowPlayerDisplay');
  const directions = [
    { x: 0, y: -1, symbol: '↑', name: 'up' },
    { x: 1, y: 0, symbol: '↑', name: 'right' },
    { x: 0, y: 1, symbol: '↑', name: 'down' },
    { x: -1, y: 0, symbol: '↑', name: 'left' }
  ];

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  let level = 1;
  let size = 3;
  let turns = 0;
  let route = [];
  let blankPositions = new Set();
  let arrows = [];
  let initialDirections = [];
  let finished = false;
  let started = false;

  function findRandomRoute(start, exit) {
    const visited = new Set();
    const path = [];

    function visit(cell) {
      const key = `${cell.x},${cell.y}`;
      visited.add(key);
      path.push(cell);
      if (cell.x === exit.x && cell.y === exit.y) return true;
      if (path.length >= size * size - 2) {
        visited.delete(key);
        path.pop();
        return false;
      }

      const neighbors = directions
        .map((direction) => ({ x: cell.x + direction.x, y: cell.y + direction.y }))
        .filter((next) => next.x >= 0 && next.y >= 0 && next.x < size && next.y < size && !visited.has(`${next.x},${next.y}`))
        .sort(() => Math.random() - 0.5);

      for (const next of neighbors) {
        if (visit(next)) return true;
      }

      visited.delete(key);
      path.pop();
      return false;
    }

    visit(start);
    return path;
  }

  function createRoute() {
    let start;
    let exit;
    do {
      start = { x: Math.floor(Math.random() * size), y: Math.floor(Math.random() * size) };
      exit = { x: Math.floor(Math.random() * size), y: Math.floor(Math.random() * size) };
    } while (start.x === exit.x && start.y === exit.y || Math.abs(start.x - exit.x) + Math.abs(start.y - exit.y) < Math.max(2, size - 1));

    return findRandomRoute(start, exit);
  }

  function getDirection(from, to) {
    return directions.findIndex((direction) =>
      direction.x === to.x - from.x && direction.y === to.y - from.y
    );
  }

  function createLevel() {
    window.clearGameWinner();
    size = Math.min(7, level + 2);
    turns = 0;
    finished = false;
    nextButton.hidden = true;
    route = createRoute();
    arrows = route.slice(0, -1).map((cell, index) => ({
      ...cell,
      correctDirection: getDirection(cell, route[index + 1]),
      direction: 0,
      isStart: index === 0,
      isRoute: true,
      isLocked: false
    }));

    const routePositions = new Set(route.map((cell) => `${cell.x},${cell.y}`));
    const offRouteCells = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (!routePositions.has(`${x},${y}`)) offRouteCells.push({ x, y });
      }
    }

    offRouteCells.sort(() => Math.random() - 0.5);
    const blankRatio = Math.max(0.15, 0.4 - (level - 1) * 0.05);
    const blankCount = Math.min(offRouteCells.length - 1, Math.max(1, Math.floor(offRouteCells.length * blankRatio)));
    blankPositions = new Set(offRouteCells.slice(0, blankCount).map((cell) => `${cell.x},${cell.y}`));

    offRouteCells.forEach((cell) => {
      if (blankPositions.has(`${cell.x},${cell.y}`)) return;
      arrows.push({
        ...cell,
        correctDirection: null,
        direction: Math.floor(Math.random() * directions.length),
        isStart: false,
        isRoute: false,
        isLocked: false
      });
    });

    const lockCandidates = arrows
      .map((arrow, index) => arrow.isRoute && !arrow.isStart ? index : -1)
      .filter((index) => index >= 0)
      .sort(() => Math.random() - 0.5);
    const lockRatio = Math.max(0.08, 0.35 - (level - 1) * 0.06);
    const lockCount = lockCandidates.length >= 3 ? Math.max(1, Math.floor(lockCandidates.length * lockRatio)) : 0;
    const lockedIndexes = new Set(lockCandidates.slice(0, lockCount));

    arrows.forEach((arrow, index) => {
      arrow.isLocked = arrow.isStart || lockedIndexes.has(index);
      if (!arrow.isRoute) return;
      if (arrow.isLocked) {
        arrow.direction = arrow.correctDirection;
      } else {
        const offset = 1 + Math.floor(Math.random() * 3);
        arrow.direction = (arrow.correctDirection + offset) % 4;
      }
    });
    initialDirections = arrows.map((arrow) => arrow.direction);
    levelValue.textContent = String(level);
    countValue.textContent = String(arrows.length);
    turnsValue.textContent = '0';
    status.textContent = started ? 'Rotate arrows to find the exit.' : 'Enter your name to begin.';
    renderBoard();
    updateTrail();
  }

  function renderBoard() {
    boardElement.replaceChildren();
    boardElement.style.setProperty('--board-size', String(size));

    const arrowByPosition = new Map(arrows.map((arrow, index) => [`${arrow.x},${arrow.y}`, { arrow, index }]));
    const exit = route.at(-1);

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const entry = arrowByPosition.get(`${x},${y}`);
        if (x === exit.x && y === exit.y) {
          const exitTile = document.createElement('div');
          exitTile.className = 'arrowahead-tile arrowahead-exit';
          exitTile.innerHTML = '<span class="arrowahead-marker">EXIT</span><span aria-hidden="true">◆</span>';
          exitTile.setAttribute('aria-label', 'Exit');
          boardElement.append(exitTile);
          continue;
        }

        if (!entry) {
          const gap = document.createElement('div');
          gap.className = 'arrowahead-tile arrowahead-gap';
          gap.setAttribute('aria-label', `Blank cell, row ${y + 1}, column ${x + 1}`);
          boardElement.append(gap);
          continue;
        }

        const { arrow, index } = entry;
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `arrowahead-tile arrowahead-arrow${arrow.isLocked ? ' arrowahead-locked' : ''}`;
        tile.disabled = !started || arrow.isLocked;
        tile.dataset.index = String(index);
        tile.setAttribute('aria-label', `${arrow.isStart ? 'Start. ' : ''}Row ${y + 1}, column ${x + 1}, points ${directions[arrow.direction].name}.${arrow.isLocked ? ' Locked arrow.' : ' Rotate clockwise.'}`);
        tile.innerHTML = `${arrow.isStart ? '<span class="arrowahead-marker">START</span>' : ''}<span class="arrowahead-glyph" aria-hidden="true">${directions[arrow.direction].symbol}</span>`;
        tile.querySelector('.arrowahead-glyph').style.transform = `rotate(${arrow.direction * 90}deg)`;
        tile.addEventListener('click', () => rotateArrow(index));
        boardElement.append(tile);
      }
    }
    boardElement.dataset.exit = `${exit.x},${exit.y}`;
  }

  function traceRoute() {
    const arrowByPosition = new Map(arrows.map((arrow, index) => [`${arrow.x},${arrow.y}`, { arrow, index }]));
    const exit = route.at(-1);
    const visited = new Set();
    const path = [];
    let current = arrows[0];

    while (current && path.length <= arrows.length) {
      const key = `${current.x},${current.y}`;
      if (visited.has(key)) return { path, result: 'loop' };
      visited.add(key);
      path.push(arrowByPosition.get(key).index);
      const direction = directions[current.direction];
      const nextX = current.x + direction.x;
      const nextY = current.y + direction.y;

      if (nextX === exit.x && nextY === exit.y) return { path, result: 'win' };
      if (nextX < 0 || nextY < 0 || nextX >= size || nextY >= size) return { path, result: 'edge' };
      current = arrowByPosition.get(`${nextX},${nextY}`)?.arrow;
      if (!current) return { path, result: 'blocked' };
    }
    return { path, result: 'loop' };
  }

  function updateTrail() {
    const trace = traceRoute();
    boardElement.querySelectorAll('.arrowahead-arrow').forEach((tile) => {
      tile.classList.toggle('arrowahead-trail', trace.path.includes(Number(tile.dataset.index)));
    });

    if (!started) {
      status.textContent = 'Enter your name to begin.';
      return;
    }

    if (trace.result === 'win' && !finished) {
      finished = true;
      status.textContent = `Trail complete in ${turns} ${turns === 1 ? 'rotation' : 'rotations'}.`;
      window.showGameWinner(boardElement, 'You won!');
      nextButton.hidden = false;
    } else if (!finished && trace.result === 'edge') {
      status.textContent = 'The trail ran off the board. Turn an arrow to bring it back.';
    } else if (!finished && trace.result === 'loop') {
      status.textContent = 'The trail is looping. Find the arrow that sends it around.';
    } else if (!finished && trace.result === 'blocked') {
      status.textContent = 'The trail hit a blank space. Turn an arrow to guide it back onto the route.';
    } else if (!finished) {
      status.textContent = 'Trail is moving. Keep turning arrows toward the exit.';
    }
  }

  function rotateArrow(index) {
    if (finished || arrows[index].isLocked) return;
    arrows[index].direction = (arrows[index].direction + 1) % 4;
    turns += 1;
    turnsValue.textContent = String(turns);
    const tile = boardElement.querySelector(`[data-index="${index}"]`);
    tile.querySelector('.arrowahead-glyph').style.transform = `rotate(${arrows[index].direction * 90}deg)`;
    tile.setAttribute('aria-label', `${arrows[index].isStart ? 'Start. ' : ''}Row ${arrows[index].y + 1}, column ${arrows[index].x + 1}, points ${directions[arrows[index].direction].name}. Rotate clockwise.`);
    updateTrail();
  }

  startForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const playerName = sanitizePlayerName(playerNameInput.value);
    playerNameInput.value = playerName;
    if (!playerName) {
      playerNameInput.setCustomValidity('Enter your name to begin.');
      playerNameInput.reportValidity();
      playerNameInput.focus();
      return;
    }

    playerNameInput.setCustomValidity('');
    started = true;
    startForm.hidden = true;
    status.hidden = false;
    playerDisplay.textContent = `Playing as ${playerName}`;
    playerDisplay.hidden = false;
    resetButton.disabled = false;
    renderBoard();
    updateTrail();
    boardElement.querySelector('.arrowahead-arrow:not(:disabled)')?.focus();
  });

  playerNameInput.addEventListener('input', () => playerNameInput.setCustomValidity(''));

  resetButton.addEventListener('click', () => {
    window.clearGameWinner();
    arrows.forEach((arrow, index) => { arrow.direction = initialDirections[index]; });
    turns = 0;
    finished = false;
    turnsValue.textContent = '0';
    nextButton.hidden = true;
    renderBoard();
    updateTrail();
  });

  nextButton.addEventListener('click', () => {
    level += 1;
    createLevel();
  });

  createLevel();
})();