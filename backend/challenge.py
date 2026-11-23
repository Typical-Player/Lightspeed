import math
import random
from collections import deque

from ia_models.qlearning import QLearning

LEVELS = 3
DIFFICULTY = [0.2, 0.5, 0.8]


def make_challenge(level, rng, last=None):
    while True:
        if level == 2:
            a = rng.randint(2, 9)
            b = rng.randint(1, a - 1)
            op, answer = "-", a - b
        else:
            a, b = rng.randint(1, 8), rng.randint(1, 8)
            if a + b > (5 if level == 0 else 9):
                continue
            op, answer = "+", a + b
        if (op, a, b) != last:
            break
    wrong = rng.sample([n for n in range(10) if n != answer], 3)
    return {"op": op, "a": a, "b": b, "answer": answer, "options": sorted(wrong + [answer])}


class Student:
    def __init__(self, skill, rng):
        self.skill, self.rng = skill, rng

    def p_correct(self, level, n_options):
        fit = 1 / (1 + math.exp(-8 * (self.skill - DIFFICULTY[level])))
        guess = 1 / n_options
        return guess + (1 - guess) * fit

    def attempt(self, level, n_options):
        ok = self.rng.random() < self.p_correct(level, n_options)
        if ok:
            self.skill = min(1, self.skill + 0.01)
        return ok


class Progress:
    def __init__(self):
        self.level = 1
        self.recent = deque([1, 1, 0, 0], maxlen=4)

    @property
    def state(self):
        return self.level, sum(self.recent)

    def move(self, delta):
        self.level = min(LEVELS - 1, max(0, self.level + delta))

    def record(self, first_try):
        self.recent.append(int(first_try))


def reward(progress):
    return -abs(sum(progress.recent) / 4 - 0.7)


def oracle(student, level):
    p = student.p_correct(level, 4)
    if p > 0.85 and level < LEVELS - 1:
        return 1
    if p < 0.5 and level > 0:
        return -1
    return 0


def session(act, student, rng, n=30, learn=None):
    progress, last, log = Progress(), None, []
    for _ in range(n):
        state = progress.state
        label = oracle(student, progress.level)
        action = act(state)
        progress.move(action)
        level = progress.level
        challenge = make_challenge(level, rng, last)
        last = (challenge["op"], challenge["a"], challenge["b"])
        p1 = student.p_correct(level, 4)
        first = student.attempt(level, 4)
        solved = first or student.attempt(level, 3)
        progress.record(first)
        r = reward(progress)
        if learn:
            learn(state, action, r, progress.state)
        log.append({"state": state, "label": label, "level": level, "p1": p1, "first": first,
                    "solved": solved, "attempts": 1 if first else 2, "reward": r})
    return log


def train(episodes=2000, seed=0):
    rng = random.Random(seed)
    agent = QLearning([-1, 0, 1], gamma=0.5, seed=seed)
    curve = []
    for ep in range(episodes):
        agent.epsilon = max(0.05, 0.5 * (1 - ep / (episodes * 0.7)))
        student = Student(rng.uniform(0.1, 0.9), rng)
        log = session(lambda s: agent.act(s, explore=True), student, rng, learn=agent.update)
        curve.append(sum(x["reward"] for x in log) / len(log))
    return agent, curve
