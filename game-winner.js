(() => {
  let overlay = null;
  let repositionOverlay = null;

  function clearGameWinner() {
    if (!overlay) return;
    window.removeEventListener('resize', repositionOverlay);
    window.removeEventListener('scroll', repositionOverlay, true);
    overlay.remove();
    overlay = null;
    repositionOverlay = null;
  }

  function showGameWinner(board, message) {
    clearGameWinner();
    overlay = document.createElement('div');
    overlay.className = 'game-winner-overlay';
    overlay.setAttribute('role', 'alert');
    overlay.setAttribute('aria-live', 'assertive');
    overlay.textContent = message;
    document.body.append(overlay);

    repositionOverlay = () => {
      const bounds = board.getBoundingClientRect();
      overlay.style.left = `${bounds.left}px`;
      overlay.style.top = `${bounds.top}px`;
      overlay.style.width = `${bounds.width}px`;
      overlay.style.height = `${bounds.height}px`;
      overlay.hidden = bounds.width === 0 || bounds.height === 0;
    };

    window.addEventListener('resize', repositionOverlay);
    window.addEventListener('scroll', repositionOverlay, true);
    repositionOverlay();
  }

  window.showGameWinner = showGameWinner;
  window.clearGameWinner = clearGameWinner;
})();
