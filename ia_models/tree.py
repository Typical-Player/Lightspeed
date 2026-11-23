from collections import Counter
from math import log2


def entropy(labels):
    n = len(labels)
    return -sum(c / n * log2(c / n) for c in Counter(labels).values())


def gain(rows, labels, feature):
    groups = {}
    for row, label in zip(rows, labels):
        groups.setdefault(row[feature], []).append(label)
    remaining = sum(len(g) / len(labels) * entropy(g) for g in groups.values())
    return entropy(labels) - remaining


def fit(rows, labels, features=None):
    features = list(rows[0]) if features is None else features
    majority = Counter(labels).most_common(1)[0][0]
    if len(set(labels)) == 1 or not features:
        return majority
    best = max(features, key=lambda f: gain(rows, labels, f))
    rest = [f for f in features if f != best]
    branches = {}
    for value in {row[best] for row in rows}:
        idx = [i for i, row in enumerate(rows) if row[best] == value]
        branches[value] = fit([rows[i] for i in idx], [labels[i] for i in idx], rest)
    return best, branches, majority


def predict(tree, row):
    while isinstance(tree, tuple):
        feature, branches, majority = tree
        tree = branches.get(row[feature], majority)
    return tree
