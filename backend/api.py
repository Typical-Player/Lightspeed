import json

from backend.challenge import train
from backend.game import Game

SIZES = {1: (8, 3), 2: (14, 5), 3: (20, 7)}
agent, _ = train()
game: None = None


def new_game(level, solo=False):
    global game
    game = Game(agent.act, size=SIZES.get(level, SIZES[2]), solo=solo)
    return json.dumps(game.view())


def move(name):
    game.move(name)
    return json.dumps(game.view())


def answer(n):
    game.answer(n)
    return json.dumps(game.view())


def next_step():
    game.next()
    return json.dumps(game.view())
