import heapq
from itertools import count


def astar(start, is_goal, successors, heuristic):
    tie = count()
    frontier = [(heuristic(start), next(tie), 0, start, [])]
    best = {start: 0}
    while frontier:
        _, _, cost, state, plan = heapq.heappop(frontier)
        if is_goal(state):
            return plan
        if cost > best[state]:
            continue
        for action, nxt, step in successors(state):
            new_cost = cost + step
            if new_cost < best.get(nxt, float("inf")):
                best[nxt] = new_cost
                heapq.heappush(
                    frontier,
                    (
                        new_cost + heuristic(nxt),
                        next(tie),
                        new_cost,
                        nxt,
                        plan + [action],
                    ),
                )
    return None
