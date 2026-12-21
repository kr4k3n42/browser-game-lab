# YEET!

Throw a virtual phone. Catch it on green, wait for gold to double your points, or watch the screen crack. After every catch, decide whether to bank the run or risk it for a higher multiplier.

[Play YEET!](https://kr4k3n42.github.io/browser-game-lab/games/yeet/) · [Report a playtest](https://github.com/kr4k3n42/browser-game-lab/issues/new?template=yeet-playtest.yml) · [View feedback](https://github.com/kr4k3n42/browser-game-lab/issues?q=is%3Aissue%20%22YEET%21%22%20in%3Atitle)

## First playtest

Keep the actual phone still. Start in a standalone browser tab. Leave it open and refresh to get the latest release.

| Controls | Throw | Catch | Continue |
| --- | --- | --- | --- |
| Webcam | Choose **Play with hands**. Hold an empty palm still until the cue turns green. Flick up within the camera frame. | Close your fist when the falling phone reaches the green brackets. | Reopen your palm and wait for **Ready**. Flick to risk the score, or close and hold a new fist to bank. |
| Touch | Swipe one finger up on the screen. | Tap on green. | Choose **One more** or **Bank**. |
| Keyboard | Hold Space to charge and release to throw. | Press Space again on green. | Space continues. B banks a catch. |
| Mouse | Press and hold the playfield, then release. | Click on green. | Use the result buttons. |

A quick flick or stronger charge sends the phone higher. Every extra round raises the multiplier up to 10× and tightens the timing. Missing a catch clears the current run. Banked best scores stay in this browser. Use **Score card** after a bank or miss to save a picture of your result.

Camera mode needs HTTPS or localhost and browser permission. The tracker runs on your device. The game does not upload video or put it on the score card. The × on the camera preview stops the camera and switches to manual controls.

## Your first GitHub contribution

1. Try three rounds. Try to bank once, risk another toss, then go for the gold window.
2. Sign into GitHub and open [Report a playtest](https://github.com/kr4k3n42/browser-game-lab/issues/new?template=yeet-playtest.yml). An issue is a conversation about one observation or proposed change.
3. Give the issue a short title such as **My second flick started too soon**. Include your device, controls, what you did and what you saw. Submit it. No coding or installation is required.
4. When someone posts a fix, refresh the game, repeat the same steps, and comment on that issue with the result. Keep identifying details and webcam footage private.

## Rapid iteration

Use Node.js 24 from the repository root. Run `npm ci` on first checkout or after the lockfile changes.

```sh
npm run dev:yeet
```

This opens the game in Vite. Keep that tab open while editing. Saving changes updates the page. If the studio server is already running, open `/games/yeet/` on the address it prints. Add `?mobile` to preview the touch prompts, then test on a phone over HTTPS.

| Command | Purpose |
| --- | --- |
| `npm run test:yeet` | Check gesture detection, scoring boundaries, timing, and dropped frames. |
| `npm run build` | Type-check and build the studio for GitHub Pages. |
| `npm run preview` | Play the production build from the printed URL under `/games/yeet/`. |
| `npm run export:yeet` | Generate the self-contained `outputs/Yeet.html` snapshot. Keep generated copies out of Git. |

## Working on a change

Start from an up-to-date `main` branch. Create a short branch for one change, such as `feat/yeet-catch-cue`. Push the branch to your fork or to the shared repository if you have write access. Open a pull request to propose merging the change into `main`. Include the issue number, what the player should notice, and the devices and controls you tested. Run the tests and build first. After a merge, check the Pages deployment before asking playtesters to refresh.

| File | Tune here |
| --- | --- |
| `rules.mjs` | Height, airtime, catch windows and points |
| `gestures.mjs` | Open palm, flick and fist recognition |
| `camera.mjs`, `track-worker.js` | On-device camera inference and fallback |
| `game.mjs` | Input, game states, banking and result cards |
| `art.mjs`, `style.css`, `index.html` | Animated sprites, screen layout and menus |
| `sound.mjs` | Synthesized sound cues |

## Design decision

The player should hesitate before risking a good score. The phone is always virtual. The player's empty hand supplies the movement and a late catch earns the bonus. A second open palm after a catch prevents the original fist from banking by accident.

The two skyline backgrounds were generated with AI for this game. See the [tracker notices](tracking/NOTICE.txt), [Apache license](tracking/Apache-2.0.txt), [Jersey 10 license](fonts/jersey.txt) and [Space Grotesk license](fonts/space.txt).
