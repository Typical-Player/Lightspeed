import csv
import random
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from backend.challenge import Student, session, train
from backend.game import Game
from ia_models import tree

ROOT = Path(__file__).resolve().parent.parent
PERFILES = {"bajo": 0.2, "medio": 0.5, "alto": 0.8}


def mean(xs):
    xs = list(xs)
    return sum(xs) / len(xs)


def save(name, rows):
    with open(ROOT / "datos" / name, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)


def datos_arbol(n=1000, seed=1):
    rng = random.Random(seed)
    steps = []
    for _ in range(n):
        student = Student(rng.uniform(0.1, 0.9), rng)
        steps += session(lambda s: rng.choice([-1, 0, 1]), student, rng)
    rows = [{"level": s["state"][0], "recent": s["state"][1]} for s in steps]
    return rows, [s["label"] for s in steps]


def evaluar(act, skill, n=300, seed=0):
    rng = random.Random(seed)
    steps = [s for _ in range(n) for s in session(act, Student(skill, rng), rng)]
    return {
        "exito": mean(s["solved"] for s in steps),
        "primer_intento": mean(s["first"] for s in steps),
        "intentos": mean(s["attempts"] for s in steps),
        "en_banda": mean(0.5 <= s["p1"] <= 0.85 for s in steps),
        "nivel": mean(s["level"] for s in steps),
    }


def jugar(agent, seguir_tutor, skill, seed):
    rng = random.Random(seed)
    student = Student(skill, rng)
    game = Game(agent.act, seed)
    retos = aciertos = 0
    while game.phase != "over":
        if game.phase == "move":
            v = game.view()
            game.move(
                v["suggestion"]["name"] if seguir_tutor else rng.choice(v["legal"])
            )
        elif game.phase == "challenge":
            c = game.challenge
            if student.attempt(game.progress.level, 4 - len(game.tried)):
                game.answer(c["answer"])
            else:
                game.answer(
                    rng.choice(
                        [
                            o
                            for o in c["options"]
                            if o != c["answer"] and o not in game.tried
                        ]
                    )
                )
        else:
            retos += 1
            aciertos += game.feedback == "ok"
            game.next()
    return {
        "puntos": game.points[0],
        "gana": game.points[0] > max(game.points[1:]),
        "retos": retos,
        "aciertos": aciertos,
    }


def main():
    runs = [train(seed=s) for s in range(5)]
    agent = runs[0][0]
    curve = [mean(c[i] for _, c in runs) for i in range(len(runs[0][1]))]
    smooth = [mean(curve[max(0, i - 49) : i + 1]) for i in range(len(curve))]
    save(
        "convergencia.csv",
        [
            {"episodio": i, "recompensa_media": c, "suavizada": s}
            for i, (c, s) in enumerate(zip(curve, smooth))
        ],
    )
    print(f"recompensa inicial {smooth[49]:.2f} -> final {smooth[-1]:.2f}")

    rows, labels = datos_arbol()
    arbol = tree.fit(rows, labels)
    test_rows, test_labels = datos_arbol(n=200, seed=2)
    acc = mean(tree.predict(arbol, r) == y for r, y in zip(test_rows, test_labels))
    print(f"arbol ID3: precision vs oraculo {acc:.2f}")

    rng = random.Random(0)
    politicas = {
        "aleatoria": lambda s: rng.choice([-1, 0, 1]),
        "fija": lambda s: 0,
        "arbol_ID3": lambda s: tree.predict(arbol, {"level": s[0], "recent": s[1]}),
        "q_learning": agent.act,
    }
    tabla = [
        {"politica": p, "perfil": n, **evaluar(act, skill)}
        for p, act in politicas.items()
        for n, skill in PERFILES.items()
    ]
    save("politicas.csv", tabla)
    for r in tabla:
        print(
            f"{r['politica']:<11}{r['perfil']:<6}"
            + "".join(f"{r[k]:>16.2f}" for k in list(r)[2:])
        )

    partidas = []
    for tutor in (True, False):
        for n, skill in PERFILES.items():
            games = [jugar(agent, tutor, skill, seed) for seed in range(300)]
            partidas.append(
                {
                    "movimiento": "tutor_A*" if tutor else "aleatorio",
                    "perfil": n,
                    "puntos": mean(g["puntos"] for g in games),
                    "victorias": mean(g["gana"] for g in games),
                    "exito_retos": sum(g["aciertos"] for g in games)
                    / max(1, sum(g["retos"] for g in games)),
                }
            )
    save("partidas.csv", partidas)
    for r in partidas:
        print(
            f"{r['movimiento']:<10}{r['perfil']:<6}"
            + "".join(f"{r[k]:>10.2f}" for k in list(r)[2:])
        )

    fig, ax = plt.subplots(figsize=(7, 4))
    for _, c in runs:
        ax.plot(
            [mean(c[max(0, i - 49) : i + 1]) for i in range(len(c))],
            alpha=0.25,
            color="gray",
        )
    ax.plot(smooth, color="C3", label="media de 5 semillas")
    ax.set(
        xlabel="episodio",
        ylabel="recompensa media por reto",
        title="Convergencia de Q-learning",
    )
    ax.legend()
    fig.savefig(
        ROOT / "docs" / "figuras" / "convergencia.png", dpi=150, bbox_inches="tight"
    )

    fig, axes = plt.subplots(1, 2, figsize=(10, 4))
    for ax, key, title in zip(
        axes, ["exito", "en_banda"], ["Éxito en ≤2 intentos", "Retos en zona adecuada"]
    ):
        for i, p in enumerate(politicas):
            ax.bar(
                [j + i * 0.2 for j in range(3)],
                [r[key] for r in tabla if r["politica"] == p],
                0.2,
                label=p,
            )
        ax.set_xticks([j + 0.3 for j in range(3)], list(PERFILES))
        ax.set(title=title, xlabel="perfil de estudiante", ylim=(0, 1))
    axes[0].legend()
    fig.savefig(
        ROOT / "docs" / "figuras" / "politicas.png", dpi=150, bbox_inches="tight"
    )


if __name__ == "__main__":
    main()
