# Runs inside the browser (Pyodide). Thin layer between the web page and arcengine games.
import types

import numpy as np
from arcengine import ActionInput, GameAction

_game = None


def load(source, class_name, game_id):
    """Execute a game file and create its game object. Returns its settings."""
    global _game
    mod = types.ModuleType("game_" + game_id)
    exec(compile(source, game_id + ".py", "exec"), mod.__dict__)
    _game = getattr(mod, class_name)()
    g = _game
    return {
        "tick_action": getattr(g, "TICK_ACTION", None),
        "tick_ms": getattr(g, "TICK_MS", 300),
        "hold": bool(getattr(g, "HOLD_KEYS", False)),
        "actions": [int(a) for a in g._available_actions],
        "levels": len(g._levels),
        "has_fog": getattr(g, "view_radius", None) is not None,   # game ships with fog on
        "custom_ui": hasattr(g, "ui_state"),     # game can describe itself for a high-res renderer
    }


def ui():
    """JSON description of the current state for a high-resolution renderer ('' if none)."""
    return _game.ui_state() if _game is not None and hasattr(_game, "ui_state") else ""


def set_fog(enabled, default_radius=2):
    if _game is not None and hasattr(_game, "view_radius"):
        _game.view_radius = default_radius if enabled else None


def fog_radius():
    return getattr(_game, "view_radius", None)


def step(action_id, x=-1, y=-1, start_level=0):
    """Perform one action. Returns (frames_bytes, n_frames, state, levels_completed, win_levels)."""
    g = _game
    data = {"x": int(x), "y": int(y)} if action_id == 6 else {}
    f = g.perform_action(ActionInput(id=GameAction.from_id(int(action_id)), data=data), raw=True)
    frames = list(f.frame)
    done = f.levels_completed
    if action_id == 0 and g.level_index < start_level:     # reset sent us below the chosen start level
        g.set_level(start_level)
        g._score = start_level
        done = start_level
        frames = [g.camera.render(g.current_level.get_sprites())]
    buf = b"".join(np.asarray(fr, dtype=np.int8).tobytes() for fr in frames)
    return buf, len(frames), f.state.name, int(done), int(f.win_levels)
