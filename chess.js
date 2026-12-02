(() => {
  'use strict';

  const setupPanel = document.getElementById('chessSetup');
  const setupForm = document.getElementById('chessSetupForm');
  const gamePanel = document.getElementById('chessGame');
  const boardElement = document.getElementById('chessBoard');
  const statusElement = document.getElementById('chessStatus');
  const resultElement = document.getElementById('chessResult');
  const resultTitleElement = document.getElementById('chessResultTitle');
  const resultSummaryElement = document.getElementById('chessResultSummary');
  const historyElement = document.getElementById('chessMoveHistory');
  const promotionElement = document.getElementById('chessPromotion');
  const playerOneInput = document.getElementById('chessPlayerOne');
  const playerTwoInput = document.getElementById('chessPlayerTwo');
  const playerTwoGroup = document.getElementById('chessPlayerTwoGroup');
  const difficultyGroup = document.getElementById('chessDifficultyGroup');
  const whiteCard = document.getElementById('chessWhiteCard');
  const blackCard = document.getElementById('chessBlackCard');
  const whiteNameElement = document.getElementById('chessWhiteName');
  const blackNameElement = document.getElementById('chessBlackName');
  const whiteCapturedElement = document.getElementById('chessWhiteCaptured');
  const blackCapturedElement = document.getElementById('chessBlackCaptured');
  const modeButtons = document.querySelectorAll('[data-chess-mode]');
  const difficultyButtons = document.querySelectorAll('[data-chess-difficulty]');
  const promotionButtons = document.querySelectorAll('[data-chess-promotion]');
  const squareButtons = [];

  const FILES = 'abcdefgh';
  const PIECE_VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
  const PIECE_GLYPHS = {
    P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔',
    p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚'
  };
  const PIECE_NAMES = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
  const KNIGHT_STEPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING_STEPS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const BISHOP_DIRECTIONS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK_DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const PROMOTIONS = ['Q', 'R', 'B', 'N'];
  const MATE_SCORE = 100000;

  let state = createInitialState();
  let mode = 'multiplayer';
  let difficulty = 'easy';
  let playerNames = ['White', 'Black'];
  let gameActive = false;
  let gameOver = false;
  let botThinking = false;
  let botToken = 0;
  let selectedSquare = null;
  let selectedMoves = [];
  let pendingPromotionMoves = [];
  let lastMove = null;
  let capturedPieces = [];
  let moveHistory = [];
  let positionCounts = new Map();

  function createInitialState() {
    const board = Array(64).fill(null);
    const backRank = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    for (let column = 0; column < 8; column += 1) {
      board[column] = backRank[column].toLowerCase();
      board[8 + column] = 'p';
      board[48 + column] = 'P';
      board[56 + column] = backRank[column];
    }
    return {
      board,
      turn: 'w',
      castling: { K: true, Q: true, k: true, q: true },
      enPassant: null,
      halfmove: 0,
      fullmove: 1
    };
  }

  function cloneState(current) {
    return {
      board: current.board.slice(),
      turn: current.turn,
      castling: { ...current.castling },
      enPassant: current.enPassant,
      halfmove: current.halfmove,
      fullmove: current.fullmove
    };
  }

  function opposite(color) {
    return color === 'w' ? 'b' : 'w';
  }

  function pieceColor(piece) {
    if (!piece) return null;
    return piece === piece.toUpperCase() ? 'w' : 'b';
  }

  function pieceType(piece) {
    return piece ? piece.toUpperCase() : null;
  }

  function squareName(square) {
    return `${FILES[square % 8]}${8 - Math.floor(square / 8)}`;
  }

  function isInside(row, column) {
    return row >= 0 && row < 8 && column >= 0 && column < 8;
  }

  function findKing(current, color) {
    return current.board.findIndex((piece) => piece === (color === 'w' ? 'K' : 'k'));
  }

  function isSquareAttacked(current, target, byColor) {
    const row = Math.floor(target / 8);
    const column = target % 8;
    const pawnRow = row + (byColor === 'w' ? 1 : -1);
    const pawn = byColor === 'w' ? 'P' : 'p';

    for (const pawnColumn of [column - 1, column + 1]) {
      if (isInside(pawnRow, pawnColumn) && current.board[pawnRow * 8 + pawnColumn] === pawn) {
        return true;
      }
    }

    const knight = byColor === 'w' ? 'N' : 'n';
    for (const [rowStep, columnStep] of KNIGHT_STEPS) {
      const sourceRow = row + rowStep;
      const sourceColumn = column + columnStep;
      if (isInside(sourceRow, sourceColumn) && current.board[sourceRow * 8 + sourceColumn] === knight) {
        return true;
      }
    }

    const king = byColor === 'w' ? 'K' : 'k';
    for (const [rowStep, columnStep] of KING_STEPS) {
      const sourceRow = row + rowStep;
      const sourceColumn = column + columnStep;
      if (isInside(sourceRow, sourceColumn) && current.board[sourceRow * 8 + sourceColumn] === king) {
        return true;
      }
    }

    const rays = [
      [BISHOP_DIRECTIONS, new Set(['B', 'Q'])],
      [ROOK_DIRECTIONS, new Set(['R', 'Q'])]
    ];
    for (const [directions, attackers] of rays) {
      for (const [rowStep, columnStep] of directions) {
        let sourceRow = row + rowStep;
        let sourceColumn = column + columnStep;
        while (isInside(sourceRow, sourceColumn)) {
          const piece = current.board[sourceRow * 8 + sourceColumn];
          if (piece) {
            if (pieceColor(piece) === byColor && attackers.has(pieceType(piece))) return true;
            break;
          }
          sourceRow += rowStep;
          sourceColumn += columnStep;
        }
      }
    }
    return false;
  }

  function isInCheck(current, color) {
    const kingSquare = findKing(current, color);
    return kingSquare !== -1 && isSquareAttacked(current, kingSquare, opposite(color));
  }

  function addPawnMove(moves, from, to, color, extra = {}) {
    const finalRow = color === 'w' ? 0 : 7;
    if (Math.floor(to / 8) === finalRow) {
      for (const promotion of PROMOTIONS) moves.push({ from, to, promotion, ...extra });
    } else {
      moves.push({ from, to, ...extra });
    }
  }

  function kingStepIsSafe(current, from, to, color) {
    const next = cloneState(current);
    next.board[to] = next.board[from];
    next.board[from] = null;
    return !isSquareAttacked(next, to, opposite(color));
  }

  function addCastlingMoves(current, moves, color, kingSquare) {
    const row = color === 'w' ? 7 : 0;
    const king = color === 'w' ? 'K' : 'k';
    const rook = color === 'w' ? 'R' : 'r';
    const kingSide = color === 'w' ? 'K' : 'k';
    const queenSide = color === 'w' ? 'Q' : 'q';
    if (kingSquare !== row * 8 + 4 || isInCheck(current, color)) return;

    if (
      current.castling[kingSide] &&
      current.board[row * 8 + 7] === rook &&
      current.board[row * 8 + 5] === null &&
      current.board[row * 8 + 6] === null &&
      kingStepIsSafe(current, kingSquare, row * 8 + 5, color)
    ) {
      moves.push({ from: kingSquare, to: row * 8 + 6, castle: 'K' });
    }

    if (
      current.castling[queenSide] &&
      current.board[row * 8] === rook &&
      current.board[row * 8 + 1] === null &&
      current.board[row * 8 + 2] === null &&
      current.board[row * 8 + 3] === null &&
      kingStepIsSafe(current, kingSquare, row * 8 + 3, color)
    ) {
      moves.push({ from: kingSquare, to: row * 8 + 2, castle: 'Q' });
    }
  }

  function generatePseudoLegalMoves(current) {
    const color = current.turn;
    const moves = [];

    for (let from = 0; from < 64; from += 1) {
      const piece = current.board[from];
      if (!piece || pieceColor(piece) !== color) continue;

      const row = Math.floor(from / 8);
      const column = from % 8;
      const type = pieceType(piece);

      if (type === 'P') {
        const direction = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const nextRow = row + direction;
        if (isInside(nextRow, column) && current.board[nextRow * 8 + column] === null) {
          addPawnMove(moves, from, nextRow * 8 + column, color);
          const doubleRow = row + direction * 2;
          if (row === startRow && current.board[doubleRow * 8 + column] === null) {
            moves.push({ from, to: doubleRow * 8 + column });
          }
        }

        for (const targetColumn of [column - 1, column + 1]) {
          if (!isInside(nextRow, targetColumn)) continue;
          const to = nextRow * 8 + targetColumn;
          const target = current.board[to];
          if (target && pieceColor(target) !== color && pieceType(target) !== 'K') {
            addPawnMove(moves, from, to, color);
          } else if (current.enPassant === to) {
            moves.push({ from, to, enPassant: true });
          }
        }
        continue;
      }

      if (type === 'N' || type === 'K') {
        const steps = type === 'N' ? KNIGHT_STEPS : KING_STEPS;
        for (const [rowStep, columnStep] of steps) {
          const targetRow = row + rowStep;
          const targetColumn = column + columnStep;
          if (!isInside(targetRow, targetColumn)) continue;
          const to = targetRow * 8 + targetColumn;
          const target = current.board[to];
          if (!target || (pieceColor(target) !== color && pieceType(target) !== 'K')) {
            moves.push({ from, to });
          }
        }
        if (type === 'K') addCastlingMoves(current, moves, color, from);
        continue;
      }

      const directions = type === 'B'
        ? BISHOP_DIRECTIONS
        : type === 'R'
          ? ROOK_DIRECTIONS
          : [...BISHOP_DIRECTIONS, ...ROOK_DIRECTIONS];
      for (const [rowStep, columnStep] of directions) {
        let targetRow = row + rowStep;
        let targetColumn = column + columnStep;
        while (isInside(targetRow, targetColumn)) {
          const to = targetRow * 8 + targetColumn;
          const target = current.board[to];
          if (!target) {
            moves.push({ from, to });
          } else {
            if (pieceColor(target) !== color && pieceType(target) !== 'K') {
              moves.push({ from, to });
            }
            break;
          }
          targetRow += rowStep;
          targetColumn += columnStep;
        }
      }
    }
    return moves;
  }

  function applyMove(current, move) {
    const next = cloneState(current);
    const piece = current.board[move.from];
    const target = current.board[move.to];
    const color = pieceColor(piece);
    const isCapture = Boolean(target) || Boolean(move.enPassant);
    next.board[move.from] = null;

    if (move.enPassant) {
      next.board[move.to + (color === 'w' ? 8 : -8)] = null;
    }

    if (move.castle) {
      const row = color === 'w' ? 7 : 0;
      const rookFrom = row * 8 + (move.castle === 'K' ? 7 : 0);
      const rookTo = row * 8 + (move.castle === 'K' ? 5 : 3);
      next.board[rookTo] = next.board[rookFrom];
      next.board[rookFrom] = null;
    }

    next.board[move.to] = move.promotion
      ? (color === 'w' ? move.promotion : move.promotion.toLowerCase())
      : piece;
    next.enPassant = pieceType(piece) === 'P' && Math.abs(move.to - move.from) === 16
      ? (move.from + move.to) / 2
      : null;
    next.halfmove = pieceType(piece) === 'P' || isCapture ? 0 : current.halfmove + 1;
    next.fullmove = current.fullmove + (color === 'b' ? 1 : 0);
    next.turn = opposite(color);

    if (pieceType(piece) === 'K') {
      next.castling[color === 'w' ? 'K' : 'k'] = false;
      next.castling[color === 'w' ? 'Q' : 'q'] = false;
    }
    if (pieceType(piece) === 'R') {
      clearRookRight(next.castling, move.from);
    }
    if (target && pieceType(target) === 'R') {
      clearRookRight(next.castling, move.to);
    }
    return next;
  }

  function clearRookRight(castling, square) {
    if (square === 63) castling.K = false;
    if (square === 56) castling.Q = false;
    if (square === 7) castling.k = false;
    if (square === 0) castling.q = false;
  }

  function getLegalMoves(current) {
    const color = current.turn;
    return generatePseudoLegalMoves(current).filter((move) => !isInCheck(applyMove(current, move), color));
  }

  function positionKey(current) {
    const rights = ['K', 'Q', 'k', 'q'].filter((right) => current.castling[right]).join('');
    return `${current.board.map((piece) => piece || '-').join('')}:${current.turn}:${rights}:${current.enPassant ?? '-'}`;
  }

  function isInsufficientMaterial(current) {
    const minors = [];
    for (let square = 0; square < 64; square += 1) {
      const piece = current.board[square];
      if (!piece || pieceType(piece) === 'K') continue;
      const type = pieceType(piece);
      if (type === 'P' || type === 'R' || type === 'Q') return false;
      minors.push({ type, squareColor: (Math.floor(square / 8) + square % 8) % 2 });
    }
    if (minors.length <= 1) return true;
    return minors.every((piece) => piece.type === 'B') &&
      minors.every((piece) => piece.squareColor === minors[0].squareColor);
  }

  function evaluatePosition(current) {
    let score = 0;
    for (let square = 0; square < 64; square += 1) {
      const piece = current.board[square];
      if (!piece) continue;
      const color = pieceColor(piece);
      const type = pieceType(piece);
      const row = Math.floor(square / 8);
      const column = square % 8;
      const center = 3.5 - (Math.abs(3.5 - row) + Math.abs(3.5 - column)) / 2;
      const progress = color === 'w' ? 6 - row : row - 1;
      let positional = 0;
      if (type === 'P') positional = progress * 5 + center * 1.5;
      if (type === 'N' || type === 'B') positional = center * 7;
      if (type === 'Q') positional = center * 2;
      const value = PIECE_VALUES[type] + positional;
      score += color === 'w' ? value : -value;
    }
    return score;
  }

  function moveOrderingScore(current, move) {
    const movingPiece = current.board[move.from];
    const capturedPiece = move.enPassant
      ? (pieceColor(movingPiece) === 'w' ? 'p' : 'P')
      : current.board[move.to];
    return (capturedPiece ? 10 * PIECE_VALUES[pieceType(capturedPiece)] - PIECE_VALUES[pieceType(movingPiece)] : 0) +
      (move.promotion ? PIECE_VALUES[move.promotion] : 0) +
      (move.castle ? 25 : 0);
  }

  function orderMoves(current, moves) {
    return moves.sort((a, b) => moveOrderingScore(current, b) - moveOrderingScore(current, a));
  }

  function minimax(current, depth, alpha, beta, ply) {
    if (current.halfmove >= 100 || isInsufficientMaterial(current)) return 0;
    const moves = getLegalMoves(current);
    if (moves.length === 0) {
      if (!isInCheck(current, current.turn)) return 0;
      return current.turn === 'w' ? -MATE_SCORE + ply : MATE_SCORE - ply;
    }
    if (depth === 0) return evaluatePosition(current);

    orderMoves(current, moves);
    if (current.turn === 'w') {
      let best = -Infinity;
      for (const move of moves) {
        best = Math.max(best, minimax(applyMove(current, move), depth - 1, alpha, beta, ply + 1));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }

    let best = Infinity;
    for (const move of moves) {
      best = Math.min(best, minimax(applyMove(current, move), depth - 1, alpha, beta, ply + 1));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  function chooseBotMove() {
    const moves = getLegalMoves(state);
    if (moves.length === 0) return null;
    if (difficulty === 'easy') return moves[Math.floor(Math.random() * moves.length)];

    const depth = difficulty === 'hard' ? 3 : 2;
    const maximizing = state.turn === 'w';
    let bestScore = maximizing ? -Infinity : Infinity;
    let bestMoves = [];
    for (const move of orderMoves(state, moves)) {
      const score = minimax(applyMove(state, move), depth - 1, -Infinity, Infinity, 1);
      const better = maximizing ? score > bestScore : score < bestScore;
      if (better) {
        bestScore = score;
        bestMoves = [move];
      } else if (score === bestScore) {
        bestMoves.push(move);
      }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)] || moves[0];
  }

  function nameFor(color) {
    return playerNames[color === 'w' ? 0 : 1];
  }

  function cleanName(value, fallback) {
    return value.trim().replace(/\s+/g, ' ').slice(0, 18) || fallback;
  }

  function renderCapturedPieces() {
    whiteCapturedElement.textContent = capturedPieces
      .filter((piece) => pieceColor(piece) === 'b')
      .map((piece) => PIECE_GLYPHS[piece])
      .join(' ');
    blackCapturedElement.textContent = capturedPieces
      .filter((piece) => pieceColor(piece) === 'w')
      .map((piece) => PIECE_GLYPHS[piece])
      .join(' ');
  }

  function renderBoard() {
    const checkedKing = isInCheck(state, state.turn) ? findKing(state, state.turn) : -1;
    const botTurn = mode === 'bot' && state.turn === 'b';
    squareButtons.forEach((button, square) => {
      const row = Math.floor(square / 8);
      const column = square % 8;
      const piece = state.board[square];
      const destinations = selectedMoves.filter((move) => move.to === square);
      button.classList.toggle('light', (row + column) % 2 === 0);
      button.classList.toggle('dark', (row + column) % 2 !== 0);
      button.classList.toggle('piece-white', pieceColor(piece) === 'w');
      button.classList.toggle('piece-black', pieceColor(piece) === 'b');
      button.classList.toggle('is-selected', selectedSquare === square);
      button.classList.toggle('is-legal-destination', destinations.length > 0 && !piece);
      button.classList.toggle('is-capture', destinations.length > 0 && Boolean(piece));
      button.classList.toggle('is-last-move', Boolean(lastMove && (lastMove.from === square || lastMove.to === square)));
      button.classList.toggle('is-check', checkedKing === square);
      button.textContent = piece ? PIECE_GLYPHS[piece] : '';
      button.disabled = !gameActive || gameOver || botThinking || botTurn;

      const coordinate = row === 7 ? FILES[column] : column === 0 ? String(8 - row) : '';
      button.dataset.coordinate = coordinate;
      const description = piece
        ? `${pieceColor(piece) === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[pieceType(piece)]} on ${squareName(square)}`
        : `Empty square ${squareName(square)}`;
      const selectedText = selectedSquare === square ? ', selected' : '';
      const destinationText = destinations.length ? ', legal destination' : '';
      button.setAttribute('aria-label', `${description}${selectedText}${destinationText}`);
    });

    whiteNameElement.textContent = playerNames[0];
    blackNameElement.textContent = playerNames[1];
    whiteCard.classList.toggle('is-current', gameActive && !gameOver && state.turn === 'w');
    blackCard.classList.toggle('is-current', gameActive && !gameOver && state.turn === 'b');
    renderCapturedPieces();
  }

  function renderHistory() {
    const items = moveHistory.map((entry) => {
      const item = document.createElement('li');
      item.textContent = `${entry.moveNumber}${entry.color === 'b' ? '...' : '.'} ${entry.text}`;
      return item;
    });
    historyElement.replaceChildren(...items);
  }

  function getMoveText(current, move) {
    if (move.castle === 'K') return 'O-O';
    if (move.castle === 'Q') return 'O-O-O';
    const piece = current.board[move.from];
    const capture = current.board[move.to] || move.enPassant;
    const prefix = pieceType(piece) === 'P' ? '' : pieceType(piece);
    return `${prefix}${squareName(move.from)}${capture ? 'x' : '-'}${squareName(move.to)}${move.promotion ? `=${move.promotion}` : ''}`;
  }

  function finishGame(title, summary, winnerName = '') {
    gameOver = true;
    botThinking = false;
    botToken += 1;
    resultTitleElement.textContent = title;
    resultSummaryElement.textContent = summary;
    resultElement.classList.remove('hidden');
    statusElement.textContent = summary;
    promotionElement.classList.add('hidden');
    renderBoard();
    if (winnerName) window.showGameWinner(boardElement, `${winnerName} won!`);
  }

  function commitMove(move) {
    const mover = state.turn;
    const previousState = state;
    const moveText = getMoveText(previousState, move);
    const captured = move.enPassant
      ? previousState.board[move.to + (mover === 'w' ? 8 : -8)]
      : previousState.board[move.to];
    if (captured) capturedPieces.push(captured);

    state = applyMove(previousState, move);
    lastMove = move;
    selectedSquare = null;
    selectedMoves = [];
    pendingPromotionMoves = [];
    promotionElement.classList.add('hidden');

    const key = positionKey(state);
    positionCounts.set(key, (positionCounts.get(key) || 0) + 1);
    const legalMoves = getLegalMoves(state);
    const checked = isInCheck(state, state.turn);
    const checkmate = legalMoves.length === 0 && checked;
    const suffix = checkmate ? '#' : checked ? '+' : '';
    moveHistory.push({
      color: mover,
      moveNumber: previousState.fullmove,
      text: `${moveText}${suffix}`
    });
    renderHistory();

    if (checkmate) {
      const winner = nameFor(mover);
      finishGame(`${winner} wins!`, `Checkmate. ${winner} wins the game.`, winner);
      return;
    }
    if (legalMoves.length === 0) {
      finishGame('Draw', 'The game is a stalemate.');
      return;
    }
    if (state.halfmove >= 100) {
      finishGame('Draw', 'The 50-move rule has been reached.');
      return;
    }
    if ((positionCounts.get(key) || 0) >= 3) {
      finishGame('Draw', 'The same position has occurred three times.');
      return;
    }
    if (isInsufficientMaterial(state)) {
      finishGame('Draw', 'Neither side has enough material to checkmate.');
      return;
    }

    statusElement.textContent = `${nameFor(state.turn)} to move${checked ? ' — check!' : '.'}`;
    renderBoard();
    if (mode === 'bot' && state.turn === 'b') scheduleBotMove();
  }

  function scheduleBotMove() {
    botThinking = true;
    const currentToken = ++botToken;
    statusElement.textContent = `${playerNames[1]} is thinking…`;
    renderBoard();
    window.setTimeout(() => {
      if (!gameActive || gameOver || currentToken !== botToken || state.turn !== 'b') return;
      botThinking = false;
      const move = chooseBotMove();
      if (move) commitMove(move);
    }, 240);
  }

  function showPromotion(moves) {
    pendingPromotionMoves = moves;
    promotionElement.classList.remove('hidden');
    statusElement.textContent = 'Choose a piece for your pawn promotion.';
    document.querySelector('[data-chess-promotion="Q"]').focus();
  }

  function handleSquareClick(square) {
    if (!gameActive || gameOver || botThinking || (mode === 'bot' && state.turn === 'b') || !promotionElement.classList.contains('hidden')) {
      return;
    }

    const piece = state.board[square];
    const movingMoves = selectedMoves.filter((move) => move.to === square);
    if (movingMoves.length) {
      if (movingMoves.some((move) => move.promotion)) showPromotion(movingMoves);
      else commitMove(movingMoves[0]);
      return;
    }

    if (piece && pieceColor(piece) === state.turn) {
      selectedSquare = square;
      selectedMoves = getLegalMoves(state).filter((move) => move.from === square);
    } else {
      selectedSquare = null;
      selectedMoves = [];
    }
    renderBoard();
  }

  function resetMatch() {
    window.clearGameWinner();
    botToken += 1;
    state = createInitialState();
    gameActive = true;
    gameOver = false;
    botThinking = false;
    selectedSquare = null;
    selectedMoves = [];
    pendingPromotionMoves = [];
    lastMove = null;
    capturedPieces = [];
    moveHistory = [];
    positionCounts = new Map([[positionKey(state), 1]]);
    resultElement.classList.add('hidden');
    promotionElement.classList.add('hidden');
    renderHistory();
    statusElement.textContent = `${playerNames[0]} to move.`;
    renderBoard();
  }

  function setMode(nextMode) {
    mode = nextMode;
    modeButtons.forEach((button) => {
      const active = button.dataset.chessMode === mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    playerTwoGroup.classList.toggle('hidden', mode === 'bot');
    difficultyGroup.classList.toggle('hidden', mode !== 'bot');
    playerTwoInput.required = mode === 'multiplayer';
  }

  function returnToSetup() {
    botToken += 1;
    gameActive = false;
    botThinking = false;
    gamePanel.classList.add('hidden');
    setupPanel.classList.remove('hidden');
    resultElement.classList.add('hidden');
    promotionElement.classList.add('hidden');
    playerOneInput.focus();
  }

  function startMatch(event) {
    event.preventDefault();
    playerNames[0] = cleanName(playerOneInput.value, 'White');
    playerNames[1] = mode === 'bot'
      ? `Chess Bot (${difficulty})`
      : cleanName(playerTwoInput.value, 'Black');
    setupPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
    resetMatch();
  }

  function setDifficulty(nextDifficulty) {
    difficulty = nextDifficulty;
    difficultyButtons.forEach((button) => {
      const active = button.dataset.chessDifficulty === difficulty;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function initializeBoard() {
    for (let square = 0; square < 64; square += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chess-square';
      button.dataset.square = String(square);
      button.addEventListener('click', () => handleSquareClick(square));
      boardElement.appendChild(button);
      squareButtons.push(button);
    }
    renderBoard();
  }

  initializeBoard();
  setMode('multiplayer');
  setDifficulty('easy');

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => setMode(button.dataset.chessMode));
  });
  difficultyButtons.forEach((button) => {
    button.addEventListener('click', () => setDifficulty(button.dataset.chessDifficulty));
  });
  promotionButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const promotion = button.dataset.chessPromotion;
      const move = pendingPromotionMoves.find((candidate) => candidate.promotion === promotion);
      if (move) commitMove(move);
    });
  });
  document.getElementById('chessCancelPromotion').addEventListener('click', () => {
    pendingPromotionMoves = [];
    promotionElement.classList.add('hidden');
    statusElement.textContent = 'Choose a move.';
    renderBoard();
  });
  setupForm.addEventListener('submit', startMatch);
  document.getElementById('chessNewGame').addEventListener('click', resetMatch);
  document.getElementById('chessChangePlayers').addEventListener('click', returnToSetup);
})();
