const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const tutorialMessageElement = document.getElementById('tutorialMessage');
const completionScreen = document.getElementById('completionScreen');
const completionTitle = document.getElementById('completionTitle');
const completionDescription = document.getElementById('completionDescription');
const resumeGameButton = document.getElementById('resumeGame');
const continueLevelButton = document.getElementById('continueLevel');
const restartLevelButton = document.getElementById('restartLevel');
const pauseToggleButton = document.getElementById('pauseToggle');
const scoreValue = document.getElementById('scoreValue');
const timerValue = document.getElementById('timerValue');
const coinValue = document.getElementById('coinValue');
const rotationValue = document.getElementById('rotationValue');
const hazardValue = document.getElementById('hazardValue');
const livesValue = document.getElementById('livesValue');
const LEVEL_TWO_ROTATION_LIMIT = Math.PI;
const MAX_HAZARD_HITS = 3;
const HIT_INVULNERABILITY_SECONDS = 1;

const gameState = {
  width: 0,
  height: 0,
  dpr: window.devicePixelRatio || 1,
  groundY: 0,
  worldAngle: 0,
  rotationSpeed: 1.8,
  rotationProgress: 0,
  rotationDemonstrated: false,
  rotationUsed: 0,
  status: 'playing',
  level: 1,
  player: null,
  platforms: [],
  obstacles: [],
  environmentalHazards: [],
  collectibles: [],
  collectedItemIds: new Set(),
  elapsed: 0,
  hazardsHit: 0,
  invulnerabilityRemaining: 0,
  score: 0,
  lastTime: 0,
  keys: {
    left: false,
    right: false,
    jump: false,
    rotateLeft: false,
    rotateRight: false,
  },
  rotationButtons: {
    rotateLeft: false,
    rotateRight: false,
  },
};

class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 18;
    this.speed = 320;
    this.vy = 0;
    this.gravity = 1600;
    this.jumpForce = -620;
    this.isGrounded = false;
    this.color = '#38bdf8';
    this.outlineColor = '#e0f2fe';
    this.visorColor = '#0f172a';
    this.angle = 0;
  }

  update(dt, keys, boundsWidth, groundY, platforms) {
    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;

    if (moveDir !== 0) {
      this.x += moveDir * this.speed * dt;
      this.angle = moveDir < 0 ? Math.PI : 0;
    }

    if (keys.jump && this.isGrounded) {
      this.vy = this.jumpForce;
      this.isGrounded = false;
    }

    const prevBottom = this.y + this.radius;
    this.vy += this.gravity * dt;
    this.y += this.vy * dt;
    const newBottom = this.y + this.radius;

    this.isGrounded = false;

    // Platform top-landing collision
    if (this.vy >= 0) {
      for (const p of platforms) {
        const withinX = this.x + this.radius * 0.6 > p.x && this.x - this.radius * 0.6 < p.x + p.width;
        if (withinX && prevBottom <= p.y + 4 && newBottom >= p.y) {
          this.y = p.y - this.radius;
          this.vy = 0;
          this.isGrounded = true;
          break;
        }
      }
    }

    const floorY = groundY - this.radius;
    if (this.y >= floorY) {
      this.y = floorY;
      this.vy = 0;
      this.isGrounded = true;
    }

    this.x = Math.max(this.radius, Math.min(boundsWidth - this.radius, this.x));
  }

  draw(ctx, x = this.x, y = this.y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);

    // Subtle outer glow
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fill();

    // Main body
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = this.outlineColor;
    ctx.stroke();

    // Visor / facing indicator
    ctx.beginPath();
    ctx.arc(this.radius * 0.35, 0, this.radius * 0.38, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fillStyle = this.visorColor;
    ctx.fill();

    // Visor highlight
    ctx.beginPath();
    ctx.arc(this.radius * 0.45, -this.radius * 0.12, this.radius * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = '#bae6fd';
    ctx.fill();

    ctx.restore();
  }
}

function createWorld() {
  const w = gameState.width;
  const g = gameState.groundY;
  const verticalScale = Math.min(1, gameState.height / 1200);
  const platformY = (heightAboveGround) => g - heightAboveGround * verticalScale;

  if (gameState.level === 1) {
    gameState.platforms = [
      { x: w * 0.14, y: platformY(105), width: 150, height: 16 },
      { x: w * 0.42, y: platformY(185), width: 170, height: 16 },
      { x: w * 0.70, y: platformY(125), width: 160, height: 16 },
    ];

    gameState.obstacles = [
      { x: w * 0.30, y: g - 28, width: 28, height: 28, type: 'spike' },
      { x: w * 0.58, y: g - 28, width: 28, height: 28, type: 'spike' },
      {
        x: w * 0.42 + 70,
        y: platformY(185) - 24,
        width: 24,
        height: 24,
        type: 'spike',
        movement: { centerX: w * 0.42 + 70, amplitude: 38, frequency: 1.5, phase: 0 },
      },
    ];

    gameState.environmentalHazards = [
      { x: w * 0.38, y: g - 48, width: 48, height: 48, period: 4.5, activeDuration: 1.4, phase: 0 },
    ];

    gameState.collectibles = [
      { id: 'coin-1', x: w * 0.14 + 75, y: platformY(105) - 24, radius: 10 },
      { id: 'coin-2', x: w * 0.42 + 135, y: platformY(185) - 24, radius: 10 },
      { id: 'coin-3', x: w * 0.70 + 80, y: platformY(125) - 24, radius: 10 },
    ];
  } else {
    gameState.platforms = [
      { x: w * 0.28, y: platformY(105), width: 150, height: 16 },
      { x: w * 0.08, y: platformY(140), width: 135, height: 16 },
      { x: w * 0.50, y: platformY(155), width: 130, height: 16 },
      { x: w * 0.72, y: platformY(160), width: 130, height: 16 },
      { x: w * 0.82, y: platformY(130), width: 150, height: 16 },
    ];

    gameState.obstacles = [
      { x: w * 0.15, y: g - 28, width: 28, height: 28, type: 'spike' },
      { x: w * 0.55, y: g - 28, width: 28, height: 28, type: 'spike' },
      { x: w * 0.92, y: g - 28, width: 28, height: 28, type: 'spike' },
      {
        x: w * 0.08 + 35,
        y: platformY(140) - 24,
        width: 24,
        height: 24,
        type: 'spike',
        movement: { centerX: w * 0.08 + 35, amplitude: 12, frequency: 2, phase: 0 },
      },
      {
        x: w * 0.72 + 93,
        y: platformY(160) - 24,
        width: 24,
        height: 24,
        type: 'spike',
        movement: { centerX: w * 0.72 + 93, amplitude: 16, frequency: 2.2, phase: 1.2 },
      },
      { x: w * 0.50 + 34, y: platformY(155) - 24, width: 24, height: 24, type: 'spike' },
      { x: w * 0.82 + 112, y: platformY(130) - 24, width: 24, height: 24, type: 'spike' },
    ];

    gameState.environmentalHazards = [
      { x: w * 0.36, y: g - 48, width: 44, height: 48, period: 3.6, activeDuration: 1.5, phase: 0 },
      { x: w * 0.76, y: g - 48, width: 44, height: 48, period: 4.2, activeDuration: 1.6, phase: 1.4 },
    ];

    gameState.collectibles = [
      { id: 'coin-1', x: w * 0.28 + 75, y: platformY(105) - 24, radius: 10 },
      { id: 'coin-2', x: w * 0.08 + 112, y: platformY(140) - 24, radius: 10 },
      { id: 'coin-3', x: w * 0.50 + 96, y: platformY(155) - 24, radius: 10 },
      { id: 'coin-4', x: w * 0.72 + 25, y: platformY(160) - 24, radius: 10 },
      { id: 'coin-5', x: w * 0.82 + 70, y: platformY(130) - 24, radius: 10 },
    ];
  }
}

function resizeCanvas() {
  gameState.dpr = window.devicePixelRatio || 1;
  gameState.width = window.innerWidth;
  gameState.height = window.innerHeight;
  gameState.groundY = Math.floor(gameState.height * 0.78);

  canvas.width = Math.floor(gameState.width * gameState.dpr);
  canvas.height = Math.floor(gameState.height * gameState.dpr);

  ctx.setTransform(gameState.dpr, 0, 0, gameState.dpr, 0, 0);

  createWorld();

  if (gameState.player) {
    gameState.player.x = Math.min(gameState.width - gameState.player.radius, Math.max(gameState.player.radius, gameState.player.x));
    if (gameState.player.y > gameState.groundY - gameState.player.radius) {
      gameState.player.y = gameState.groundY - gameState.player.radius;
      gameState.player.vy = 0;
      gameState.player.isGrounded = true;
    }
  }
}

function update(dt) {
  if (gameState.status !== 'playing') return;

  gameState.elapsed += dt;
  gameState.invulnerabilityRemaining = Math.max(0, gameState.invulnerabilityRemaining - dt);

  for (const obstacle of gameState.obstacles) {
    if (obstacle.movement) {
      const { centerX, amplitude, frequency, phase } = obstacle.movement;
      obstacle.x = centerX + Math.sin(gameState.elapsed * frequency + phase) * amplitude;
    }
  }

  const rotateLeft = gameState.keys.rotateLeft || gameState.rotationButtons.rotateLeft;
  const rotateRight = gameState.keys.rotateRight || gameState.rotationButtons.rotateRight;
  const rotationDirection = Number(rotateRight) - Number(rotateLeft);
  if (rotationDirection !== 0) {
    const requestedRotation = gameState.rotationSpeed * dt;
    const remainingRotation = gameState.level === 2
      ? Math.max(0, LEVEL_TWO_ROTATION_LIMIT - gameState.rotationUsed)
      : requestedRotation;
    const rotationAmount = Math.min(requestedRotation, remainingRotation);
    const rotationDelta = rotationDirection * rotationAmount;
    gameState.worldAngle += rotationDelta;
    gameState.rotationProgress += Math.abs(rotationDelta);
    if (gameState.level === 2) {
      gameState.rotationUsed = Math.min(LEVEL_TWO_ROTATION_LIMIT, gameState.rotationUsed + rotationAmount);
    }
    if (gameState.rotationProgress >= 0.6) {
      gameState.rotationDemonstrated = true;
    }
  }

  if (gameState.player) {
    gameState.player.update(dt, gameState.keys, gameState.width, gameState.groundY, gameState.platforms);
    if (gameState.invulnerabilityRemaining === 0 && !checkHazardCollision()) {
      collectItems();
      if (gameState.collectedItemIds.size === gameState.collectibles.length) {
        completeLevel();
      }
    }
  }
}

function completeLevel() {
  gameState.status = gameState.level === 2 ? 'won' : 'levelComplete';
  if (gameState.status === 'won') {
    showGameOverlay('All Levels Complete!', 'You completed both stages.', {
      continueLabel: 'Play Again',
      restartHidden: true,
    });
  } else {
    showGameOverlay('Level 1 Complete!', 'Ready for a harder challenge?', {
      continueLabel: 'Continue to Level 2',
      restartLabel: 'Replay Level 1',
    });
  }
  updateTutorialMessage();
}

function showGameOverlay(title, description, options) {
  completionTitle.textContent = title;
  completionDescription.textContent = description;
  resumeGameButton.hidden = options.resumeLabel === undefined;
  resumeGameButton.textContent = options.resumeLabel || 'Resume';
  continueLevelButton.hidden = options.continueLabel === undefined;
  continueLevelButton.textContent = options.continueLabel || '';
  restartLevelButton.hidden = options.restartHidden === true;
  restartLevelButton.textContent = options.restartLabel || 'Restart Level';
  completionScreen.hidden = false;
  const focusTarget = options.resumeLabel !== undefined ? resumeGameButton
    : options.continueLabel !== undefined ? continueLevelButton
      : restartLevelButton;
  focusTarget.focus();
}

function togglePause() {
  if (gameState.status === 'playing') {
    gameState.status = 'paused';
    clearKeys();
    pauseToggleButton.textContent = 'Resume';
    pauseToggleButton.setAttribute('aria-label', 'Resume game');
    showGameOverlay('Paused', 'The game is paused.', {
      resumeLabel: 'Resume',
      restartLabel: 'Restart Level',
    });
  } else if (gameState.status === 'paused') {
    resumeGame();
  }
}

function resumeGame() {
  if (gameState.status !== 'paused') return;
  gameState.status = 'playing';
  clearKeys();
  completionScreen.hidden = true;
  pauseToggleButton.textContent = 'Pause';
  pauseToggleButton.setAttribute('aria-label', 'Pause game');
  pauseToggleButton.focus();
}

function startLevel(level) {
  gameState.level = level;
  gameState.status = 'playing';
  gameState.worldAngle = 0;
  gameState.rotationProgress = 0;
  gameState.rotationDemonstrated = false;
  gameState.rotationUsed = 0;
  gameState.elapsed = 0;
  gameState.hazardsHit = 0;
  gameState.invulnerabilityRemaining = 0;
  if (level === 1) {
    gameState.score = 0;
  }
  gameState.collectedItemIds.clear();
  createWorld();
  gameState.player = new Player(gameState.width / 2, gameState.groundY - 18);
  completionScreen.hidden = true;
  pauseToggleButton.textContent = 'Pause';
  pauseToggleButton.setAttribute('aria-label', 'Pause game');
  clearKeys();
  updateHud();
  updateTutorialMessage();
}

function circleTouchesRect(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return dx * dx + dy * dy <= circle.radius * circle.radius;
}

function isEnvironmentalHazardActive(hazard) {
  return (gameState.elapsed + hazard.phase) % hazard.period < hazard.activeDuration;
}

function checkHazardCollision() {
  const player = gameState.player;
  const playerBounds = { x: player.x, y: player.y, radius: player.radius };
  const touchingObstacle = gameState.obstacles.some((obstacle) => circleTouchesRect(playerBounds, obstacle));
  const touchingEnvironmentalHazard = gameState.environmentalHazards.some(
    (hazard) => isEnvironmentalHazardActive(hazard) && circleTouchesRect(playerBounds, hazard),
  );

  if (!touchingObstacle && !touchingEnvironmentalHazard) return false;

  player.x = gameState.width / 2;
  player.y = gameState.groundY - player.radius;
  player.vy = 0;
  player.isGrounded = true;
  gameState.hazardsHit += 1;
  gameState.invulnerabilityRemaining = HIT_INVULNERABILITY_SECONDS;
  updateHud();
  if (gameState.hazardsHit >= MAX_HAZARD_HITS) {
    gameState.status = 'lost';
    showGameOverlay('Level Failed', 'You ran out of lives. Try this level again.', {
      restartLabel: 'Restart Level',
    });
  }
  return true;
}

function collectItems() {
  const player = gameState.player;
  for (const item of gameState.collectibles) {
    if (gameState.collectedItemIds.has(item.id)) continue;

    const dx = player.x - item.x;
    const dy = player.y - item.y;
    if (dx * dx + dy * dy <= (player.radius + item.radius) ** 2) {
      gameState.collectedItemIds.add(item.id);
      gameState.score += 100;
      updateHud();
    }
  }
}

function formatTime(seconds) {
  const totalSeconds = Math.floor(seconds);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const remainingSeconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
}

function updateHud() {
  const values = [
    [scoreValue, String(gameState.score)],
    [timerValue, formatTime(gameState.elapsed)],
    [coinValue, `${gameState.collectedItemIds.size}/${gameState.collectibles.length}`],
    [rotationValue, gameState.level === 2
      ? `${Math.ceil(rotationRemaining() * 180 / Math.PI)} deg`
      : 'Unlimited'],
    [hazardValue, String(gameState.hazardsHit)],
    [livesValue, String(Math.max(0, MAX_HAZARD_HITS - gameState.hazardsHit))],
  ];

  for (const [element, value] of values) {
    if (element.textContent !== value) {
      element.textContent = value;
    }
  }
}

function updateTutorialMessage() {
  const collectedCount = gameState.collectedItemIds.size;
  let message;
  if (gameState.status === 'won') {
    message = 'All levels complete! You mastered the rotating world.';
  } else if (gameState.status === 'levelComplete') {
    message = 'Level 1 complete! You learned to rotate the world.';
  } else if (gameState.status === 'lost') {
    message = 'Level failed. Restart to try again.';
  } else if (gameState.status === 'paused') {
    message = 'Game paused.';
  } else if (gameState.level === 2) {
    message = rotationRemaining() === 0
      ? 'Rotation depleted. Collect 5 coins without turning.'
      : 'Level 2: Collect 5 coins; 180 deg total rotation.';
  } else if (!gameState.rotationDemonstrated) {
    message = 'Level 1: Move A/D, jump Space; rotate Q/E or use the buttons.';
  } else if (collectedCount === 0) {
    message = 'Good turn! Move and jump to reach a gold coin.';
  } else if (collectedCount < gameState.collectibles.length) {
    message = 'Nice! Collect the remaining coins. Rotate to reach their platforms.';
  } else {
    message = 'Level 1 complete! You learned to rotate the world.';
  }

  if (tutorialMessageElement.textContent !== message) {
    tutorialMessageElement.textContent = message;
  }
}

function rotationRemaining() {
  return gameState.level === 2
    ? Math.max(0, LEVEL_TWO_ROTATION_LIMIT - gameState.rotationUsed)
    : Infinity;
}

function render() {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, gameState.width, gameState.height);

  const cameraX = gameState.width / 2;
  const cameraY = gameState.player
    ? gameState.groundY - gameState.player.radius
    : gameState.groundY;

  // Keep the player anchored while the world follows and rotates around them
  ctx.save();
  if (gameState.player) {
    ctx.translate(cameraX, cameraY);
    ctx.rotate(gameState.worldAngle);
    ctx.translate(-gameState.player.x, -gameState.player.y);
  }

  // Ground surface (extended so edges stay covered during rotation)
  const pad = Math.max(gameState.width, gameState.height);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-pad, gameState.groundY, gameState.width + pad * 2, gameState.height + pad);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-pad, gameState.groundY);
  ctx.lineTo(gameState.width + pad, gameState.groundY);
  ctx.stroke();

  // Platforms
  for (const p of gameState.platforms) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(p.x, p.y, p.width, 4);
  }

  // Obstacles (spikes)
  for (const obs of gameState.obstacles) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(obs.x, obs.y + obs.height);
    ctx.lineTo(obs.x + obs.width / 2, obs.y);
    ctx.lineTo(obs.x + obs.width, obs.y + obs.height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  for (const hazard of gameState.environmentalHazards) {
    if (!isEnvironmentalHazardActive(hazard)) {
      ctx.fillStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.fillRect(hazard.x, gameState.groundY - 5, hazard.width, 5);
      continue;
    }

    ctx.beginPath();
    ctx.moveTo(hazard.x, gameState.groundY);
    ctx.lineTo(hazard.x + hazard.width * 0.22, hazard.y + hazard.height * 0.4);
    ctx.lineTo(hazard.x + hazard.width * 0.42, gameState.groundY);
    ctx.lineTo(hazard.x + hazard.width * 0.65, hazard.y);
    ctx.lineTo(hazard.x + hazard.width * 0.82, gameState.groundY);
    ctx.lineTo(hazard.x + hazard.width, gameState.groundY);
    ctx.closePath();
    ctx.fillStyle = '#f97316';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fde047';
    ctx.stroke();
  }

  for (const item of gameState.collectibles) {
    if (gameState.collectedItemIds.has(item.id)) continue;

    ctx.beginPath();
    ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(item.x - item.radius * 0.3, item.y - item.radius * 0.3, item.radius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = '#fff7ae';
    ctx.fill();
  }

  ctx.restore();

  if (gameState.player) {
    gameState.player.draw(ctx, cameraX, cameraY);
  }

  updateHud();
  updateTutorialMessage();
}

function gameLoop(timestamp) {
  const dt = gameState.lastTime ? Math.min((timestamp - gameState.lastTime) / 1000, 0.05) : 0;
  gameState.lastTime = timestamp;

  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

function handleKeyChange(e, isPressed) {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    if (isPressed && !e.repeat) togglePause();
    return;
  }

  if (gameState.status !== 'playing') return;

  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) {
    e.preventDefault();
  }

  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    gameState.keys.left = isPressed;
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    gameState.keys.right = isPressed;
  } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    gameState.keys.jump = isPressed;
  } else if (e.code === 'KeyQ') {
    gameState.keys.rotateLeft = isPressed;
  } else if (e.code === 'KeyE') {
    gameState.keys.rotateRight = isPressed;
  }
}

function clearKeys() {
  for (const key of Object.keys(gameState.keys)) {
    gameState.keys[key] = false;
  }
  for (const key of Object.keys(gameState.rotationButtons)) {
    gameState.rotationButtons[key] = false;
  }
}

function init() {
  resizeCanvas();
  gameState.player = new Player(gameState.width / 2, gameState.groundY - 18);
  resumeGameButton.addEventListener('click', resumeGame);
  pauseToggleButton.addEventListener('click', togglePause);
  continueLevelButton.addEventListener('click', () => {
    startLevel(gameState.level === 1 ? 2 : 1);
  });
  restartLevelButton.addEventListener('click', () => {
    startLevel(gameState.level);
  });
  for (const [id, key] of [
    ['rotateCounterclockwise', 'rotateLeft'],
    ['rotateClockwise', 'rotateRight'],
  ]) {
    const button = document.getElementById(id);
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      gameState.rotationButtons[key] = true;
      button.setPointerCapture(e.pointerId);
    });
    for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(eventName, () => {
        gameState.rotationButtons[key] = false;
      });
    }
  }
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', (e) => handleKeyChange(e, true));
  window.addEventListener('keyup', (e) => handleKeyChange(e, false));
  window.addEventListener('blur', clearKeys);
  requestAnimationFrame(gameLoop);
}

init();
