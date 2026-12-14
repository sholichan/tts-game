/**
 * Word Connect puzzle engine:
 * - Builds intersecting crossword grid from wheel letters
 * - Tracks revealed letters, solved words, and discovered bonus words
 * - Supports random hint and target-cell (hammer) hint
 */
export class WordConnectEngine {
  constructor(level) {
    this.level = level;
    this.rows = level.rows;
    this.cols = level.cols;
    this.cells = [];
    this.words = [];
    this.bonusSet = new Set((level.bonusWords || []).map((w) => w.toUpperCase()));
    this.foundBonusWords = [];

    this._buildGrid();
  }

  _buildGrid() {
    this.cells = Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.cols }, (_, c) => ({
        row: r,
        col: c,
        solution: null,
        revealed: false, // revealed via hint or solved word
        solved: false,   // belongs to at least one fully solved word
        wordIds: [],
      }))
    );

    this.words = this.level.words.map((w, idx) => {
      const answer = w.answer.toUpperCase();
      const wordObj = {
        id: idx,
        answer,
        row: w.row,
        col: w.col,
        direction: w.direction,
        solved: false,
        cells: [],
      };

      for (let i = 0; i < answer.length; i++) {
        const r = w.direction === 'across' ? w.row : w.row + i;
        const c = w.direction === 'across' ? w.col + i : w.col;
        const cell = this.cells[r][c];
        const ch = answer[i];

        if (cell.solution && cell.solution !== ch) {
          throw new Error(
            `Grid conflict at (${r},${c}): '${cell.solution}' vs '${ch}' in level ${this.level.id}`
          );
        }

        cell.solution = ch;
        cell.wordIds.push(idx);
        wordObj.cells.push({ row: r, col: c });
      }

      return wordObj;
    });
  }

  getCell(row, col) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
    return this.cells[row][col];
  }

  /**
   * Submit a connected word from the letter wheel.
   * Returns:
   *  - { status: 'solved', word, newlySolvedWords }
   *  - { status: 'already_solved', word }
   *  - { status: 'bonus', word: string }
   *  - { status: 'already_bonus', word: string }
   *  - { status: 'invalid' }
   */
  submitWord(rawWord) {
    const wordStr = rawWord.toUpperCase().trim();
    if (wordStr.length < 3) return { status: 'invalid' };

    const boardWord = this.words.find((w) => w.answer === wordStr);
    if (boardWord) {
      if (boardWord.solved) {
        return { status: 'already_solved', word: boardWord };
      }

      boardWord.solved = true;
      boardWord.cells.forEach(({ row, col }) => {
        const cell = this.cells[row][col];
        cell.revealed = true;
        cell.solved = true;
      });

      const newlySolvedWords = [boardWord, ...this._syncAutoSolvedWords()];
      return { status: 'solved', word: boardWord, newlySolvedWords };
    }

    if (this.bonusSet.has(wordStr)) {
      if (this.foundBonusWords.includes(wordStr)) {
        return { status: 'already_bonus', word: wordStr };
      }
      this.foundBonusWords.push(wordStr);
      return { status: 'bonus', word: wordStr };
    }

    return { status: 'invalid' };
  }

  /**
   * If all cells of any unsolved word are now revealed (e.g. via intersections/hints),
   * automatically mark that word as solved.
   */
  _syncAutoSolvedWords() {
    const autoSolved = [];
    for (const w of this.words) {
      if (!w.solved && w.cells.every(({ row, col }) => this.cells[row][col].revealed)) {
        w.solved = true;
        w.cells.forEach(({ row, col }) => {
          this.cells[row][col].solved = true;
        });
        autoSolved.push(w);
      }
    }
    return autoSolved;
  }

  revealRandomCell() {
    const hidden = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r][c];
        if (cell.solution && !cell.revealed) {
          hidden.push(cell);
        }
      }
    }
    if (hidden.length === 0) return null;

    const picked = hidden[Math.floor(Math.random() * hidden.length)];
    picked.revealed = true;
    const autoSolved = this._syncAutoSolvedWords();
    return { row: picked.row, col: picked.col, letter: picked.solution, autoSolved };
  }

  revealSpecificCell(row, col) {
    const cell = this.getCell(row, col);
    if (!cell || !cell.solution || cell.revealed) return null;

    cell.revealed = true;
    const autoSolved = this._syncAutoSolvedWords();
    return { row, col, letter: cell.solution, autoSolved };
  }

  isCompleted() {
    return this.words.every((w) => w.solved);
  }

  getStats() {
    const solvedWords = this.words.filter((w) => w.solved).length;
    return {
      solvedWords,
      totalWords: this.words.length,
      bonusCount: this.foundBonusWords.length,
    };
  }
}
