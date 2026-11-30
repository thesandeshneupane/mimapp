(() => {
  const FACE_ROTATIONS = {
    1: { x: -12, y: -15, z: 0 },
    2: { x: -12, y: -105, z: 0 },
    3: { x: -102, y: -15, z: 0 },
    4: { x: 78, y: -15, z: 0 },
    5: { x: -12, y: 75, z: 0 },
    6: { x: -12, y: 165, z: 0 }
  };

  window.createBoardDie = function createBoardDie({ container, button, cube, onRoll }) {
    let orientation = { ...FACE_ROTATIONS[1] };
    let position = { left: 16.67, top: 16.67 };
    let activePointer = null;

    function applyTransform(x, y, z) {
      cube.style.transform = `rotateX(${x}deg) rotateY(${y}deg) rotateZ(${z}deg)`;
    }

    function roll(value) {
      const result = FACE_ROTATIONS[value];
      const currentTransform = getComputedStyle(cube).transform;
      const finalTransform = `rotateX(${result.x + 720}deg) rotateY(${result.y + 1080}deg) rotateZ(${result.z + 360}deg)`;
      orientation = { ...result };
      cube.style.setProperty('--die-roll-start', currentTransform === 'none'
        ? 'rotateX(0deg) rotateY(0deg) rotateZ(0deg)'
        : currentTransform);
      cube.style.setProperty('--die-roll-end', finalTransform);
      button.classList.remove('is-rolling');
      void cube.offsetWidth;
      button.classList.add('is-rolling');
    }

    function reset() {
      position = { left: 16.67, top: 16.67 };
      orientation = { ...FACE_ROTATIONS[1] };
      activePointer = null;
      button.style.left = `${position.left}%`;
      button.style.top = `${position.top}%`;
      button.classList.remove('is-rolling', 'is-dragging');
      applyTransform(orientation.x, orientation.y, orientation.z);
    }

    function handlePointerDown(event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      activePointer = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        startLeft: position.left,
        startTop: position.top,
        moved: false
      };
      button.setPointerCapture(event.pointerId);
      button.classList.add('is-dragging');
    }

    function handlePointerMove(event) {
      if (activePointer && activePointer.pointerId === event.pointerId) {
        const pointer = activePointer;
        const totalX = event.clientX - pointer.startX;
        const totalY = event.clientY - pointer.startY;
        if (!pointer.moved && Math.hypot(totalX, totalY) > 4) pointer.moved = true;
        if (!pointer.moved) return;

        const containerBounds = container.getBoundingClientRect();
        const dieBounds = button.getBoundingClientRect();
        const halfWidth = (dieBounds.width / 2 / containerBounds.width) * 100;
        const halfHeight = (dieBounds.height / 2 / containerBounds.height) * 100;
        position.left = Math.max(halfWidth, Math.min(100 - halfWidth, pointer.startLeft + (totalX / containerBounds.width) * 100));
        position.top = Math.max(halfHeight, Math.min(100 - halfHeight, pointer.startTop + (totalY / containerBounds.height) * 100));
        button.style.left = `${position.left}%`;
        button.style.top = `${position.top}%`;

        const deltaX = event.clientX - pointer.lastX;
        const deltaY = event.clientY - pointer.lastY;
        orientation.x = (orientation.x - deltaY * 1.4) % 360;
        orientation.y = (orientation.y + deltaX * 1.4) % 360;
        orientation.z = (orientation.z + (deltaX + deltaY) * 0.3) % 360;
        applyTransform(orientation.x, orientation.y, orientation.z);
        pointer.lastX = event.clientX;
        pointer.lastY = event.clientY;
        return;
      }

      if (event.pointerType !== 'mouse' || button.classList.contains('is-rolling')) return;
      const dieBounds = button.getBoundingClientRect();
      const offsetX = (event.clientX - dieBounds.left) / dieBounds.width - 0.5;
      const offsetY = (event.clientY - dieBounds.top) / dieBounds.height - 0.5;
      applyTransform(
        orientation.x - offsetY * 24,
        orientation.y + offsetX * 24,
        orientation.z
      );
    }

    function handlePointerUp(event) {
      if (!activePointer || activePointer.pointerId !== event.pointerId) return;
      activePointer = null;
      button.classList.remove('is-dragging');
      onRoll();
    }

    function handlePointerCancel(event) {
      if (!activePointer || activePointer.pointerId !== event.pointerId) return;
      activePointer = null;
      button.classList.remove('is-dragging');
      applyTransform(orientation.x, orientation.y, orientation.z);
    }

    function handlePointerLeave(event) {
      if (event.pointerType === 'mouse' && !activePointer && !button.classList.contains('is-rolling')) {
        applyTransform(orientation.x, orientation.y, orientation.z);
      }
    }

    button.addEventListener('click', onRoll);
    button.addEventListener('pointerdown', handlePointerDown);
    button.addEventListener('pointermove', handlePointerMove);
    button.addEventListener('pointerup', handlePointerUp);
    button.addEventListener('pointercancel', handlePointerCancel);
    button.addEventListener('pointerleave', handlePointerLeave);
    cube.addEventListener('animationend', (event) => {
      if (event.animationName !== 'ludo-die-roll') return;
      button.classList.remove('is-rolling');
      applyTransform(orientation.x, orientation.y, orientation.z);
    });

    reset();
    return {
      reset,
      roll,
      setColor(color) {
        button.dataset.playerColor = color;
      },
      setLabel(label) {
        button.setAttribute('aria-label', label);
      }
    };
  };
})();
