import random

from backend.board import BONUS, BOTS, Board
from backend.challenge import Progress, make_challenge


class Game:
    def __init__(self, policy, seed=None, size=(6, 5), solo=False):
        self.rng = random.Random(seed)
        self.board = Board(*size, self.rng)
        self.policy = policy
        self.solo = solo
        self.bot_cfg = [] if solo else BOTS
        self.player = self.board.start
        self.bots = [] if solo else list(self.board.bot_starts)
        self.points = [0] * (len(self.bot_cfg) + 1)
        self.progress = Progress()
        self.challenge, self.last, self.tried, self.feedback = None, None, [], None
        self.phase = "move"

    def move(self, name):
        self.player = dict(self.board.moves(self.player))[name]
        for i, b in enumerate(self.bot_cfg):
            self.bots[i] = self.board.bot_step(self.bots[i], b["noise"], self.rng)
            if self.rng.random() < b["skill"]:
                self.points[i + 1] += self.board.bonus(self.bots[i])
        if self.board.bonus(self.player):
            self.progress.move(self.policy(self.progress.state))
            self.challenge = make_challenge(self.progress.level, self.rng, self.last)
            self.last = (self.challenge["op"], self.challenge["a"], self.challenge["b"])
            self.tried, self.phase = [], "challenge"
        else:
            self.phase = "over" if self.player[0] == 0 else "move"

    def answer(self, n):
        self.tried.append(n)
        if n == self.challenge["answer"]:
            self.points[0] += self.board.bonus(self.player)
            self.feedback = "ok"
            self.finish(first_try=len(self.tried) == 1)
        elif len(self.tried) == 1:
            self.feedback = "retry"
        else:
            self.feedback = "reveal"
            self.finish(first_try=False)

    def finish(self, first_try):
        self.progress.record(first_try)
        self.phase = "feedback"

    def next(self):
        self.challenge, self.feedback = None, None
        self.phase = "over" if self.player[0] == 0 else "move"

    def ranking(self):
        rows = [(p, i != 0, i) for i, p in enumerate(self.points)]
        return [
            {"id": i, "points": p}
            for p, _, i in sorted(rows, key=lambda r: (-r[0], r[1]))
        ]

    def view(self):
        c = self.challenge
        suggestion = None
        if self.phase == "move":
            name, to = self.board.suggest(self.player)
            suggestion = {"name": name, "to": to}
        return {
            "layout": self.board.layout,
            "bonus": BONUS,
            "phase": self.phase,
            "player": self.player,
            "bots": self.bots,
            "points": self.points,
            "legal": [n for n, _ in self.board.moves(self.player)]
            if self.phase == "move"
            else [],
            "suggestion": suggestion,
            "challenge": c
            and {
                "op": c["op"],
                "a": c["a"],
                "b": c["b"],
                "options": c["options"],
                "value": self.board.bonus(self.player),
                "answer": c["answer"] if self.phase == "feedback" else None,
            },
            "tried": self.tried,
            "feedback": self.feedback,
            "ranking": self.ranking() if self.phase == "over" else None,
            "solo": self.solo,
        }
