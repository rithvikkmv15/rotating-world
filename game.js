const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const gameState = {
  width: 0,
  height: 0,
  dpr: window.devicePixelRatio || 1,
};

function resizeCanvas() {
  gameState.dpr = window.devicePixelRatio || 1;
  gameState.width = window.innerWidth;
  gameState.height = window.innerHeight;

  canvas.width = Math.floor(gameState.width * gameState.dpr);
  canvas.height = Math.floor(gameState.height * gameState.dpr);

  ctx.setTransform(gameState.dpr, 0, 0, gameState.dpr, 0, 0);
}

function render() {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, gameState.width, gameState.height);
}

function gameLoop() {
  render();
  requestAnimationFrame(gameLoop);
}

function init() {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  requestAnimationFrame(gameLoop);
}

init();
