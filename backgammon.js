(() => {
  const PLAYER_ONE = 0;
  const PLAYER_TWO = 1;
  const OFF = 'off';
  const BAR = 'bar';
  const CHECKERS_PER_PLAYER = 15;
  const BOT_DELAY = 450;
  const ROLL_ANIMATION_DURATION = 900;
  const ROLL_FRAME_DURATION = 90;
  const DIE_PIPS = {
    1: ['center'],
    2: ['top-left', 'bottom-right'],
    3: ['top-left', 'center', 'bottom-right'],
    4: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    5: ['top-left', 'top-right', 'center', 'bottom-left', 'bottom-right'],
    6: ['top-left', 'top-right', 'middle-left', 'middle-right', 'bottom-left', 'bottom-right']
  };
  const TOP_POINTS = Array.from({ length: 12 }, (_, index) => index + 12);
  const BOTTOM_POINTS = Array.from({ length: 6 }, (_, index) => 11 - index)
    .concat(Array.from({ length: 6 }, (_, index) => 5 - index));
  const INITIAL_CHECKERS = [
    { point: 23, count: 2 },
    { point: 12, count: 5 },
    { point: 7, count: 3 },
    { point: 5, count: 5 }
  ];
  const PLAYER_TWO_INITIAL_CHECKERS = [
    { point: 0, count: 2 },
    { point: 11, count: 5 },
    { point: 16, count: 3 },
    { point: 18, count: 5 }
  ];

  const setupPanel = document.getElementById('backgammonSetup');
  const setupForm = document.getElementById('backgammonSetupForm');
  const playerOneInput = document.getElementById('backgammonPlayerOne');
  const playerTwoInput = document.getElementById('backgammonPlayerTwo');
  const opponentNameGroup = document.getElementById('backgammonOpponentNameGroup');
  const multiplayerModeButton = document.getElementById('backgammonMultiplayerMode');
  const botModeButton = document.getElementById('backgammonBotMode');
  const botLevelGroup = document.getElementById('backgammonBotLevelGroup');
  const botLevelButtons = document.querySelectorAll('[data-backgammon-bot-level]');
  const gamePanel = document.getElementById('backgammonGame');
  const boardElement = document.getElementById('backgammonBoard');
  const topHalf = document.getElementById('backgammonTop');
  const bottomHalf = document.getElementById('backgammonBottom');
  const diceArea = document.getElementById('backgammonDice');
  const statusElement = document.getElementById('backgammonStatus');
  const rollButton = document.getElementById('backgammonRoll');
  const resultElement = document.getElementById('backgammonResult');
  const barButtons = [
    document.getElementById('backgammonBarOne'),
    document.getElementById('backgammonBarTwo')
  ];
  const offButtons = [
    document.getElementById('backgammonOffOne'),
    document.getElementById('backgammonOffTwo')
  ];
  const playerCards = [
    document.getElementById('backgammonPlayerOneCard'),
    document.getElementById('backgammonPlayerTwoCard')
  ];
  const playerNamesElements = [
    document.getElementById('backgammonPlayerOneName'),
    document.getElementById('backgammonPlayerTwoName')
  ];
  const barCountElements = [
    document.getElementById('backgammonPlayerOneBar'),
    document.getElementById('backgammonPlayerTwoBar')
  ];
  const offCountElements = [
    document.getElementById('backgammonPlayerOneOff'),
    document.getElementById('backgammonPlayerTwoOff')
  ];
  const offTrayNames = [
    document.getElementById('backgammonOffOneName'),
    document.getElementById('backgammonOffTwoName')
  ];

  let points = Array.from({ length: 24 }, () => [0, 0]);
  let pointButtons = new Map();
  let bars = [0, 0];
  let borneOff = [0, 0];
  let names = ['Player 1', 'Player 2'];
  let currentPlayer = PLAYER_ONE;
  let gameActive = false;
  let botMode = false;
  let botLevel = 'easy';
  let diceRemaining = [];
  let isRolling = false;
  let rollInterval = null;
  let rollTimeout = null;
  let selectedSource = null;
  let pendingTimer = null;
  let gameGeneration = 0;

  function sanitizePlayerName(value) {
    return String(value ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);
  }

  function cloneState(state) {
    return {
      points: state.points.map((point) => point.slice()),
      bars: state.bars.slice(),
      borneOff: state.borneOff.slice()
    };
  }

  function getCurrentState() {
    return { points, bars, borneOff };
  }

  function getHomeRange(player) {
    return player === PLAYER_ONE ? [0, 5] : [18, 23];
  }

  function isInHomeBoard(point, player) {
    const [first, last] = getHomeRange(player);
    return point >= first && point <= last;
  }

  function allCheckersInHome(state, player) {
    if (state.bars[player] > 0) return false;
    return state.points.every((point, index) => (
      point[player] === 0 || isInHomeBoard(index, player)
    ));
  }

  function hasCheckerFartherFromOff(state, player, point) {
    if (player === PLAYER_ONE) {
      for (let index = point + 1; index <= 5; index += 1) {
        if (state.points[index][player] > 0) return true;
      }
    } else {
      for (let index = 18; index < point; index += 1) {
        if (state.points[index][player] > 0) return true;
      }
    }
    return false;
  }

  function isOpenPoint(state, point, player) {
    return state.points[point][1 - player] < 2;
  }

  function getMovesForDie(state, player, die) {
    if (state.bars[player] > 0) {
      const entryPoint = player === PLAYER_ONE ? 24 - die : die - 1;
      return isOpenPoint(state, entryPoint, player)
        ? [{ from: BAR, to: entryPoint, die }]
        : [];
    }

    const moves = [];
    state.points.forEach((pointState, from) => {
      if (pointState[player] === 0) return;
      const target = from + (player === PLAYER_ONE ? -die : die);
      if (target >= 0 && target <= 23) {
        if (isOpenPoint(state, target, player)) moves.push({ from, to: target, die });
        return;
      }

      if (!allCheckersInHome(state, player)) return;
      const distance = player === PLAYER_ONE ? from + 1 : 24 - from;
      if (die === distance || (die > distance && !hasCheckerFartherFromOff(state, player, from))) {
        moves.push({ from, to: OFF, die });
      }
    });
    return moves;
  }

  function applyMove(state, player, move) {
    const nextState = cloneState(state);
    if (move.from === BAR) {
      nextState.bars[player] -= 1;
    } else {
      nextState.points[move.from][player] -= 1;
    }

    if (move.to === OFF) {
      nextState.borneOff[player] += 1;
      return nextState;
    }

    const enemy = 1 - player;
    if (nextState.points[move.to][enemy] === 1) {
      nextState.points[move.to][enemy] = 0;
      nextState.bars[enemy] += 1;
    }
    nextState.points[move.to][player] += 1;
    return nextState;
  }

  function searchTurnSequences(state, player, dice) {
    if (dice.length === 0) return [[]];
    const possibleSequences = [];

    dice.forEach((die, dieIndex) => {
      const remainingDice = dice.filter((_, index) => index !== dieIndex);
      getMovesForDie(state, player, die).forEach((move) => {
        const nextState = applyMove(state, player, move);
        const continuations = searchTurnSequences(nextState, player, remainingDice);
        continuations.forEach((continuation) => {
          possibleSequences.push([move, ...continuation]);
        });
      });
    });

    if (possibleSequences.length === 0) return [[]];
    const mostMoves = Math.max(...possibleSequences.map((sequence) => sequence.length));
    return possibleSequences.filter((sequence) => sequence.length === mostMoves);
  }

  function getBestTurnSequences(state, player, dice) {
    if (dice.length === 0) return [[]];
    let sequences = searchTurnSequences(state, player, dice);
    if (sequences.length === 0) return [[]];

    if (dice.length === 2 && dice[0] !== dice[1] && sequences[0].length === 1) {
      const higherDie = Math.max(...dice);
      const higherDieSequences = sequences.filter((sequence) => sequence[0]?.die === higherDie);
      if (higherDieSequences.length > 0) sequences = higherDieSequences;
    }
    return sequences;
  }

  function getAvailableMoves(state, player, dice) {
    const sequences = getBestTurnSequences(state, player, dice);
    const uniqueMoves = new Map();
    sequences.forEach((sequence) => {
      if (sequence.length === 0) return;
      const move = sequence[0];
      uniqueMoves.set(`${move.from}:${move.to}:${move.die}`, move);
    });
    return Array.from(uniqueMoves.values());
  }

  function getTotalPips(state, player) {
    let pips = state.bars[player] * 25;
    state.points.forEach((point, index) => {
      const distance = player === PLAYER_ONE ? index + 1 : 24 - index;
      pips += point[player] * distance;
    });
    return pips;
  }

  function getMadePointCount(state, player) {
    return state.points.filter((point) => point[player] >= 2).length;
  }

  function getBlotCount(state, player) {
    return state.points.filter((point) => (
      point[player] === 1 && point[1 - player] === 0
    )).length;
  }

  function scoreBotSequence(sequence) {
    let simulatedState = getCurrentState();
    let hits = 0;
    let borneOffCount = 0;
    sequence.forEach((move) => {
      if (move.to === OFF) {
        borneOffCount += 1;
      } else if (simulatedState.points[move.to][PLAYER_ONE] === 1) {
        hits += 1;
      }
      simulatedState = applyMove(simulatedState, PLAYER_TWO, move);
    });

    const pipProgress = getTotalPips(getCurrentState(), PLAYER_TWO)
      - getTotalPips(simulatedState, PLAYER_TWO);
    const pointGain = getMadePointCount(simulatedState, PLAYER_TWO)
      - getMadePointCount(getCurrentState(), PLAYER_TWO);
    const blotChange = getBlotCount(simulatedState, PLAYER_TWO)
      - getBlotCount(getCurrentState(), PLAYER_TWO);
    if (botLevel === 'medium') {
      return hits * 35 + borneOffCount * 32 + pointGain * 12 - blotChange * 5 + pipProgress * 0.2;
    }
    return hits * 70
      + borneOffCount * 60
      + pointGain * 24
      - blotChange * 12
      + pipProgress * 0.45
      + simulatedState.bars[PLAYER_ONE] * 8;
  }

  function chooseBotSequence(sequences) {
    if (botLevel === 'easy') {
      return sequences[Math.floor(Math.random() * sequences.length)];
    }
    const scoredSequences = sequences.map((sequence) => ({
      sequence,
      score: scoreBotSequence(sequence)
    }));
    const bestScore = Math.max(...scoredSequences.map((entry) => entry.score));
    const bestSequences = scoredSequences.filter((entry) => entry.score === bestScore);
    return bestSequences[Math.floor(Math.random() * bestSequences.length)].sequence;
  }

  function createPointButton(point, position, rowClass) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `backgammon-point ${rowClass}`;
    button.dataset.point = String(point);
    button.style.setProperty('--backgammon-desktop-column', String(position < 6 ? position + 1 : position + 2));
    button.style.setProperty('--backgammon-mobile-row', String(position < 6 ? position + 1 : position + 2));
    button.setAttribute('aria-label', `Point ${point + 1}`);
    button.addEventListener('click', () => handlePointClick(point));

    const triangle = document.createElement('span');
    triangle.className = 'backgammon-triangle';
    triangle.setAttribute('aria-hidden', 'true');
    const stack = document.createElement('span');
    stack.className = 'backgammon-checker-stack';
    stack.setAttribute('aria-hidden', 'true');
    const count = document.createElement('span');
    count.className = 'backgammon-point-count';
    button.append(triangle, stack, count);
    pointButtons.set(point, { button, stack, count });
    return button;
  }

  function buildBoard() {
    topHalf.replaceChildren();
    bottomHalf.replaceChildren();
    pointButtons = new Map();
    TOP_POINTS.forEach((point, index) => {
      topHalf.appendChild(createPointButton(point, index, 'is-top'));
    });
    BOTTOM_POINTS.forEach((point, index) => {
      bottomHalf.appendChild(createPointButton(point, index, 'is-bottom'));
    });
  }

  function initializeState() {
    points = Array.from({ length: 24 }, () => [0, 0]);
    INITIAL_CHECKERS.forEach(({ point, count }) => {
      points[point][PLAYER_ONE] = count;
    });
    PLAYER_TWO_INITIAL_CHECKERS.forEach(({ point, count }) => {
      points[point][PLAYER_TWO] = count;
    });
    bars = [0, 0];
    borneOff = [0, 0];
    currentPlayer = PLAYER_ONE;
    diceRemaining = [];
    selectedSource = null;
  }

  function renderPoint(point) {
    const { button, stack, count } = pointButtons.get(point);
    const checkerCounts = points[point];
    const owner = checkerCounts[PLAYER_ONE] > 0 ? PLAYER_ONE
      : checkerCounts[PLAYER_TWO] > 0 ? PLAYER_TWO
        : null;
    stack.replaceChildren();
    if (owner !== null) {
      const visibleCheckers = Math.min(checkerCounts[owner], 5);
      for (let index = 0; index < visibleCheckers; index += 1) {
        const checker = document.createElement('span');
        checker.className = `backgammon-checker player-${owner + 1}`;
        stack.appendChild(checker);
      }
    }
    count.textContent = checkerCounts[PLAYER_ONE] + checkerCounts[PLAYER_TWO] > 0
      ? String(checkerCounts[PLAYER_ONE] + checkerCounts[PLAYER_TWO])
      : '';
    button.classList.toggle('has-player-one', owner === PLAYER_ONE);
    button.classList.toggle('has-player-two', owner === PLAYER_TWO);
    button.classList.toggle('is-occupied', owner !== null);
    button.classList.toggle('is-selected', selectedSource === point);
  }

  function getFirstMoves() {
    if (diceRemaining.length === 0) return [];
    return getAvailableMoves(getCurrentState(), currentPlayer, diceRemaining);
  }

  function renderDice() {
    if (isRolling) {
      diceArea.replaceChildren();
      for (let index = 0; index < 2; index += 1) {
        const face = document.createElement('span');
        face.className = 'backgammon-die';
        renderDieFace(face, Math.floor(Math.random() * 6) + 1, index, true);
        diceArea.appendChild(face);
      }
      diceArea.classList.add('is-rolling');
      diceArea.setAttribute('aria-label', 'Dice are rolling');
      return;
    }

    diceArea.classList.remove('is-rolling');
    diceArea.replaceChildren();
    diceRemaining.forEach((die, index) => {
      const face = document.createElement('span');
      face.className = 'backgammon-die';
      renderDieFace(face, die, index, false);
      diceArea.appendChild(face);
    });
    diceArea.setAttribute(
      'aria-label',
      diceRemaining.length > 0 ? `Remaining dice: ${diceRemaining.join(', ')}` : 'No dice rolled'
    );
  }

  function renderDieFace(face, value, index, rolling) {
    face.replaceChildren();
    DIE_PIPS[value].forEach((position) => {
      const pip = document.createElement('i');
      pip.className = `ludo-die-pip pip-${position}`;
      face.appendChild(pip);
    });
    face.setAttribute('role', 'img');
    face.setAttribute('aria-label', rolling ? `Rolling die ${index + 1}` : `Die ${index + 1}: ${value}`);
  }

  function updateRollingDice() {
    diceArea.querySelectorAll('.backgammon-die').forEach((face, index) => {
      renderDieFace(face, Math.floor(Math.random() * 6) + 1, index, true);
    });
  }

  function stopDiceAnimation() {
    isRolling = false;
    if (rollInterval !== null) {
      clearInterval(rollInterval);
      rollInterval = null;
    }
    if (rollTimeout !== null) {
      clearTimeout(rollTimeout);
      rollTimeout = null;
    }
  }

  function renderBoard() {
    const isHumanTurn = gameActive && !isRolling && !(botMode && currentPlayer === PLAYER_TWO);
    const legalMoves = getFirstMoves();
    const legalSources = new Set(legalMoves.map((move) => move.from));
    const legalTargets = selectedSource === null
      ? new Set()
      : new Set(legalMoves.filter((move) => move.from === selectedSource).map((move) => move.to));

    pointButtons.forEach((entry, point) => {
      renderPoint(point);
      const { button } = entry;
      const owner = points[point][PLAYER_ONE] > 0 ? PLAYER_ONE
        : points[point][PLAYER_TWO] > 0 ? PLAYER_TWO
          : null;
      button.disabled = !isHumanTurn || !legalSources.has(point) && !legalTargets.has(point);
      button.classList.toggle('is-legal-source', legalSources.has(point));
      button.classList.toggle('is-legal-target', legalTargets.has(point));
      button.setAttribute(
        'aria-label',
        `Point ${point + 1}${owner === null ? ', empty' : `, ${names[owner]}'s ${points[point][owner]} checkers`}`
      );
    });

    barButtons.forEach((button, player) => {
      const count = button.querySelector('strong');
      count.textContent = String(bars[player]);
      const sourceIsLegal = legalSources.has(BAR) && player === currentPlayer;
      const isTarget = legalTargets.has(BAR);
      button.disabled = !isHumanTurn || player !== currentPlayer || !sourceIsLegal && !isTarget;
      button.classList.toggle('is-selected', selectedSource === BAR && player === currentPlayer);
      button.classList.toggle('is-legal-source', sourceIsLegal);
      button.setAttribute(
        'aria-label',
        `${names[player]} bar, ${bars[player]} ${bars[player] === 1 ? 'checker' : 'checkers'}`
      );
    });

    offButtons.forEach((button, player) => {
      button.querySelector('b').textContent = String(borneOff[player]);
      const isTarget = player === currentPlayer && legalTargets.has(OFF);
      button.disabled = !isHumanTurn || !isTarget;
      button.classList.toggle('is-legal-target', isTarget);
      offTrayNames[player].textContent = names[player];
      playerNamesElements[player].textContent = names[player];
      barCountElements[player].textContent = String(bars[player]);
      offCountElements[player].textContent = String(borneOff[player]);
      playerCards[player].classList.toggle('is-current', gameActive && currentPlayer === player);
    });

    renderDice();
    rollButton.classList.toggle(
      'hidden',
      !gameActive || isRolling || diceRemaining.length > 0 || (botMode && currentPlayer === PLAYER_TWO)
    );
    rollButton.disabled = !isHumanTurn || diceRemaining.length > 0;
    boardElement.setAttribute('aria-label', `${names[currentPlayer]}'s turn`);
  }

  function finishGame(winner) {
    gameActive = false;
    gameGeneration += 1;
    stopDiceAnimation();
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    diceRemaining = [];
    selectedSource = null;
    renderBoard();
    statusElement.textContent = `${names[winner]} wins!`;
    resultElement.textContent = `${names[winner]} bears off all 15 checkers and wins!`;
    resultElement.classList.remove('hidden');
    window.showGameWinner(boardElement, `${names[winner]} won!`);
  }

  function scheduleTurnCallback(callback, delay) {
    if (pendingTimer !== null) clearTimeout(pendingTimer);
    const scheduledGeneration = gameGeneration;
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      if (!gameActive || scheduledGeneration !== gameGeneration) return;
      callback();
    }, delay);
  }

  function endTurn(message = '') {
    diceRemaining = [];
    selectedSource = null;
    currentPlayer = 1 - currentPlayer;
    renderBoard();
    statusElement.textContent = message || `${names[currentPlayer]}'s turn. Roll the dice.`;
    if (botMode && currentPlayer === PLAYER_TWO) {
      scheduleTurnCallback(playBotTurn, BOT_DELAY);
    }
  }

  function finishIfWon(player) {
    if (borneOff[player] < CHECKERS_PER_PLAYER) return false;
    finishGame(player);
    return true;
  }

  function performMove(move, isBot = false) {
    const previousState = getCurrentState();
    const hit = move.to !== OFF && previousState.points[move.to][1 - currentPlayer] === 1;
    const state = applyMove(previousState, currentPlayer, move);
    points = state.points;
    bars = state.bars;
    borneOff = state.borneOff;
    const dieIndex = diceRemaining.indexOf(move.die);
    if (dieIndex >= 0) diceRemaining.splice(dieIndex, 1);
    selectedSource = null;

    if (finishIfWon(currentPlayer)) return;

    const actionMessage = hit
      ? `${names[currentPlayer]} hit a blot and sent a checker to the bar.`
      : move.to === OFF
        ? `${names[currentPlayer]} bore off a checker.`
        : `${names[currentPlayer]} moved a checker.`;

    if (diceRemaining.length === 0) {
      endTurn(actionMessage);
      return;
    }

    const remainingMoves = getAvailableMoves(getCurrentState(), currentPlayer, diceRemaining);
    if (remainingMoves.length === 0) {
      endTurn(`${actionMessage} No remaining die can be played; the turn passes.`);
      return;
    }

    renderBoard();
    statusElement.textContent = isBot ? 'Bot is moving...' : actionMessage;
    if (botMode && currentPlayer === PLAYER_TWO) {
      scheduleTurnCallback(playBotTurn, BOT_DELAY);
    }
  }

  function rollDiceForTurn(isBot = false) {
    if (!gameActive || diceRemaining.length > 0 || isRolling) return;
    const firstDie = Math.floor(Math.random() * 6) + 1;
    const secondDie = Math.floor(Math.random() * 6) + 1;
    const rolledDice = firstDie === secondDie
      ? [firstDie, firstDie, firstDie, firstDie]
      : [firstDie, secondDie];
    selectedSource = null;
    isRolling = true;
    renderBoard();
    statusElement.textContent = `${names[currentPlayer]} is rolling the dice...`;
    const rollGeneration = gameGeneration;
    rollInterval = setInterval(updateRollingDice, ROLL_FRAME_DURATION);
    rollTimeout = setTimeout(() => {
      rollTimeout = null;
      if (rollInterval !== null) {
        clearInterval(rollInterval);
        rollInterval = null;
      }
      if (!gameActive || rollGeneration !== gameGeneration) {
        isRolling = false;
        return;
      }

      isRolling = false;
      diceRemaining = rolledDice;
      renderBoard();

      const bestSequences = getBestTurnSequences(getCurrentState(), currentPlayer, diceRemaining);
      if (bestSequences.length === 0 || bestSequences[0].length === 0) {
        statusElement.textContent = `${names[currentPlayer]} rolled ${firstDie} and ${secondDie}, but has no legal moves.`;
        scheduleTurnCallback(() => endTurn('No legal moves. The turn passes.'), 700);
        return;
      }

      statusElement.textContent = isBot
        ? `Bot rolled ${firstDie} and ${secondDie}.`
        : `${names[currentPlayer]} rolled ${firstDie} and ${secondDie}. Select a checker to move.`;
      if (isBot) scheduleTurnCallback(playBotTurn, BOT_DELAY);
    }, ROLL_ANIMATION_DURATION);
  }

  function playBotTurn() {
    if (!gameActive || !botMode || currentPlayer !== PLAYER_TWO) return;
    if (diceRemaining.length === 0) {
      rollDiceForTurn(true);
      return;
    }

    const sequences = getBestTurnSequences(getCurrentState(), currentPlayer, diceRemaining);
    if (sequences.length === 0 || sequences[0].length === 0) {
      endTurn('Bot has no legal moves. The turn passes.');
      return;
    }
    const move = chooseBotSequence(sequences)[0];
    performMove(move, true);
  }

  function handleSourceClick(source) {
    if (!gameActive || isRolling || diceRemaining.length === 0 || (botMode && currentPlayer === PLAYER_TWO)) return;
    if (source === BAR && bars[currentPlayer] === 0) return;
    if (typeof source === 'number' && points[source][currentPlayer] === 0) return;
    const legalMoves = getFirstMoves();
    if (!legalMoves.some((move) => move.from === source)) return;
    selectedSource = selectedSource === source ? null : source;
    renderBoard();
    if (selectedSource !== null) {
      statusElement.textContent = source === BAR
        ? `${names[currentPlayer]} must re-enter a checker from the bar.`
        : `${names[currentPlayer]} selected point ${source + 1}.`;
    } else {
      statusElement.textContent = `${names[currentPlayer]}'s turn. Select a checker.`;
    }
  }

  function handlePointClick(point) {
    if (!gameActive || isRolling || diceRemaining.length === 0 || (botMode && currentPlayer === PLAYER_TWO)) return;
    const legalMoves = getFirstMoves();
    if (selectedSource !== null) {
      const move = legalMoves.find((candidate) => (
        candidate.from === selectedSource && candidate.to === point
      ));
      if (move) {
        performMove(move);
        return;
      }
    }

    if (points[point][currentPlayer] > 0) handleSourceClick(point);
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

  function startGame() {
    window.clearGameWinner();
    gameGeneration += 1;
    stopDiceAnimation();
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    initializeState();
    gameActive = true;
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    resultElement.classList.add('hidden');
    buildBoard();
    renderBoard();
    statusElement.textContent = `${names[currentPlayer]}'s turn. Roll the dice.`;
  }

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

  barButtons.forEach((button, player) => {
    button.addEventListener('click', () => handleSourceClick(BAR));
    button.dataset.player = String(player);
  });
  offButtons.forEach((button, player) => {
    button.addEventListener('click', () => {
      if (selectedSource === null) return;
      const move = getFirstMoves().find((candidate) => (
        candidate.from === selectedSource && candidate.to === OFF
      ));
      if (move) performMove(move);
    });
    button.dataset.player = String(player);
  });
  multiplayerModeButton.addEventListener('click', () => setOpponentType('multiplayer'));
  botModeButton.addEventListener('click', () => setOpponentType('bot'));
  botLevelButtons.forEach((button) => {
    button.addEventListener('click', () => {
      botLevel = button.dataset.backgammonBotLevel;
      botLevelButtons.forEach((levelButton) => {
        const selected = levelButton === button;
        levelButton.classList.toggle('active', selected);
        levelButton.setAttribute('aria-pressed', String(selected));
      });
    });
  });
  rollButton.addEventListener('click', () => rollDiceForTurn(false));
  document.getElementById('backgammonNewGame').addEventListener('click', startGame);
  document.getElementById('backgammonChangePlayers').addEventListener('click', () => {
    gameGeneration += 1;
    stopDiceAnimation();
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    gameActive = false;
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
  });

  initializeState();
  buildBoard();
  renderBoard();
  setOpponentType('multiplayer');
})();
