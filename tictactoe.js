(function() {
 // Tic Tac Toe logic (moved from script.js)
const ticTacToeSection = document.getElementById('ticTacToeSection');
const board = document.getElementById('board');
const status = document.getElementById('status');
const playAgainBtn = document.getElementById('playAgainBtn');
const mainMenuBtn = document.getElementById('mainMenuBtn');
const gameActions = document.getElementById('gameActions');
const modeButtons = ticTacToeSection.querySelectorAll('.mode-btn');
const difficultyButtons = ticTacToeSection.querySelectorAll('.difficulty-btn');
const cells = ticTacToeSection.querySelectorAll('.cell');
const setupPanel = document.getElementById('setupPanel');
const gameArea = document.getElementById('gameArea');
const setupForm = document.getElementById('setupForm');
const playerOneInput = document.getElementById('playerOneName');
const playerTwoInput = document.getElementById('playerTwoName');
const playerTwoGroup = document.getElementById('playerTwoGroup');
const difficultyGroup = document.getElementById('difficultyGroup');

let currentPlayer = 'X';
let gameActive = false;
let gameMode = 'multiplayer';
let difficulty = 'easy';
let gameState = Array(9).fill('');
let botThinking = false;
let playerNames = { X: 'Player X', O: 'Player O' };
let nextStartingPlayer = 'X';

function sanitizePlayerName(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

const winningCombinations = [
  [0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]
];

// winning line element
const winningLine = document.createElement('div');
winningLine.className = 'winning-line';
board.appendChild(winningLine);

function getWinningCombo(state) {
  for (const combo of winningCombinations) {
    const [a,b,c] = combo;
    if (state[a] && state[a] === state[b] && state[a] === state[c]) return combo;
  }
  return null;
}

function checkWinnerForState(state) {
  const combo = getWinningCombo(state);
  return combo ? state[combo[0]] : null;
}

function showWinningLine(combo) {
  if (!combo) {
    winningLine.classList.remove('visible');
    board.querySelectorAll('.cell.win').forEach((cell) => cell.classList.remove('win'));
    return;
  }

  const boardRect = board.getBoundingClientRect();
  const startCell = cells[combo[0]].getBoundingClientRect();
  const endCell = cells[combo[2]].getBoundingClientRect();
  const startX = startCell.left + startCell.width/2 - boardRect.left;
  const startY = startCell.top + startCell.height/2 - boardRect.top;
  const endX = endCell.left + endCell.width/2 - boardRect.left;
  const endY = endCell.top + endCell.height/2 - boardRect.top;
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const length = Math.hypot(deltaX, deltaY);
  const angle = Math.atan2(deltaY, deltaX) * (180/Math.PI);

  board.querySelectorAll('.cell.win').forEach((cell) => cell.classList.remove('win'));
  combo.forEach((index) => cells[index].classList.add('win'));

  winningLine.style.width = '0px';
  winningLine.style.left = `${startX}px`;
  winningLine.style.top = `${startY - 3}px`;
  winningLine.style.transform = `rotate(${angle}deg)`;
  winningLine.classList.add('visible');
  requestAnimationFrame(() => { winningLine.style.width = `${length}px`; });
}

function updateStatus(message) { status.textContent = message; }
function isBoardFull() { return gameState.every((c)=>c !== ''); }

function applyMove(index, player) {
  gameState[index] = player;
  const cell = cells[index];
  cell.textContent = player;
  cell.classList.add(player.toLowerCase());
}

function getEmptyIndices(state) { return state.reduce((acc,v,i)=>{ if(v==='') acc.push(i); return acc; },[]); }
function getWinningMove(state, player) {
  for (const combo of winningCombinations) {
    const values = combo.map(i=>state[i]);
    const emptyIndex = combo.find(i=>state[i]==='');
    if (emptyIndex !== undefined && values.filter(v=>v===player).length===2 && values.filter(v=>v!==player && v!=='').length===0) return emptyIndex;
  }
  return null;
}
function getRandomMove(state){ const a=getEmptyIndices(state); return a[Math.floor(Math.random()*a.length)]; }

function minimax(state, depth, maximizing) {
  const winner = checkWinnerForState(state);
  if (winner === 'O') return 100 - depth;
  if (winner === 'X') return depth - 100;
  if (state.every((c)=>c!=='')) return 0;
  const available = getEmptyIndices(state);
  if (maximizing) { let best=-Infinity; for(const m of available){ state[m]='O'; best=Math.max(best,minimax(state,depth+1,false)); state[m]=''; } return best; }
  let best=Infinity; for(const m of available){ state[m]='X'; best=Math.min(best,minimax(state,depth+1,true)); state[m]=''; } return best;
}

function findBestMove() {
  const immediateWin = getWinningMove(gameState,'O'); if (immediateWin!==null) return immediateWin;
  const block = getWinningMove(gameState,'X'); if (block!==null) return block;
  const priority = [4,0,2,6,8,1,3,5,7];
  if (difficulty === 'easy') {
    const preferredMoves = priority.slice(0, 5).filter((move) => gameState[move] === '');
    const availableMoves = preferredMoves.length ? preferredMoves : getEmptyIndices(gameState);
    return availableMoves[Math.floor(Math.random() * availableMoves.length)];
  }

  let bestScore = -Infinity;
  let bestMoves = [];
  for (const move of getEmptyIndices(gameState)) {
    gameState[move] = 'O';
    const score = minimax(gameState, 0, false);
    gameState[move] = '';
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  if (difficulty === 'medium' && Math.random() < 0.12) return getRandomMove(gameState);
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? null;
}

function botMove(){ if(!gameActive||gameMode!=='single'||currentPlayer!=='O') return; botThinking=true; updateStatus('Bot is thinking...'); setTimeout(()=>{ const best=findBestMove(); botThinking=false; if(best===null){ handleEndGame(null); return; } applyMove(best,'O'); const winner=checkWinnerForState(gameState); if(winner){ handleEndGame(winner); return; } if(isBoardFull()){ handleEndGame(null); return; } currentPlayer='X'; updateStatus(`${playerNames.X}'s turn`); },250); }

function handleCellClick(e){ const clickedCell = e.target.closest('.cell'); if(!clickedCell || !board.contains(clickedCell)) return; const idx=Number(clickedCell.dataset.index); if(!gameActive||gameState[idx]||botThinking) return; if(gameMode==='single' && currentPlayer==='O') return; applyMove(idx,currentPlayer); const winner=checkWinnerForState(gameState); if(winner){ handleEndGame(winner); return; } if(isBoardFull()){ handleEndGame(null); return; } currentPlayer = currentPlayer==='X'?'O':'X'; if(gameMode==='single' && currentPlayer==='O') botMove(); updateStatus(`${playerNames[currentPlayer] || (currentPlayer==='X'?'Player X':'Player O')}'s turn`); }

function resetGame(){ window.clearGameWinner(); currentPlayer = gameMode==='multiplayer'? nextStartingPlayer : 'X'; gameActive=true; gameState=Array(9).fill(''); botThinking=false; gameActions.classList.add('hidden'); cells.forEach(c=>{ c.textContent=''; c.classList.remove('x','o','win'); }); showWinningLine(null); if(gameMode==='multiplayer') nextStartingPlayer = nextStartingPlayer === 'X' ? 'O' : 'X'; updateStatus(`${playerNames[currentPlayer]}'s turn`); }

function updateModeUI(){ playerTwoInput.setCustomValidity(''); if(gameMode==='single'){ playerTwoGroup.classList.add('hidden'); playerTwoInput.required=false; difficultyGroup.classList.remove('hidden'); } else { playerTwoGroup.classList.remove('hidden'); playerTwoInput.required=true; difficultyGroup.classList.add('hidden'); } playerOneInput.required=true; }

function startMatch(){ const p1=sanitizePlayerName(playerOneInput.value); const p2=sanitizePlayerName(playerTwoInput.value); playerOneInput.value = p1; playerTwoInput.value = p2; if(!p1){ playerOneInput.setCustomValidity('Enter Player 1 name to start.'); playerOneInput.reportValidity(); playerOneInput.focus(); return; } if(gameMode==='multiplayer'&&!p2){ playerTwoInput.setCustomValidity('Enter Player 2 name to start.'); playerTwoInput.reportValidity(); playerTwoInput.focus(); return; } playerOneInput.setCustomValidity(''); playerTwoInput.setCustomValidity(''); playerNames = { X: p1, O: gameMode==='single' ? 'Bot' : p2 }; setupPanel.classList.add('hidden'); gameArea.classList.remove('hidden'); gameActions.classList.add('hidden'); resetGame(); cells[0].focus(); }

function handleEndGame(winner){ gameActive=false; gameActions.classList.remove('hidden'); if(winner){ updateStatus(`${playerNames[winner]} wins!`); window.showGameWinner(board, `${playerNames[winner]} won!`); const combo=getWinningCombo(gameState); showWinningLine(combo); } else { updateStatus("It's a draw!"); showWinningLine(null); } }

// Attach listeners
board.addEventListener('click', handleCellClick);
playAgainBtn.addEventListener('click', resetGame);
mainMenuBtn.addEventListener('click', ()=> { window.location.href = 'menu.html'; });
modeButtons.forEach(btn=>{ btn.addEventListener('click', ()=>{ gameMode=btn.dataset.mode; modeButtons.forEach(b=>b.classList.toggle('active', b===btn)); updateModeUI(); }); });
difficultyButtons.forEach(btn=>{ btn.addEventListener('click', ()=>{ difficulty=btn.dataset.difficulty; difficultyButtons.forEach(b=>b.classList.toggle('active', b===btn)); }); });
setupForm.addEventListener('submit',(e)=>{ e.preventDefault(); startMatch(); });
[playerOneInput, playerTwoInput].forEach((input)=>input.addEventListener('input',()=>input.setCustomValidity('')));
updateModeUI();
})();
