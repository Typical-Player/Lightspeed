from ia_models.search import astar

BONUS = {"a": 10, "b": 20}
MOVES = {"left": -1, "forward": 0, "right": 1}
BOTS = [{"noise": 0.3, "skill": 0.6}, {"noise": 0.1, "skill": 0.8}, {"noise": 0.5, "skill": 0.4}]


def generate(rows, cols, rng):
    grid = [["."] * cols for _ in range(rows)]
    grid[0] = ["M"] * cols
    c = cols // 2
    path = {(rows - 1, c)}
    for r in range(rows - 2, 0, -1):
        c = min(cols - 1, max(0, c + rng.choice([-1, 0, 1])))
        path.add((r, c))
    for r in range(1, rows - 1):
        for c in range(cols):
            x = rng.random()
            if (r, c) not in path and x < 0.2:
                grid[r][c] = "#"
            elif x > 0.92:
                grid[r][c] = "b"
            elif x > 0.78:
                grid[r][c] = "a"
    if not any(ch in BONUS for row in grid for ch in row):
        r, c = rng.choice([p for p in path if 0 < p[0] < rows - 1])
        grid[r][c] = "b"
    for r in range(rows - 1, 1, -1):
        for c in range(cols):
            ahead = [grid[r - 1][c + d] for d in MOVES.values() if 0 <= c + d < cols]
            if grid[r][c] != "#" and all(t == "#" for t in ahead):
                grid[r - 1][c] = "."
    return ["".join(row) for row in grid]


class Board:
    def __init__(self, rows, cols, rng):
        self.layout = generate(rows, cols, rng)
        self.start = (rows - 1, cols // 2)
        others = [c for c in range(cols) if c != cols // 2]
        self.bot_starts = [(rows - 1, others[i % len(others)]) for i in range(len(BOTS))]

    def tile(self, pos):
        return self.layout[pos[0]][pos[1]]

    def bonus(self, pos):
        return BONUS.get(self.tile(pos), 0)

    def moves(self, pos):
        r, c = pos
        options = [(name, (r - 1, c + d)) for name, d in MOVES.items() if 0 <= c + d < len(self.layout[0])]
        return [(name, p) for name, p in options if self.tile(p) != "#"]

    def successors(self, pos):
        return [(name, nxt, 3 - self.bonus(nxt) / 10) for name, nxt in self.moves(pos)]

    def suggest(self, pos):
        plan = astar(pos, lambda p: p[0] == 0, self.successors, lambda p: p[0])
        return plan[0], dict(self.moves(pos))[plan[0]]

    def bot_step(self, pos, noise, rng):
        if rng.random() < noise:
            return rng.choice(self.moves(pos))[1]
        return self.suggest(pos)[1]
