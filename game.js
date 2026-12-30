const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const gameState = {
  width: 0,
  height: 0,
  dpr: window.devicePixelRatio || 1,
  player: null,
};

class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 18;
    this.color = '#38bdf8';
    this.outlineColor = '#e0f2fe';
    this.visorColor = '#0f172a';
    this.angle = 0;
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

  canvas.width = Math.floor(gameState.width * gameState.dpr);
  canvas.height = Math.floor(gameState.height * gameState.dpr);

  ctx.setTransform(gameState.dpr, 0, 0, gameState.dpr, 0, 0);

  if (gameState.player) {
    gameState.player.x = gameState.width / 2;
    gameState.player.y = gameState.height / 2;
  }
}

function render() {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, gameState.width, gameState.height);

  if (gameState.player) {
    gameState.player.draw(ctx);
  }
}

function gameLoop() {
  render();
  requestAnimationFrame(gameLoop);
}

function init() {
  resizeCanvas();
  gameState.player = new Player(gameState.width / 2, gameState.height / 2);
  window.addEventListener('resize', resizeCanvas);
  requestAnimationFrame(gameLoop);
}

init();
