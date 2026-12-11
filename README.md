# ATOM games

Small puzzle and arcade games built on the ARC-AGI-3 game engine
([arcengine](https://pypi.org/project/arcengine/)). The site is fully static:
the Python games run in the visitor's browser through [Pyodide](https://pyodide.org).

| Game | What it is |
|---|---|
| Bounce (`bnce`) | Roll and jump the red ball through every ring, then reach the exit |
| Cut the Rope (`ctrp`) | Click ropes to swing the candy into Om Nom's mouth |
| Sequence and Compose (`seqc`) | Numbers in order, key halves, paint mixing - partially observable |
| Brick Builder (`brik`) | Build the outlined shape from red bricks; throw blue ones in the acid |

## Files

- `index.html` - the whole website (menu + player)
- `bundle.js` - generated: the engine and game source code the page runs
- `bridge.py` - the small Python layer between the page and the games
- `build.py` - regenerates `bundle.js` from `../environment_files`

## Updating a game

```bash
cd ~/phd/Atom/atom-games
python build.py            # after editing a game in ../environment_files
git add -A && git commit -m "Update games" && git push
```

## Running it locally

```bash
cd ~/phd/Atom/atom-games
python -m http.server 8000     # then open http://localhost:8000
```
