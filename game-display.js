(() => {
  function showNotice(target, notice, message) {
    notice.textContent = message;
    notice.hidden = false;
    target.appendChild(notice);
  }

  async function enterLandscapeFullscreen(target) {
    let notice = target.querySelector(':scope > .game-display-notice');
    let exitButton = target.querySelector(':scope > .game-display-exit');

    if (!notice) {
      notice = document.createElement('p');
      notice.className = 'game-display-notice';
      notice.setAttribute('role', 'status');
      notice.setAttribute('aria-live', 'polite');
      notice.hidden = true;
      target.appendChild(notice);
    }

    if (!exitButton) {
      exitButton = document.createElement('button');
      exitButton.type = 'button';
      exitButton.className = 'game-display-exit';
      exitButton.textContent = 'Exit fullscreen';
      exitButton.setAttribute('aria-label', 'Exit fullscreen');
      exitButton.addEventListener('click', () => {
        document.exitFullscreen().catch((error) => {
          console.error('Could not exit fullscreen.', error);
          showNotice(target, notice, 'Could not exit fullscreen. Use your device Back button or press Escape.');
        });
      });
      target.appendChild(exitButton);
    }

    if (typeof target.requestFullscreen !== 'function') {
      showNotice(target, notice, 'Fullscreen is unavailable in this browser. Rotate your device to landscape to enlarge the game.');
      return;
    }

    try {
      if (document.fullscreenElement !== target) {
        await target.requestFullscreen({ navigationUI: 'hide' });
      }
    } catch (error) {
      console.error('Could not enter fullscreen.', error);
      showNotice(target, notice, 'Fullscreen was blocked. Rotate your device to landscape and continue playing.');
      return;
    }

    const isTouchDevice = navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
    const isNativeApp = window.Capacitor?.isNativePlatform?.() === true;
    if (!isTouchDevice || isNativeApp) {
      notice.hidden = true;
      return;
    }

    if (typeof screen.orientation?.lock !== 'function') {
      showNotice(target, notice, 'Fullscreen is active. Turn on Auto-rotate and rotate your device to landscape.');
      return;
    }

    try {
      await screen.orientation.lock('landscape');
      notice.hidden = true;
    } catch (error) {
      console.warn('Automatic landscape orientation was unavailable.', error);
      showNotice(target, notice, 'Fullscreen is active. Turn on Auto-rotate and rotate your device to landscape.');
    }
  }

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && typeof screen.orientation?.unlock === 'function') {
      screen.orientation.unlock();
    }
  });

  window.enterLandscapeFullscreen = enterLandscapeFullscreen;
})();
