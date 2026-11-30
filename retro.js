 /**
 * Retro-style Canvas Renderer
 */
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());

    // Road properties
    this.laneCount = 3;
    this.roadWidth = 0;
    this.laneWidth = 0;
    this.roadX = 0;
    this.shoulderWidth = 0;

    // Scrolling road lines
    this.lineOffset = 0;
    this.lineSpeed = 3;

    // Colors
    this.colors = {
      road: '#333333',
      lane: '#555555',
      laneDash: '#888888',
      shoulder: '#228B22',
      shoulderStripe: '#FFFFFF',
      grass: '#006400',
      sky: '#1a1a2e',
      car: {
        player: ['#FF0000', '#CC0000', '#990000'],
        enemy: [
          ['#0066FF', '#0044CC', '#003399'],
          ['#FF6600', '#CC5200', '#993D00'],
          ['#9933FF', '#7722CC', '#551199'],
          ['#FFCC00', '#CCA300', '#997A00'],
          ['#00CCCC', '#009999', '#006666']
        ]
      }
    };

    this.updateDimensions();
  }

  resize() {
    const container = this.canvas.parentElement;
    // Maintain aspect ratio for game area
    const maxWidth = Math.min(window.innerWidth, 480);
    const maxHeight = window.innerHeight - 50; // Account for HUD

    this.canvas.width = maxWidth;
    this.canvas.height = maxHeight;
    this.updateDimensions();
  }

  updateDimensions() {
    this.roadWidth = this.canvas.width * 0.65;
    this.laneWidth = this.roadWidth / this.laneCount;
    this.roadX = (this.canvas.width - this.roadWidth) / 2;
    this.shoulderWidth = 15;
  }

  getLaneCenter(lane) {
    return this.roadX + (lane * this.laneWidth) + (this.laneWidth / 2);
  }

  clear() {
    this.ctx.fillStyle = this.colors.sky;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawRoad(speed) {
    const ctx = this.ctx;

    // Grass
    ctx.fillStyle = this.colors.grass;
    ctx.fillRect(0, 0, this.roadX, this.canvas.height);
    ctx.fillRect(this.roadX + this.roadWidth, 0,
      this.canvas.width - this.roadX - this.roadWidth, this.canvas.height);

    // Draw grass stripes for movement feel
    ctx.fillStyle = '#005500';
    for (let y = this.lineOffset % 40; y < this.canvas.height; y += 40) {
      ctx.fillRect(0, y, this.roadX - this.shoulderWidth, 4);
      ctx.fillRect(this.roadX + this.roadWidth + this.shoulderWidth, y,
        this.canvas.width, 4);
    }

    // Shoulders (white-red stripes)
    for (let y = this.lineOffset % 30; y < this.canvas.height; y += 30) {
      const isWhite = Math.floor(y / 15) % 2 === 0;

      ctx.fillStyle = isWhite ? '#FFFFFF' : '#FF0000';

      // Left shoulder
      ctx.fillRect(this.roadX - this.shoulderWidth, y,
        this.shoulderWidth, 15);

      // Right shoulder
      ctx.fillRect(this.roadX + this.roadWidth, y,
        this.shoulderWidth, 15);
    }

    // Road surface
    ctx.fillStyle = this.colors.road;
    ctx.fillRect(this.roadX, 0, this.roadWidth, this.canvas.height);

    // Lane dividers (dashed)
    ctx.strokeStyle = this.colors.laneDash;
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 20]);

    for (let i = 1; i < this.laneCount; i++) {
      const x = this.roadX + (i * this.laneWidth);
      ctx.beginPath();
      ctx.moveTo(x, this.lineOffset % 40);
      for (let y = this.lineOffset % 40; y < this.canvas.height; y += 40) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 20);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Update scroll offset
    this.lineOffset += speed * this.lineSpeed;
    if (this.lineOffset > 1000) this.lineOffset -= 1000;
  }

  drawCar(x, y, width, height, colorSet, isPlayer = false) {
    const ctx = this.ctx;
    const cx = x - width / 2;
    const cy = y - height / 2;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(cx + 4, cy + 4, width, height);

    // Car body
    ctx.fillStyle = colorSet[0];
    ctx.fillRect(cx, cy, width, height);

    // Car top (cabin)
    ctx.fillStyle = colorSet[1];
    const cabinMargin = width * 0.15;
    const cabinTop = cy + height * 0.25;
    const cabinHeight = height * 0.35;
    ctx.fillRect(cx + cabinMargin, cabinTop, width - cabinMargin * 2, cabinHeight);

    // Windshield
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(cx + cabinMargin + 2, cabinTop + 2,
      width - cabinMargin * 2 - 4, cabinHeight * 0.4);

    // Rear window
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(cx + cabinMargin + 2, cabinTop + cabinHeight * 0.7,
      width - cabinMargin * 2 - 4, cabinHeight * 0.25);

    // Wheels
    ctx.fillStyle = '#222';
    const wheelW = 5;
    const wheelH = 10;
    // Front wheels
    ctx.fillRect(cx - 2, cy + 8, wheelW, wheelH);
    ctx.fillRect(cx + width - 3, cy + 8, wheelW, wheelH);
    // Rear wheels
    ctx.fillRect(cx - 2, cy + height - 18, wheelW, wheelH);
    ctx.fillRect(cx + width - 3, cy + height - 18, wheelW, wheelH);

    if (isPlayer) {
      // Headlights
      ctx.fillStyle = '#FFFF00';
      ctx.fillRect(cx + 4, cy, 6, 4);
      ctx.fillRect(cx + width - 10, cy, 6, 4);

      // Taillights
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(cx + 4, cy + height - 4, 6, 4);
      ctx.fillRect(cx + width - 10, cy + height - 4, 6, 4);

      // Racing stripe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fillRect(cx + width / 2 - 2, cy, 4, height);
    }
  }

  drawExplosion(x, y, frame) {
    const ctx = this.ctx;
    const maxRadius = 40;
    const progress = frame / 30;

    if (progress > 1) return;

    const radius = maxRadius * progress;
    const alpha = 1 - progress;

    // Outer blast
    ctx.globalAlpha = alpha * 0.5;
    ctx.fillStyle = '#FF4400';
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Inner blast
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#FFAA00';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Particles
    ctx.fillStyle = '#FF6600';
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 / 8) * i + frame * 0.1;
      const dist = radius * 1.2;
      const px = x + Math.cos(angle) * dist;
      const py = y + Math.sin(angle) * dist;
      const size = 3 * (1 - progress);
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
    }

    ctx.globalAlpha = 1;
  }

  drawText(text, x, y, size = 16, color = '#00ff00', align = 'center') {
    const ctx = this.ctx;
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }

  drawCountdown(number) {
    const ctx = this.ctx;
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.font = '80px "Press Start 2P", monospace';
    ctx.fillStyle = '#00ff00';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.shadowColor = '#00ff00';
    ctx.shadowBlur = 20;
    ctx.fillText(number === 0 ? 'GO!' : number.toString(), cx, cy);
    ctx.shadowBlur = 0;
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawText('PAUSED', this.canvas.width / 2, this.canvas.height / 2, 24, '#FFFF00');
    this.drawText('Press SPACE to continue', this.canvas.width / 2, this.canvas.height / 2 + 40, 8, '#888');
  }

  drawAIIndicator() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255, 165, 0, 0.8)';
    ctx.fillRect(this.canvas.width - 90, 55, 80, 22);
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    ctx.fillText('🤖 AI', this.canvas.width - 50, 70);
  }

  getCarDimensions() {
    const width = this.laneWidth * 0.55;
    const height = width * 1.8;
    return { width, height };
  }
} 
/**
 * Player Car Controller
 */
class Player {
  constructor(renderer) {
    this.renderer = renderer;
    this.lane = 1; // Middle lane (0, 1, 2)
    this.targetLane = 1;
    this.x = 0;
    this.y = 0;

    const dim = renderer.getCarDimensions();
    this.width = dim.width;
    this.height = dim.height;

    this.animationProgress = 1; // 1 = animation complete
    this.animationSpeed = 0.12;
    this.invincible = false;
    this.invincibleTimer = 0;
    this.visible = true;
    this.boostActive = false;
    this.boostTimer = 0;

    this.updatePosition();
  }

  updatePosition() {
    const targetX = this.renderer.getLaneCenter(this.targetLane);
    const currentX = this.renderer.getLaneCenter(this.lane);

    if (this.animationProgress < 1) {
      this.animationProgress += this.animationSpeed;
      if (this.animationProgress >= 1) {
        this.animationProgress = 1;
        this.lane = this.targetLane;
      }
      this.x = currentX + (targetX - currentX) * this.easeOutQuad(this.animationProgress);
    } else {
      this.x = this.renderer.getLaneCenter(this.lane);
    }

    this.y = this.renderer.canvas.height - this.height - 30;
  }

  easeOutQuad(t) {
    return t * (2 - t);
  }

  moveLeft() {
    if (this.targetLane > 0 && this.animationProgress >= 0.7) {
      this.lane = this.targetLane;
      this.targetLane--;
      this.animationProgress = 0;
    }
  }

  moveRight() {
    if (this.targetLane < 2 && this.animationProgress >= 0.7) {
      this.lane = this.targetLane;
      this.targetLane++;
      this.animationProgress = 0;
    }
  }

  activateBoost() {
    this.boostActive = true;
    this.boostTimer = 180; // 3 seconds at 60fps
  }

  update() {
    this.updatePosition();

    // Handle invincibility frames
    if (this.invincible) {
      this.invincibleTimer--;
      this.visible = Math.floor(this.invincibleTimer / 4) % 2 === 0;
      if (this.invincibleTimer <= 0) {
        this.invincible = false;
        this.visible = true;
      }
    }

    // Handle boost
    if (this.boostActive) {
      this.boostTimer--;
      if (this.boostTimer <= 0) {
        this.boostActive = false;
      }
    }

    // Update dimensions on resize
    const dim = this.renderer.getCarDimensions();
    this.width = dim.width;
    this.height = dim.height;
  }

  draw() {
    if (!this.visible) return;

    const colors = this.renderer.colors.car.player;

    // Boost effect
    if (this.boostActive) {
      const ctx = this.renderer.ctx;
      ctx.fillStyle = `rgba(255, 165, 0, ${0.3 + Math.random() * 0.2})`;
      ctx.beginPath();
      ctx.arc(this.x, this.y + this.height / 2 + 10, 8 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }

    this.renderer.drawCar(this.x, this.y, this.width, this.height, colors, true);
  }

  getCurrentLane() {
    return this.animationProgress >= 0.5 ? this.targetLane : this.lane;
  }

  getBounds() {
    return {
      left: this.x - this.width / 2 + 3,
      right: this.x + this.width / 2 - 3,
      top: this.y - this.height / 2 + 3,
      bottom: this.y + this.height / 2 - 3
    };
  }

  reset() {
    this.lane = 1;
    this.targetLane = 1;
    this.animationProgress = 1;
    this.invincible = false;
    this.visible = true;
    this.boostActive = false;
    this.updatePosition();
  }
}
/**
 * Enemy Car Manager
 */
class EnemyManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.enemies = [];
    this.spawnTimer = 0;
    this.baseSpawnInterval = 90; // frames
    this.minSpawnInterval = 30;
    this.colorIndex = 0;
  }

  update(speed, difficulty) {
    // Spawn new enemies
    this.spawnTimer++;
    const spawnInterval = Math.max(
      this.minSpawnInterval,
      this.baseSpawnInterval - (difficulty * 5)
    );

    if (this.spawnTimer >= spawnInterval) {
      this.spawn(speed, difficulty);
      this.spawnTimer = 0;
    }

    // Update existing enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      enemy.y += enemy.speed;

      // Remove off-screen enemies
      if (enemy.y > this.renderer.canvas.height + 100) {
        this.enemies.splice(i, 1);
      }
    }
  }

  spawn(speed, difficulty) {
    const dim = this.renderer.getCarDimensions();
    const lane = Math.floor(Math.random() * 3);

    // Prevent spawning on top of existing enemies
    const tooClose = this.enemies.some(e =>
      e.lane === lane && e.y < dim.height * 2
    );
    if (tooClose) return;

    // Sometimes spawn two enemies side by side at higher difficulties
    const spawnDouble = difficulty > 5 && Math.random() < 0.3;

    const enemy = {
      lane: lane,
      x: this.renderer.getLaneCenter(lane),
      y: -dim.height,
      width: dim.width,
      height: dim.height,
      speed: (2 + Math.random() * 2 + speed * 0.3),
      colorIndex: this.colorIndex % this.renderer.colors.car.enemy.length,
      passed: false
    };

    this.enemies.push(enemy);
    this.colorIndex++;

    if (spawnDouble) {
      let secondLane;
      do {
        secondLane = Math.floor(Math.random() * 3);
      } while (secondLane === lane);

      const enemy2 = {
        ...enemy,
        lane: secondLane,
        x: this.renderer.getLaneCenter(secondLane),
        colorIndex: this.colorIndex % this.renderer.colors.car.enemy.length,
        passed: false
      };
      this.enemies.push(enemy2);
      this.colorIndex++;
    }
  }

  draw() {
    const enemyColors = this.renderer.colors.car.enemy;
    for (const enemy of this.enemies) {
      const colors = enemyColors[enemy.colorIndex];
      this.renderer.drawCar(enemy.x, enemy.y, enemy.width, enemy.height, colors);
    }
  }

  getEnemiesForAI(canvasHeight) {
    return this.enemies.map(e => ({
      lane: e.lane,
      distance: Math.max(0, 1 - (e.y / canvasHeight))
    }));
  }

  reset() {
    this.enemies = [];
    this.spawnTimer = 0;
    this.colorIndex = 0;
  }
}
/**
 * Collision Detection System
 */
class CollisionSystem {
  constructor() {
    this.explosionFrame = -1;
    this.explosionX = 0;
    this.explosionY = 0;
  }

  check(player, enemies) {
    if (player.invincible) return false;

    const playerBounds = player.getBounds();

    for (const enemy of enemies) {
      const enemyBounds = {
        left: enemy.x - enemy.width / 2 + 3,
        right: enemy.x + enemy.width / 2 - 3,
        top: enemy.y - enemy.height / 2 + 3,
        bottom: enemy.y + enemy.height / 2 - 3
      };

      if (this.boxOverlap(playerBounds, enemyBounds)) {
        this.explosionX = (player.x + enemy.x) / 2;
        this.explosionY = (player.y + enemy.y) / 2;
        this.explosionFrame = 0;
        return true;
      }
    }

    return false;
  }

  boxOverlap(a, b) {
    return !(a.right < b.left ||
             a.left > b.right ||
             a.bottom < b.top ||
             a.top > b.bottom);
  }

  updateExplosion() {
    if (this.explosionFrame >= 0) {
      this.explosionFrame++;
    }
  }

  drawExplosion(renderer) {
    if (this.explosionFrame >= 0 && this.explosionFrame < 45) {
      renderer.drawExplosion(this.explosionX, this.explosionY, this.explosionFrame);
    }
  }

  reset() {
    this.explosionFrame = -1;
  }
}
function sanitizePlayerName(value) {
  const safe = String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);

  return safe || 'Player';
}

/**
 * Score Management System
 */
class ScoreManager {
  constructor() {
    this.score = 0;
    const storedHighScore = Number.parseInt(localStorage.getItem('retroRacerHighScore') || '0', 10);
    const safeStoredHighScore = Number.isFinite(storedHighScore) && storedHighScore >= 0 ? storedHighScore : 0;
    const savedBest = Number.isFinite(GameScores.getBest('retro')?.score) ? GameScores.getBest('retro').score : 0;
    this.highScore = Math.max(safeStoredHighScore, savedBest);
    this.displayScore = 0;
    this.multiplier = 1;
    this.combo = 0;
    this.lastDodgeTime = 0;
    this.scorePopups = [];
  }

  update(enemies, player, speed) {
    // Points for distance traveled
    this.score += Math.floor(speed * 0.5);

    // Points for dodging enemies (when they pass below player)
    for (const enemy of enemies) {
      if (!enemy.passed && enemy.y > player.y + player.height) {
        enemy.passed = true;
        const points = 100 * this.multiplier;
        this.score += points;

        // Combo system
        const now = Date.now();
        if (now - this.lastDodgeTime < 2000) {
          this.combo++;
          this.multiplier = Math.min(1 + this.combo * 0.5, 5);
        } else {
          this.combo = 0;
          this.multiplier = 1;
        }
        this.lastDodgeTime = now;

        // Score popup
        this.scorePopups.push({
          text: `+${points}`,
          x: enemy.x,
          y: player.y - 30,
          life: 60,
          maxLife: 60
        });
      }
    }

    // Smooth display score
    if (this.displayScore < this.score) {
      this.displayScore += Math.ceil((this.score - this.displayScore) * 0.1);
    }

    // Update popups
    this.scorePopups = this.scorePopups.filter(p => {
      p.y -= 1;
      p.life--;
      return p.life > 0;
    });
  }

  drawPopups(renderer) {
    for (const popup of this.scorePopups) {
      const alpha = popup.life / popup.maxLife;
      const ctx = renderer.ctx;
      ctx.globalAlpha = alpha;
      renderer.drawText(popup.text, popup.x, popup.y, 10, '#FFFF00');
      if (this.multiplier > 1) {
        renderer.drawText(`x${this.multiplier.toFixed(1)}`, popup.x, popup.y + 14, 7, '#FF8800');
      }
      ctx.globalAlpha = 1;
    }
  }

  getDifficulty() {
    return Math.floor(this.score / 1000);
  }

  getSpeed() {
    return 1 + this.getDifficulty() * 0.3;
  }

  saveHighScore() {
    const safeScore = Number.isFinite(this.score) ? Math.max(0, Math.floor(this.score)) : 0;
    if (safeScore > this.highScore) {
      this.highScore = safeScore;
      try {
        localStorage.setItem('retroRacerHighScore', this.highScore.toString());
      } catch (error) {
        console.warn('Could not save retro high score in this browser.', error);
      }
      return true;
    }
    return false;
  }

  reset() {
    this.score = 0;
    this.displayScore = 0;
    this.multiplier = 1;
    this.combo = 0;
    this.scorePopups = [];
  }
}
/**
 * Keyboard Controls Handler
 */
class Controls {
  constructor() {
    this.keys = {};
    this.leftPressed = false;
    this.rightPressed = false;
    this.boostPressed = false;
    this.pausePressed = false;
    this.callbacks = {
      left: null,
      right: null,
      boost: null,
      pause: null
    };

    this.setupListeners();
  }

  setupListeners() {
    document.addEventListener('keydown', (e) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
      if (this.keys[e.code]) return; // Prevent repeat
      this.keys[e.code] = true;

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          if (this.callbacks.left) this.callbacks.left();
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          if (this.callbacks.right) this.callbacks.right();
          break;
        case 'ArrowUp':
        case 'Space':
          e.preventDefault();
          if (this.callbacks.boost) this.callbacks.boost();
          break;
        case 'KeyP':
        case 'Escape':
          e.preventDefault();
          if (this.callbacks.pause) this.callbacks.pause();
          break;
      }
    });

    document.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  onLeft(callback) { this.callbacks.left = callback; }
  onRight(callback) { this.callbacks.right = callback; }
  onBoost(callback) { this.callbacks.boost = callback; }
  onPause(callback) { this.callbacks.pause = callback; }
}

/**
 * WebSocket Client for Browser Game
 */
class GameWebSocket {
  constructor() {
    this.ws = null;
    this.roomId = null;
    this.connected = false;
    this.controllerCount = 0;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 2000;

    this.callbacks = {
      onControl: null,
      onControllerJoined: null,
      onControllerLeft: null,
      onConnected: null,
      onDisconnected: null,
      onError: null
    };
  }

  resolveWebSocketUrl(wsUrl) {
    if (!wsUrl) {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${protocol}//${window.location.host}`;
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(wsUrl, window.location.origin);
    } catch {
      throw new Error('Invalid websocket URL.');
    }

    const expectedProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    if (parsedUrl.protocol !== expectedProtocol) {
      throw new Error(`WebSocket URL must use ${expectedProtocol}.`);
    }

    if (parsedUrl.host !== window.location.host || parsedUrl.username || parsedUrl.password) {
      throw new Error('WebSocket URL must use the same origin as this application.');
    }

    return parsedUrl.toString();
  }

  async createRoom() {
    try {
      const response = await fetch(new URL('/api/room/create', window.location.origin).toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin'
      });

      if (!response.ok) {
        throw new Error(`Room creation failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid room creation response.');
      }

      if (typeof data.roomId !== 'string' || !data.roomId.trim() || data.roomId.length > 128 || /[\u0000-\u001F\u007F]/.test(data.roomId)) {
        throw new Error('Server response is missing a valid roomId.');
      }

      this.roomId = data.roomId.trim();

      return {
        roomId: this.roomId,
        qrCode: typeof data.qrCode === 'string' ? data.qrCode : '',
        wsUrl: typeof data.wsUrl === 'string' ? this.resolveWebSocketUrl(data.wsUrl) : undefined
      };
    } catch (error) {
      console.error('Failed to create room:', error);
      throw error;
    }
  }

  connect(wsUrl) {
    const safeWsUrl = this.resolveWebSocketUrl(wsUrl);

    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(safeWsUrl);

        this.ws.onopen = () => {
          console.log('[WS] Connected to server');
          this.reconnectAttempts = 0;

          // Join room as game
          this.ws.send(JSON.stringify({
            type: 'JOIN_GAME',
            roomId: this.roomId
          }));
        };

        this.ws.onmessage = (event) => {
          if (typeof event.data !== 'string' || event.data.length > 16384) return;
          let message;
          try {
            message = JSON.parse(event.data);
          } catch {
            return;
          }
          if (!message || typeof message !== 'object' || Array.isArray(message) || typeof message.type !== 'string') return;
          this.handleMessage(message, resolve);
        };

        this.ws.onclose = () => {
          console.log('[WS] Disconnected');
          this.connected = false;
          if (this.callbacks.onDisconnected) {
            this.callbacks.onDisconnected();
          }
          this.attemptReconnect(safeWsUrl);
        };

        this.ws.onerror = (error) => {
          console.error('[WS] Error:', error);
          if (this.callbacks.onError) {
            this.callbacks.onError(error);
          }
          reject(error);
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  handleMessage(message, resolveConnect) {
    if (!message || typeof message !== 'object' || Array.isArray(message) || typeof message.type !== 'string') return;

    switch (message.type) {
      case 'JOINED':
        if (typeof message.roomId !== 'string' || message.roomId.length > 128 || typeof message.role !== 'string' || message.role.length > 32) return;
        this.connected = true;
        console.log(`[WS] Joined room ${message.roomId} as ${message.role}`);
        if (this.callbacks.onConnected) {
          this.callbacks.onConnected(message);
        }
        if (resolveConnect) resolveConnect(message);
        break;

      case 'CONTROL':
        if (['LEFT', 'RIGHT', 'BOOST'].includes(message.action) && this.callbacks.onControl) {
          this.callbacks.onControl({ action: message.action });
        }
        break;

      case 'CONTROLLER_JOINED':
        if (!Number.isSafeInteger(message.totalControllers) || message.totalControllers < 0 || message.totalControllers > 10000) return;
        this.controllerCount = message.totalControllers;
        console.log(`[WS] Controller joined (total: ${this.controllerCount})`);
        if (this.callbacks.onControllerJoined) {
          this.callbacks.onControllerJoined({ totalControllers: this.controllerCount });
        }
        break;

      case 'CONTROLLER_LEFT':
        if (!Number.isSafeInteger(message.totalControllers) || message.totalControllers < 0 || message.totalControllers > 10000) return;
        this.controllerCount = message.totalControllers;
        console.log(`[WS] Controller left (total: ${this.controllerCount})`);
        if (this.callbacks.onControllerLeft) {
          this.callbacks.onControllerLeft({ totalControllers: this.controllerCount });
        }
        break;

      case 'ERROR':
        console.error(`[WS] Server error: ${typeof message.message === 'string' ? message.message.slice(0, 256) : 'Unknown server error'}`);
        break;

      case 'PONG':
        // Heartbeat response
        break;
    }
  }

  sendGameState(state) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'GAME_STATE',
        state: state
      }));
    }
  }

  attemptReconnect(wsUrl) {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`[WS] Reconnecting... attempt ${this.reconnectAttempts}`);
      setTimeout(() => this.connect(wsUrl), this.reconnectDelay);
    }
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'PING' }));
      }
    }, 25000);
  }

  disconnect() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    if (this.ws) {
      this.ws.close();
    }
  }

  onControl(callback) { this.callbacks.onControl = callback; }
  onControllerJoined(callback) { this.callbacks.onControllerJoined = callback; }
  onControllerLeft(callback) { this.callbacks.onControllerLeft = callback; }
  onConnected(callback) { this.callbacks.onConnected = callback; }
  onDisconnected(callback) { this.callbacks.onDisconnected = callback; }
  onError(callback) { this.callbacks.onError = callback; }
}
/**
 * AI Driver for Browser (Rule-Based + Optional TF.js)
 */
class AIDriver {
  constructor() {
    this.enabled = false;
    this.decisionInterval = 10; // frames between decisions
    this.frameCount = 0;
    this.lastAction = 'STAY';
    this.reactionDelay = 3; // frames to simulate human reaction
    this.pendingAction = null;
    this.pendingFrames = 0;

    // Difficulty settings
    this.skillLevel = 0.85; // 0-1, how good the AI is
    this.lookAheadDistance = 0.45; // how far ahead AI can "see"
  }

  enable() {
    this.enabled = true;
    console.log('[AI] Autonomous driving enabled');
  }

  disable() {
    this.enabled = false;
    console.log('[AI] Autonomous driving disabled');
  }

  update(player, enemies, canvasHeight, speed) {
    if (!this.enabled) return null;

    this.frameCount++;

    // Process pending action with reaction delay
    if (this.pendingAction && this.pendingFrames > 0) {
      this.pendingFrames--;
      if (this.pendingFrames === 0) {
        const action = this.pendingAction;
        this.pendingAction = null;
        return action;
      }
      return null;
    }

    if (this.frameCount % this.decisionInterval !== 0) return null;

    const decision = this.decide(player, enemies, canvasHeight, speed);

    if (decision !== 'STAY') {
      // Add reaction delay for more human-like behavior
      this.pendingAction = decision;
      this.pendingFrames = this.reactionDelay;
      return null;
    }

    return null;
  }

  decide(player, enemies, canvasHeight, speed) {
    const playerLane = player.getCurrentLane();
    const playerY = player.y;

    // Simulate imperfect AI
    if (Math.random() > this.skillLevel) {
      return 'STAY'; // Sometimes fails to react
    }

    // Calculate danger for each lane
    const laneDanger = [0, 0, 0];
    const laneClosestEnemy = [Infinity, Infinity, Infinity];

    for (const enemy of enemies) {
      const relativeY = (playerY - enemy.y) / canvasHeight;

      // Only consider enemies ahead of player and within look-ahead
      if (relativeY > 0 && relativeY < this.lookAheadDistance) {
        const danger = 1 - (relativeY / this.lookAheadDistance);
        laneDanger[enemy.lane] += danger;

        if (relativeY < laneClosestEnemy[enemy.lane]) {
          laneClosestEnemy[enemy.lane] = relativeY;
        }
      }
    }

    // Adjust look-ahead based on speed
    const urgencyThreshold = 0.08 + (0.04 / Math.max(speed, 1));

    // Current lane is dangerous?
    if (laneClosestEnemy[playerLane] < urgencyThreshold) {
      // Must move! Find safest adjacent lane
      const leftSafe = playerLane > 0 ? laneDanger[playerLane - 1] : Infinity;
      const rightSafe = playerLane < 2 ? laneDanger[playerLane + 1] : Infinity;

      if (leftSafe < rightSafe && playerLane > 0) {
        return 'LEFT';
      } else if (rightSafe <= leftSafe && playerLane < 2) {
        return 'RIGHT';
      }
      // Trapped! Stay and hope for the best
      return 'STAY';
    }

    // Proactive: move to safest lane if danger is building
    const proactiveThreshold = 0.2;
    if (laneDanger[playerLane] > proactiveThreshold) {
      const adjacentLanes = [];
      if (playerLane > 0) adjacentLanes.push({ lane: playerLane - 1, danger: laneDanger[playerLane - 1], dir: 'LEFT' });
      if (playerLane < 2) adjacentLanes.push({ lane: playerLane + 1, danger: laneDanger[playerLane + 1], dir: 'RIGHT' });

      adjacentLanes.sort((a, b) => a.danger - b.danger);

      if (adjacentLanes.length > 0 && adjacentLanes[0].danger < laneDanger[playerLane] * 0.5) {
        return adjacentLanes[0].dir;
      }
    }

    // Prefer center lane when safe
    if (laneDanger[1] === 0 && playerLane !== 1) {
      if (playerLane === 0) return 'RIGHT';
      if (playerLane === 2) return 'LEFT';
    }

    return 'STAY';
  }

  reset() {
    this.frameCount = 0;
    this.lastAction = 'STAY';
    this.pendingAction = null;
    this.pendingFrames = 0;
  }
}
/**
 * Main Game Engine
 */
class Game {
  constructor() {
    this.canvas = document.getElementById('retro-game-canvas');
    this.renderer = new Renderer(this.canvas);
    this.player = new Player(this.renderer);
    this.enemyManager = new EnemyManager(this.renderer);
    this.collisionSystem = new CollisionSystem();
    this.scoreManager = new ScoreManager();
    this.controls = new Controls();
    this.wsClient = new GameWebSocket();
    this.aiDriver = new AIDriver();

    this.state = 'menu'; // menu, countdown, playing, paused, gameover
    this.countdownValue = 3;
    this.countdownTimer = 0;
    this.gameLoopId = null;
    this.lastFrameTime = 0;
    this.fps = 60;
    this.frameInterval = 1000 / this.fps;

    this.setupControls();
    this.setupUI();
  }

  setupControls() {
    // Keyboard controls
    this.controls.onLeft(() => {
      if (this.state === 'playing') this.player.moveLeft();
    });

    this.controls.onRight(() => {
      if (this.state === 'playing') this.player.moveRight();
    });

    this.controls.onBoost(() => {
      if (this.state === 'playing') this.player.activateBoost();
      if (this.state === 'paused') this.resume();
    });

    this.controls.onPause(() => {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
    });

    // WebSocket controls
    this.wsClient.onControl((message) => {
      if (this.state !== 'playing') return;

      switch (message.action) {
        case 'LEFT':
          this.player.moveLeft();
          break;
        case 'RIGHT':
          this.player.moveRight();
          break;
        case 'BOOST':
          this.player.activateBoost();
          break;
      }
    });
  }

  setupUI() {
    const startOverlay = document.getElementById('retroStartOverlay');
    const startForm = document.getElementById('retroStartForm');
    startForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = document.getElementById('retroPlayerName');
      const rawPlayerName = String(input.value ?? '');
      const playerName = sanitizePlayerName(rawPlayerName);
      input.value = playerName;
      if (!rawPlayerName.trim()) {
        input.focus();
        return;
      }
      startOverlay.classList.add('hidden');
      this.startGame();
    });

    // Game over buttons
    document.getElementById('retro-btn-restart').addEventListener('click', () => {
      this.startGame();
    });

    document.getElementById('retro-btn-menu').addEventListener('click', () => {
      this.state = 'menu';
      window.location.href = 'menu.html';
    });

    // On-screen controls for users who prefer buttons over keyboard
    const retroLeftButton = document.getElementById('retro-btn-left');
    const retroRightButton = document.getElementById('retro-btn-right');

    if (retroLeftButton) {
      retroLeftButton.addEventListener('click', () => {
        if (this.state === 'playing') this.player.moveLeft();
      });
    }

    if (retroRightButton) {
      retroRightButton.addEventListener('click', () => {
        if (this.state === 'playing') this.player.moveRight();
      });
    }
  }


  startGame() {
    this.reset();
    this.state = 'countdown';
    this.countdownValue = 3;
    this.countdownTimer = 0;
    this.showScreen('retro-game-screen');
    document.getElementById('retro-game-canvas').focus();
    this.startGameLoop();
  }

  reset() {
    this.player.reset();
    this.enemyManager.reset();
    this.collisionSystem.reset();
    this.scoreManager.reset();
    this.aiDriver.reset();
  }

  pause() {
    this.state = 'paused';
  }

  resume() {
    this.state = 'playing';
  }

  startGameLoop() {
    if (this.gameLoopId) {
      cancelAnimationFrame(this.gameLoopId);
    }
    this.lastFrameTime = performance.now();
    this.gameLoop(this.lastFrameTime);
  }

  gameLoop(timestamp) {
    this.gameLoopId = requestAnimationFrame((ts) => this.gameLoop(ts));

    const elapsed = timestamp - this.lastFrameTime;
    if (elapsed < this.frameInterval) return;
    this.lastFrameTime = timestamp - (elapsed % this.frameInterval);

    this.update();
    this.draw();
  }

  update() {
    if (this.state === 'countdown') {
      this.countdownTimer++;
      if (this.countdownTimer >= 60) {
        this.countdownTimer = 0;
        this.countdownValue--;
        if (this.countdownValue < 0) {
          this.state = 'playing';
        }
      }
      return;
    }

    if (this.state !== 'playing') return;

    const speed = this.scoreManager.getSpeed();
    const difficulty = this.scoreManager.getDifficulty();
    const effectiveSpeed = this.player.boostActive ? speed * 1.5 : speed;

    // AI update
    if (this.aiDriver.enabled) {
      const action = this.aiDriver.update(
        this.player,
        this.enemyManager.enemies,
        this.renderer.canvas.height,
        effectiveSpeed
      );

      if (action === 'LEFT') this.player.moveLeft();
      else if (action === 'RIGHT') this.player.moveRight();
    }

    // Update game objects
    this.player.update();
    this.enemyManager.update(effectiveSpeed, difficulty);
    this.scoreManager.update(this.enemyManager.enemies, this.player, effectiveSpeed);
    this.collisionSystem.updateExplosion();

    // Check collisions
    if (this.collisionSystem.check(this.player, this.enemyManager.enemies)) {
      this.gameOver();
    }

    // Update HUD
    this.updateHUD(effectiveSpeed);

    // Send game state to controllers
    if (this.wsClient.connected) {
      this.wsClient.sendGameState({
        isRunning: true,
        score: this.scoreManager.score,
        speed: effectiveSpeed,
        playerLane: this.player.getCurrentLane()
      });
    }
  }

  draw() {
    const speed = this.scoreManager.getSpeed();
    const effectiveSpeed = this.player.boostActive ? speed * 1.5 : speed;

    this.renderer.clear();

    if (this.state === 'countdown') {
      this.renderer.drawRoad(1);
      this.player.draw();
      this.renderer.drawCountdown(this.countdownValue);
      return;
    }

    // Draw game
    this.renderer.drawRoad(effectiveSpeed);
    this.enemyManager.draw();
    this.player.draw();
    this.collisionSystem.drawExplosion(this.renderer);
    this.scoreManager.drawPopups(this.renderer);

    if (this.state === 'paused') {
      this.renderer.drawPaused();
    }

    if (this.aiDriver.enabled) {
      this.renderer.drawAIIndicator();
    }
  }

  updateHUD(speed) {
    document.getElementById('retro-hud-score').textContent =
      this.scoreManager.displayScore.toLocaleString();
    document.getElementById('retro-hud-speed').textContent =
      speed.toFixed(1);
    document.getElementById('retro-hud-highscore').textContent =
      this.scoreManager.highScore.toLocaleString();
  }

  gameOver() {
    this.state = 'gameover';

    const isNewHighScore = this.scoreManager.saveHighScore();
    const playerName = sanitizePlayerName(document.getElementById('retroPlayerName').value || 'Player');
    const best = GameScores.recordRun('retro', playerName, this.scoreManager.score);
    this.scoreManager.highScore = Math.max(this.scoreManager.highScore, best?.score || 0);
    document.getElementById('retro-hud-highscore').textContent = this.scoreManager.highScore.toLocaleString();
    GameScores.render(document.getElementById('retroRecords'), 'retro');

    // Short delay to show explosion
    setTimeout(() => {
      document.getElementById('retro-final-score').textContent =
        this.scoreManager.score.toLocaleString();

      const highScoreMsg = document.getElementById('retro-high-score-msg');
      if (isNewHighScore) {
        highScoreMsg.textContent = '🏆 NEW HIGH SCORE! 🏆';
        highScoreMsg.style.color = '#FFD700';
      } else {
        highScoreMsg.textContent = 'Run complete';
        highScoreMsg.style.color = '#00ff00';
      }

      this.showScreen('retro-gameover-screen');

      if (this.wsClient.connected) {
        this.wsClient.sendGameState({
          isRunning: false,
          score: this.scoreManager.score,
          gameOver: true
        });
      }
    }, 800);
  }

  showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');

    const backButton = document.querySelector('#retroSection .back-btn');
    if (backButton) {
      backButton.style.display = screenId === 'retro-gameover-screen' ? 'none' : '';
    }
  }
}
/**
 * Application Entry Point
 */
document.addEventListener('DOMContentLoaded', () => {
  console.log('🏎️ Retro Racer initializing...');

  GameScores.render(document.getElementById('retroRecords'), 'retro');

  const game = new Game();

  // Make game globally accessible for debugging
  window.retroRacer = game;
  game.updateHUD(1);
  game.draw();

  console.log('🏎️ Retro Racer ready!');
  console.log('Controls: Arrow Keys / A,D to steer | Space for boost | P to pause');
});