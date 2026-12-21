# Flappy Bird

> ✨ **ConfigKit VIP Project Guide** · A friendly guide for this community game.
>
> Check the current game files before relying on older notes; implementation details can change as the project evolves.


A small, mobile-friendly browser game built with plain HTML, CSS, and JavaScript.

## Files

- `index.html` — page markup and canvas
- `style.css` — responsive full-screen layout and sound button
- `game.js` — canvas rendering, controls, scoring, pipes, collision detection, and optional sound

## Controls

- Tap or click the game to flap.
- Press **Space** or **Arrow Up** on a keyboard.
- Use the speaker button to mute or enable sound.

## Compatibility notes

The game is designed to run inside a sandboxed iframe. Best-score storage and audio are optional and are wrapped in error handling because some sandbox configurations disable browser storage or audio APIs.

Open `index.html` through GitHub Pages at:

`https://huynhw19.github.io/games/flappy-bird/`


---

## 🌟 Project care and contribution tips

Keep changes focused, readable, and consistent with the existing game structure. Before editing, identify the file responsible for the behaviour you want to change and check whether a similar feature already exists. Test the game in the browser after each meaningful change, including keyboard and touch interaction where supported.

### A simple review checklist

- [ ] The game loads without new console errors.
- [ ] Controls behave as described on the target device.
- [ ] The change does not break existing scoring, restart, or navigation behaviour.
- [ ] Text and controls remain understandable at different screen sizes.
- [ ] Any new assets are appropriate to use and are included in the project correctly.

### 🔐 Safe project practices

Do not add passwords, private keys, access tokens, or personal information to the game files. Treat imported assets and external links as untrusted until reviewed. Keep examples and screenshots free of private details.

### 📝 Keep this guide current

Update the instructions whenever controls, assets, or gameplay behaviour change. Clearly describe what has been tested and note any known limitations.

**Have fun building, testing, and improving the game!** 💛
