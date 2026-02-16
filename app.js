const SIZE = 15;

const boardFrameEl = document.getElementById("board");
const boardEl = document.getElementById("playfield");
const statusEl = document.getElementById("status");
const restartBtn = document.getElementById("restartBtn");
const undoBtn = document.getElementById("undoBtn");
const toggleHintsBtn = document.getElementById("toggleHintsBtn");
const winBanner = document.getElementById("winBanner");
const winText = document.getElementById("winText");
const playAgainBtn = document.getElementById("playAgainBtn");

let board = [];
let currentPlayer = "black";
let gameOver = false;
let hintsEnabled = true;
let moves = [];
let currentStep = 0;

function initGame() {
  board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  currentPlayer = "black";
  gameOver = false;
  moves = [];
  winBanner.hidden = true;
  renderBoard();
  statusEl.textContent = "Ход: Черные";
  undoBtn.disabled = true;
}

function renderBoard() {
  boardEl.innerHTML = "";
  const padValue = getComputedStyle(boardFrameEl).getPropertyValue("--pad").trim();
  const pad = Number.parseFloat(padValue) || 0;
  const available = Math.min(boardFrameEl.clientWidth, boardFrameEl.clientHeight) - pad * 2;
  const step = Math.floor(available / 14);
  const size = step * 14;
  currentStep = step;
  boardEl.style.width = `${size}px`;
  boardEl.style.height = `${size}px`;
  boardEl.style.setProperty("--step", `${step}px`);
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);
      cell.style.left = `${c * step}px`;
      cell.style.top = `${r * step}px`;
      const value = board[r][c];
      if (value) {
        const stone = document.createElement("div");
        stone.className = `stone ${value}`;
        cell.appendChild(stone);
      } else if (hintsEnabled && !gameOver) {
        cell.classList.add(currentPlayer === "black" ? "hint-black" : "hint-white");
      }
      boardEl.appendChild(cell);
    }
  }
}

function handleBoardClick(e) {
  if (gameOver || currentStep === 0) return;
  const rect = boardEl.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const col = Math.round(x / currentStep);
  const row = Math.round(y / currentStep);
  if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return;
  const ix = col * currentStep;
  const iy = row * currentStep;
  const dx = x - ix;
  const dy = y - iy;
  const threshold = currentStep * 0.3;
  if (Math.hypot(dx, dy) > threshold) return;
  placeStone(row, col);
}

function placeStone(row, col) {
  if (board[row][col]) return;

  board[row][col] = currentPlayer;
  moves.push({ row, col, player: currentPlayer });

  const winLine = checkWin(row, col, currentPlayer);
  if (winLine) {
    gameOver = true;
    renderBoard();
    winLine.forEach(({ row: r, col: c }) => {
      const idx = r * SIZE + c;
      const cellEl = boardEl.children[idx];
      const stone = cellEl.querySelector(".stone");
      if (stone) stone.classList.add("win-glow");
    });
    winText.textContent = currentPlayer === "black" ? "Победа Черных!" : "Победа Белых!";
    winBanner.hidden = false;
    statusEl.textContent = "Игра завершена";
    undoBtn.disabled = true;
    return;
  }

  if (checkDraw()) {
    gameOver = true;
    renderBoard();
    winText.textContent = "Ничья!";
    winBanner.hidden = false;
    statusEl.textContent = "Игра завершена";
    undoBtn.disabled = true;
    return;
  }

  switchPlayer();
  renderBoard();
  undoBtn.disabled = false;
}

function checkWin(row, col, player) {
  const directions = [
    { dr: 1, dc: 0 },
    { dr: 0, dc: 1 },
    { dr: 1, dc: 1 },
    { dr: 1, dc: -1 },
  ];

  for (const { dr, dc } of directions) {
    const line = [{ row, col }];

    for (let i = 1; i < 5; i += 1) {
      const r = row + dr * i;
      const c = col + dc * i;
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) break;
      if (board[r][c] !== player) break;
      line.push({ row: r, col: c });
    }

    for (let i = 1; i < 5; i += 1) {
      const r = row - dr * i;
      const c = col - dc * i;
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) break;
      if (board[r][c] !== player) break;
      line.unshift({ row: r, col: c });
    }

    if (line.length >= 5) return line.slice(0, 5);
  }

  return null;
}

function checkDraw() {
  return moves.length >= SIZE * SIZE;
}

function switchPlayer() {
  currentPlayer = currentPlayer === "black" ? "white" : "black";
  statusEl.textContent = currentPlayer === "black" ? "Ход: Черные" : "Ход: Белые";
}

function resetGame() {
  initGame();
}

restartBtn.addEventListener("click", resetGame);
playAgainBtn.addEventListener("click", resetGame);
boardEl.addEventListener("click", handleBoardClick);

toggleHintsBtn.addEventListener("click", () => {
  hintsEnabled = !hintsEnabled;
  toggleHintsBtn.textContent = `Подсказки: ${hintsEnabled ? "Вкл" : "Выкл"}`;
  renderBoard();
});

undoBtn.addEventListener("click", () => {
  if (moves.length === 0 || gameOver) return;
  const last = moves.pop();
  board[last.row][last.col] = null;
  currentPlayer = last.player;
  statusEl.textContent = currentPlayer === "black" ? "Ход: Черные" : "Ход: Белые";
  renderBoard();
  undoBtn.disabled = moves.length === 0;
});

initGame();

window.addEventListener("resize", () => {
  renderBoard();
});
