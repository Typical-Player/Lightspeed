import random
from collections import defaultdict


class QLearning:
    def __init__(self, actions, alpha=0.1, gamma=0.9, epsilon=0.2, seed=0):
        self.actions = actions
        self.alpha, self.gamma, self.epsilon = alpha, gamma, epsilon
        self.q = defaultdict(float)
        self.rng = random.Random(seed)

    def best(self, state):
        values = [self.q[state, a] for a in self.actions]
        top = max(values)
        return self.rng.choice([a for a, v in zip(self.actions, values) if v == top])

    def act(self, state, explore=False):
        if explore and self.rng.random() < self.epsilon:
            return self.rng.choice(self.actions)
        return self.best(state)

    def update(self, state, action, reward, next_state):
        target = reward + self.gamma * max(self.q[next_state, a] for a in self.actions)
        self.q[state, action] += self.alpha * (target - self.q[state, action])
