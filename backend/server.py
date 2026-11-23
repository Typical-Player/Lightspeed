from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from backend.challenge import train
from backend.game import Game

agent, _ = train()
app = FastAPI()
SIZES = {1: (8, 3), 2: (14, 5), 3: (20, 7)}
game = Game(agent.act, size=SIZES[2])


@app.post("/api/new/{level}")
def new(level: int, solo: bool = False):
    global game
    game = Game(agent.act, size=SIZES.get(level, SIZES[2]), solo=solo)
    return game.view()


@app.post("/api/move/{name}")
def move(name: str):
    game.move(name)
    return game.view()


@app.post("/api/answer/{n}")
def answer(n: int):
    game.answer(n)
    return game.view()


@app.post("/api/next")
def next_step():
    game.next()
    return game.view()


app.mount(
    "/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True)
)
