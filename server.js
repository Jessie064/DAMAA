const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public"))); // serve HTML & assets

// Game state
let game = {
  board: [],
  currentTurn: "black",
  mustContinueCapture: false,
  selectedPiece: null,
};

// Initialize board
function initBoard() {
  const board = [];
  for (let row = 0; row < 8; row++) {
    const boardRow = [];
    for (let col = 0; col < 8; col++) {
      let cell = null;
      if ((row + col) % 2 !== 0) {
        if (row < 3) cell = { color: "red", dama: false };
        else if (row > 4) cell = { color: "black", dama: false };
      }
      boardRow.push(cell);
    }
    board.push(boardRow);
  }
  return board;
}

game.board = initBoard();

// Validate move (supports unlimited diagonal for dama)
function isValidMove(game, from, to) {
  const piece = game.board[from.row][from.col];
  if (!piece || piece.color !== game.currentTurn) return false;

  const rowDiff = to.row - from.row;
  const colDiff = to.col - from.col;

  const isDama = piece.dama;

  // Dama moves diagonally any distance (path must be clear)
  if (isDama && Math.abs(rowDiff) === Math.abs(colDiff)) {
    const stepRow = rowDiff / Math.abs(rowDiff);
    const stepCol = colDiff / Math.abs(colDiff);
    let r = from.row + stepRow;
    let c = from.col + stepCol;

    while (r !== to.row && c !== to.col) {
      if (game.board[r][c]) return false; // path blocked
      r += stepRow;
      c += stepCol;
    }
    return true;
  }

  // Normal move (1 diagonal)
  const direction = piece.color === "black" ? -1 : 1;
  if (Math.abs(rowDiff) === 1 && Math.abs(colDiff) === 1 && (!piece.dama && rowDiff === direction)) {
    return true;
  }

  // Capture move (2 diagonals)
  if (Math.abs(rowDiff) === 2 && Math.abs(colDiff) === 2) {
    const midRow = from.row + rowDiff / 2;
    const midCol = from.col + colDiff / 2;
    const midPiece = game.board[midRow][midCol];
    if (midPiece && midPiece.color !== piece.color) return true;
  }

  return false;
}

// Make move
function makeMove(game, from, to) {
  const piece = game.board[from.row][from.col];
  const rowDiff = to.row - from.row;
  const colDiff = to.col - from.col;

  // Capture for normal pieces
  if (Math.abs(rowDiff) === 2 && Math.abs(colDiff) === 2 && !piece.dama) {
    const midRow = from.row + rowDiff / 2;
    const midCol = from.col + colDiff / 2;
    game.board[midRow][midCol] = null;
  }

  // Move piece
  game.board[to.row][to.col] = piece;
  game.board[from.row][from.col] = null;

  // Crown if needed
  if (!piece.dama && ((piece.color === "black" && to.row === 0) || (piece.color === "red" && to.row === 7))) {
    piece.dama = true;
  }

  // Switch turn
  game.currentTurn = game.currentTurn === "black" ? "red" : "black";

  return game;
}

// Routes
app.get("/game", (req, res) => res.json(game));

app.post("/game/reset", (req, res) => {
  game.board = initBoard();
  game.currentTurn = "black";
  game.mustContinueCapture = false;
  game.selectedPiece = null;
  res.json(game);
});

app.post("/game/move", (req, res) => {
  const { from, to } = req.body;
  if (!from || !to) return res.status(400).json({ error: "from and to required" });
  if (!isValidMove(game, from, to)) return res.status(400).json({ error: "Invalid move" });

  const updatedGame = makeMove(game, from, to);
  res.json(updatedGame);
});

// Serve index.html
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

// Start server
app.listen(PORT, () => console.log(`Dama API server running at http://localhost:${PORT}`));
