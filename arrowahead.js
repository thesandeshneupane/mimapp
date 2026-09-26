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

  let level = 1;
  let size = 3;
  let turns = 0;
  let arrows = [];
  let initialDirections = [];
  let finished = false;
  let started = false;

  function makeRoute() {
    const route = [];
    for (let y = 0; y < size; y += 1) {
      const row = Array.from({ length: size }, (_, x) => ({ x, y }));
      if (y % 2 === 1) row.reverse();
      route.push(...row);
    }
    return route;
  }

  function getDirection(from, to) {
    return directions.findIndex((direction) =>
      direction.x === to.x - from.x && direction.y === to.y - from.y
    );
  }

  function createLevel() {
    size = Math.min(7, 3 + Math.floor((level - 1) / 2));
    turns = 0;
    finished = false;
    nextButton.hidden = true;
    const route = makeRoute();
    arrows = route.slice(0, -1).map((cell, index) => ({
      ...cell,
      correctDirection: getDirection(cell, route[index + 1]),
      direction: 0,
      isStart: index === 0
    }));

    arrows.forEach((arrow) => {
      const offset = 1 + Math.floor(Math.random() * 3);
      arrow.direction = (arrow.correctDirection + offset) % 4;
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
    const exit = makeRoute().at(-1);

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const entry = arrowByPosition.get(`${x},${y}`);
        if (!entry) {
          const exitTile = document.createElement('div');
          exitTile.className = 'arrowahead-tile arrowahead-exit';
          exitTile.innerHTML = '<span class="arrowahead-marker">EXIT</span><span aria-hidden="true">◆</span>';
          exitTile.setAttribute('aria-label', 'Exit');
          boardElement.append(exitTile);
          continue;
        }

        const { arrow, index } = entry;
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'arrowahead-tile arrowahead-arrow';
        tile.disabled = !started;
        tile.dataset.index = String(index);
        tile.setAttribute('aria-label', `${arrow.isStart ? 'Start. ' : ''}Row ${y + 1}, column ${x + 1}, points ${directions[arrow.direction].name}. Rotate clockwise.`);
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
    const exit = makeRoute().at(-1);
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
      nextButton.hidden = false;
    } else if (!finished && trace.result === 'edge') {
      status.textContent = 'The trail ran off the board. Turn an arrow to bring it back.';
    } else if (!finished && trace.result === 'loop') {
      status.textContent = 'The trail is looping. Find the arrow that sends it around.';
    } else if (!finished) {
      status.textContent = 'Trail is moving. Keep turning arrows toward the exit.';
    }
  }

  function rotateArrow(index) {
    if (finished) return;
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
    const playerName = playerNameInput.value.trim();
    if (!playerName) {
      playerNameInput.setCustomValidity('Enter your name to begin.');
      playerNameInput.reportValidity();
      playerNameInput.focus();
      return;
    }

    playerNameInput.setCustomValidity('');
    started = true;
    startForm.hidden = true;
    playerDisplay.textContent = `Playing as ${playerName}`;
    playerDisplay.hidden = false;
    resetButton.disabled = false;
    renderBoard();
    updateTrail();
    boardElement.querySelector('.arrowahead-arrow')?.focus();
  });

  playerNameInput.addEventListener('input', () => playerNameInput.setCustomValidity(''));

  resetButton.addEventListener('click', () => {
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