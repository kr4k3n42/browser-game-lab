# Browser Game Lab

Browser Game Lab is a prompt-driven studio for creating polished, publicly playable web games.

The repository has two deliberate properties:

1. Games can share proven infrastructure.
2. Games can diverge deeply and remain independent.

The shared foundation is useful, but it is not a creative constraint. A game-specific decision takes priority over a studio convention, and shared abstractions are added only after they have proved useful across more than one game.

## Start here

```powershell
npm install
npm run dev
```

Open the local URL shown by Vite, then choose **Afterglow** or **Perfect Pour** from the hub.

For **YEET!**, [play in the browser](https://kr4k3n42.github.io/browser-game-lab/games/yeet/) or [report a playtest](https://github.com/kr4k3n42/browser-game-lab/issues/new?template=yeet-playtest.yml). Run `npm run dev:yeet` for live updates while editing. See the [game guide](games/yeet/README.md) for controls and collaboration.

For Afterglow development and the handoff guide for Wyatt, see
[`games/afterglow/README.md`](games/afterglow/README.md).

## Repository map

- `games/` — independent game projects
- `packages/` — conservative shared systems
- `docs/` — preferences, collaboration rules, and decisions
- `.github/workflows/` — continuous deployment configuration

## Studio system

`docs/creative-preferences.md` is the canonical source of truth for preferences
that should travel between games. It uses three layers:

- **The Lock** — studio-wide commitments.
- **The Canvas** — each game's identity and creative direction.
- **The Remix** — intentional experiments that may or may not become shared practice.

This lets a game become deeply specific without losing the benefits of a shared
AI-readable workflow.

## Collaboration model

Describe ideas in plain language. The goal is to turn prompts into playable increments, keep game-specific work local to its game, and document decisions that should influence future projects.

## Public sharing

The root site is a small game hub. Individual games are separate entries under `games/`, so the hub can become a portfolio and each game can later be extracted, forked, or published independently.
