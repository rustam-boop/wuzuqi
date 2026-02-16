const SIZE = 19;
const KOMI = 6.5;

const boardFrameEl = document.getElementById("board");
const boardEl = document.getElementById("playfield");
const statusEl = document.getElementById("status");
const scoreEl = document.getElementById("score");
const passBtn = document.getElementById("passBtn");
const undoBtn = document.getElementById("undoBtn");
const restartBtn = document.getElementById("restartBtn");
const toggleHintsBtn = document.getElementById("toggleHintsBtn");
const winBanner = document.getElementById("winBanner");
const resultEl = document.getElementById("result");

let board = [];
let currentPlayer = "black";
let prisoners = { black: 0, white: 0 };
let moves = [];
let hintsEnabled = true;
let gameOver = false;
let passCount = 0;
let scoringMode = false;
let deadMap = new Set();
let currentStep = 0;
let previousHash = "";

function initGame() {
  board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  currentPlayer = "black";
  prisoners = { black: 0, white: 0 };
  moves = [];
  hintsEnabled = true;
  gameOver = false;
  passCount = 0;
  scoringMode = false;
  deadMap = new Set();
  previousHash = hashBoard(board);
  winBanner.hidden = true;
  resultEl.textContent = "";
  renderBoard();
  updateStatus();
  updateScore();
  undoBtn.disabled = true;
}

function updateStatus() {
  if (scoringMode) {
    statusEl.textContent = "Подсчет: отметьте мертвые группы";
    return;
  }
  statusEl.textContent = currentPlayer === "black" ? "Ход: Черные" : "Ход: Белые";
}

function updateScore() {
  scoreEl.textContent = `Пленные: Ч ${prisoners.black} · Б ${prisoners.white} · Коми ${KOMI}`;
}

function renderBoard() {
  boardEl.innerHTML = "";
  const padValue = getComputedStyle(boardFrameEl).getPropertyValue("--pad").trim();
  const pad = Number.parseFloat(padValue) || 0;
  const available = Math.min(boardFrameEl.clientWidth, boardFrameEl.clientHeight) - pad * 2;
  const step = Math.floor(available / 18);
  const size = step * 18;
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
        const key = `${r},${c}`;
        if (deadMap.has(key)) stone.classList.add("dead");
        cell.appendChild(stone);
      } else if (hintsEnabled && !gameOver && !scoringMode) {
        cell.classList.add(currentPlayer === "black" ? "hint-black" : "hint-white");
      }

      boardEl.appendChild(cell);
    }
  }
}

function neighbors(row, col) {
  return [
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ].filter(([r, c]) => r >= 0 && r < SIZE && c >= 0 && c < SIZE);
}

function getGroup(row, col, visited) {
  const color = board[row][col];
  const stack = [[row, col]];
  const group = [];
  visited.add(`${row},${col}`);

  while (stack.length) {
    const [r, c] = stack.pop();
    group.push([r, c]);
    for (const [nr, nc] of neighbors(r, c)) {
      if (board[nr][nc] !== color) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      visited.add(key);
      stack.push([nr, nc]);
    }
  }

  return group;
}

function countLiberties(group) {
  const libs = new Set();
  for (const [r, c] of group) {
    for (const [nr, nc] of neighbors(r, c)) {
      if (board[nr][nc] === null) libs.add(`${nr},${nc}`);
    }
  }
  return libs.size;
}

function removeGroup(group) {
  for (const [r, c] of group) {
    board[r][c] = null;
  }
}

function hashBoard(state) {
  return state.map((row) => row.map((v) => (v ? v[0] : ".")).join("")).join("/");
}

function handleBoardClick(e) {
  if (gameOver || scoringMode || currentStep === 0) return;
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

function handleScoringClick(e) {
  if (!scoringMode) return;
  const rect = boardEl.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const col = Math.round(x / currentStep);
  const row = Math.round(y / currentStep);
  if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return;
  if (!board[row][col]) return;

  const visited = new Set();
  const group = getGroup(row, col, visited);
  const isDead = deadMap.has(`${row},${col}`);
  for (const [r, c] of group) {
    const key = `${r},${c}`;
    if (isDead) deadMap.delete(key);
    else deadMap.add(key);
  }
  renderBoard();
  updateScoringDisplay();
}

function placeStone(row, col) {
  if (board[row][col]) return;

  const snapshot = board.map((r) => r.slice());
  const captured = [];

  board[row][col] = currentPlayer;

  for (const [nr, nc] of neighbors(row, col)) {
    if (board[nr][nc] && board[nr][nc] !== currentPlayer) {
      const visited = new Set();
      const group = getGroup(nr, nc, visited);
      if (countLiberties(group) === 0) captured.push(group);
    }
  }

  captured.forEach((group) => removeGroup(group));

  const visitedSelf = new Set();
  const selfGroup = getGroup(row, col, visitedSelf);
  if (countLiberties(selfGroup) === 0) {
    board = snapshot;
    return;
  }

  const newHash = hashBoard(board);
  if (newHash === previousHash) {
    board = snapshot;
    return;
  }

  captured.forEach((group) => {
    prisoners[currentPlayer] += group.length;
  });

  moves.push({ board: snapshot, player: currentPlayer, prisoners: { ...prisoners }, hash: previousHash, passCount });
  previousHash = newHash;

  passCount = 0;
  currentPlayer = currentPlayer === "black" ? "white" : "black";
  undoBtn.disabled = moves.length === 0;
  renderBoard();
  updateStatus();
  updateScore();
}

function passMove() {
  if (gameOver || scoringMode) return;
  moves.push({ board: board.map((r) => r.slice()), player: currentPlayer, prisoners: { ...prisoners }, hash: previousHash, passCount });
  previousHash = hashBoard(board);
  passCount += 1;
  currentPlayer = currentPlayer === "black" ? "white" : "black";
  undoBtn.disabled = moves.length === 0;
  updateStatus();
  if (passCount >= 2) {
    enterScoring();
  }
}

function enterScoring() {
  scoringMode = true;
  updateStatus();
  renderBoard();
  updateScoringDisplay();
  winBanner.hidden = true;
}

function updateScoringDisplay() {
  const score = calculateScore();
  resultEl.textContent = `${score.winnerText} · ${score.detailText}`;
}

function calculateScore() {
  const tempBoard = board.map((r) => r.slice());
  const deadCounts = { black: 0, white: 0 };

  for (const key of deadMap) {
    const [r, c] = key.split(",").map(Number);
    const color = tempBoard[r][c];
    if (!color) continue;
    tempBoard[r][c] = null;
    deadCounts[color] += 1;
  }

  const territory = { black: 0, white: 0 };
  const visited = new Set();

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (tempBoard[r][c] !== null) continue;
      const key = `${r},${c}`;
      if (visited.has(key)) continue;
      const region = [];
      const owners = new Set();
      const stack = [[r, c]];
      visited.add(key);
      while (stack.length) {
        const [cr, cc] = stack.pop();
        region.push([cr, cc]);
        for (const [nr, nc] of neighbors(cr, cc)) {
          const value = tempBoard[nr][nc];
          if (value === null) {
            const nkey = `${nr},${nc}`;
            if (!visited.has(nkey)) {
              visited.add(nkey);
              stack.push([nr, nc]);
            }
          } else {
            owners.add(value);
          }
        }
      }
      if (owners.size === 1) {
        const owner = Array.from(owners)[0];
        territory[owner] += region.length;
      }
    }
  }

  const blackScore = territory.black + prisoners.black + deadCounts.white;
  const whiteScore = territory.white + prisoners.white + deadCounts.black + KOMI;
  const diff = Math.abs(blackScore - whiteScore).toFixed(1);

  return {
    blackScore,
    whiteScore,
    winnerText: blackScore > whiteScore ? `Победа Черных на ${diff}` : `Победа Белых на ${diff}`,
    detailText: `Ч: ${territory.black} тер. + ${prisoners.black} плен. + ${deadCounts.white} мертв. · Б: ${territory.white} тер. + ${prisoners.white} плен. + ${deadCounts.black} мертв. + коми ${KOMI}`,
  };
}

function undoMove() {
  if (moves.length === 0) return;
  const last = moves.pop();
  board = last.board.map((r) => r.slice());
  currentPlayer = last.player;
  prisoners = { ...last.prisoners };
  previousHash = last.hash;
  passCount = last.passCount;
  gameOver = false;
  scoringMode = false;
  deadMap = new Set();
  winBanner.hidden = true;
  resultEl.textContent = "";
  undoBtn.disabled = moves.length === 0;
  renderBoard();
  updateStatus();
  updateScore();
}

restartBtn.addEventListener("click", initGame);
passBtn.addEventListener("click", passMove);
undoBtn.addEventListener("click", undoMove);
boardEl.addEventListener("click", (e) => {
  if (scoringMode) handleScoringClick(e);
  else handleBoardClick(e);
});

toggleHintsBtn.addEventListener("click", () => {
  hintsEnabled = !hintsEnabled;
  toggleHintsBtn.textContent = `Подсказки: ${hintsEnabled ? "Вкл" : "Выкл"}`;
  renderBoard();
});

window.addEventListener("resize", () => {
  renderBoard();
});

initGame();
