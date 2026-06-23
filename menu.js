const menuSection = document.getElementById('mainMenu');
const ticTacToeSection = document.getElementById('ticTacToeSection');
const pongSection = document.getElementById('pongSection');
const carSection = document.getElementById('carSection');

function showScreen(screen) {
  menuSection.classList.toggle('hidden', screen !== 'menu');
  ticTacToeSection.classList.toggle('hidden', screen !== 'tic-tac-toe');
  pongSection.classList.toggle('hidden', screen !== 'pong');
  if (carSection) carSection.classList.toggle('hidden', screen !== 'car');

  if (screen !== 'pong' && typeof stopPong === 'function') {
    stopPong();
  }
  if (screen !== 'car' && typeof stopCar === 'function') {
    stopCar();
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
    } else if (selectedGame === 'car-race') {
      showScreen('car');
      if (typeof resizeCanvas === 'function') resizeCanvas();
      const carSetup = document.getElementById('carSetup');
      const carStatus = document.getElementById('carGameStatus');
      if (carSetup) carSetup.classList.remove('hidden');
      if (carStatus) carStatus.classList.add('hidden');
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
