const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const gameState = {
  width: 0,
  height: 0,
  dpr: window.devicePixelRatio || 1,
  groundY: 0,
  player: null,
  lastTime: 0,
  keys: {
    left: false,
    right: false,
    jump: false,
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

  update(dt, keys, boundsWidth, groundY) {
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

    this.vy += this.gravity * dt;
    this.y += this.vy * dt;

    const floorY = groundY - this.radius;
    if (this.y >= floorY) {
      this.y = floorY;
      this.vy = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    this.x = Math.max(this.radius, Math.min(boundsWidth - this.radius, this.x));
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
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

function resizeCanvas() {
  gameState.dpr = window.devicePixelRatio || 1;
  gameState.width = window.innerWidth;
  gameState.height = window.innerHeight;
  gameState.groundY = Math.floor(gameState.height * 0.78);

  canvas.width = Math.floor(gameState.width * gameState.dpr);
  canvas.height = Math.floor(gameState.height * gameState.dpr);

  ctx.setTransform(gameState.dpr, 0, 0, gameState.dpr, 0, 0);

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
  if (gameState.player) {
    gameState.player.update(dt, gameState.keys, gameState.width, gameState.groundY);
  }
}

function render() {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, gameState.width, gameState.height);

  // Ground surface
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, gameState.groundY, gameState.width, gameState.height - gameState.groundY);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, gameState.groundY);
  ctx.lineTo(gameState.width, gameState.groundY);
  ctx.stroke();

  if (gameState.player) {
    gameState.player.draw(ctx);
  }
}

function gameLoop(timestamp) {
  const dt = gameState.lastTime ? Math.min((timestamp - gameState.lastTime) / 1000, 0.05) : 0;
  gameState.lastTime = timestamp;

  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

function handleKeyChange(e, isPressed) {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    gameState.keys.left = isPressed;
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    gameState.keys.right = isPressed;
  } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    gameState.keys.jump = isPressed;
  }
}

function init() {
  resizeCanvas();
  gameState.player = new Player(gameState.width / 2, gameState.groundY - 18);
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', (e) => handleKeyChange(e, true));
  window.addEventListener('keyup', (e) => handleKeyChange(e, false));
  requestAnimationFrame(gameLoop);
}

init();
