const menuSection = document.getElementById('mainMenu');
const ticTacToeSection = document.getElementById('ticTacToeSection');
const connectSection = document.getElementById('connectSection');
const checkersSection = document.getElementById('checkersSection');
const pongSection = document.getElementById('pongSection');
const retroSection = document.getElementById('retroSection');
const flappySection = document.getElementById('flappySection');

const screenToMenuKey = {
  'tic-tac-toe': 'tic-tac-toe',
  connect: 'connect-four',
  checkers: 'checkers',
  pong: 'pong',
  retro: 'retro',
  flappy: 'flappy'
};

let lastVisitedGame = null;

function highlightLastVisitedGameCard() {
  if (!lastVisitedGame) return;
  const gameKey = screenToMenuKey[lastVisitedGame] || lastVisitedGame;
  const card = document.querySelector(`[data-game="${gameKey}"]`);
  if (!card) return;
  card.classList.add('recent');
  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => card.classList.remove('recent'), 2000);
}

function showScreen(screen) {
  menuSection.classList.toggle('hidden', screen !== 'menu');
  ticTacToeSection.classList.toggle('hidden', screen !== 'tic-tac-toe');
  connectSection.classList.toggle('hidden', screen !== 'connect');
  checkersSection.classList.toggle('hidden', screen !== 'checkers');
  pongSection.classList.toggle('hidden', screen !== 'pong');
  retroSection.classList.toggle('hidden', screen !== 'retro');
  flappySection.classList.toggle('hidden', screen !== 'flappy');

  if (screen !== 'pong' && typeof stopPong === 'function') {
    stopPong();
  }

  if (screen !== 'checkers' && typeof stopCheckers === 'function') {
    stopCheckers();
  }

  if (screen !== 'flappy' && typeof stopFlappy === 'function') {
    stopFlappy();
  }

  if (screen === 'pong' && document.getElementById('pongEndActions')) {
    document.getElementById('pongEndActions').classList.add('hidden');
  }

  
  if (screen === 'menu') {
    const setupPanel = document.getElementById('setupPanel');
    const gameArea = document.getElementById('gameArea');
    const gameActions = document.getElementById('gameActions');
    if (setupPanel) setupPanel.classList.remove('hidden');
    if (gameArea) gameArea.classList.add('hidden');
    if (gameActions) gameActions.classList.add('hidden');
    highlightLastVisitedGameCard();
  } else if (screenToMenuKey[screen]) {
    lastVisitedGame = screen;
  }
}

// menu buttons
const menuButtons = document.querySelectorAll('[data-game]');
menuButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const selectedGame = button.dataset.game;

    if (selectedGame === 'tic-tac-toe') {
      showScreen('tic-tac-toe');
      const setupPanel = document.getElementById('setupPanel');
      const gameArea = document.getElementById('gameArea');
      const gameActions = document.getElementById('gameActions');
      if (setupPanel) setupPanel.classList.remove('hidden');
      if (gameArea) gameArea.classList.add('hidden');
      if (gameActions) gameActions.classList.add('hidden');
    } else if (selectedGame === 'pong') {
      showScreen('pong');
      if (typeof updatePongLabels === 'function') updatePongLabels();
      const pongSetup = document.getElementById('pongSetup');
      const pongStatus = document.getElementById('pongStatus');
      if (pongSetup) pongSetup.classList.remove('hidden');
      if (pongStatus) pongStatus.classList.add('hidden');
    } else if (selectedGame === 'connect-four') {
      showScreen('connect');
      const connectSetup = document.getElementById('connectSetupPanel');
      const connectGameArea = document.getElementById('connectGameArea');
      const connectGameActions = document.getElementById('connectGameActions');
      if (connectSetup) connectSetup.classList.remove('hidden');
      if (connectGameArea) connectGameArea.classList.add('hidden');
      if (connectGameActions) connectGameActions.classList.add('hidden');
    } else if (selectedGame === 'checkers') {
      showScreen('checkers');
      const checkersSetup = document.getElementById('checkersSetupPanel');
      const checkersGameArea = document.getElementById('checkersGameArea');
      const checkersGameActions = document.getElementById('checkersGameActions');
      if (checkersSetup) checkersSetup.classList.remove('hidden');
      if (checkersGameArea) checkersGameArea.classList.add('hidden');
      if (checkersGameActions) checkersGameActions.classList.add('hidden');
    } else if (selectedGame === 'retro') {
      showScreen('retro');
      if (window.retroRacer) {
        window.retroRacer.startGame();
      }
    } else if (selectedGame === 'flappy') {
      showScreen('flappy');
      if (window.flappyGame) {
        window.flappyGame.resetGame();
      }
    }
  });
});

// back buttons
const backButtons = document.querySelectorAll('[data-screen]');
backButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.screen === 'menu') {
      showScreen('menu');
    }
  });
});
