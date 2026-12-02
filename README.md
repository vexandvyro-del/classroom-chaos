# Classroom Chaos

A browser-based multiplayer 3D arena prototype built with Three.js and a small Node.js WebSocket server. It adapts the reference images' open, colorful arenas, oversized tiled walls, readable block characters, and clear action cues into a large classroom with multiple routes.

## Run locally

1. Install Node.js 20 or newer.
2. In this folder, run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in a browser. Open another tab or device on the same network to join the same room.

The game uses the installed Three.js package for its browser renderer. Character move names, ranges, cooldowns, damage, and push values are kept together in `balance.json`, which is used by both the server and client.

## Deploy on Render

Create a **Web Service** from this folder. Set the build command to `npm install` and the start command to `npm start`. Render supplies the `PORT` variable used by the server. The server serves the browser client and WebSocket multiplayer from the same service; enable WebSocket connections in the service settings if prompted.

## Controls

- **WASD** move · **Shift** sprint · **Space** jump
- **Q** dash · **C** slide · **F** block
- **Mouse click** shared tag · **1–4** character moves
- **R** charged ultimate · Practice on the Weakest Dummy while waiting
- Hold the right mouse button and move the mouse to look around

## Prototype notes

Movement is client-predicted for responsive controls, with server speed and arena bounds. The server checks attack ranges, facing for blocks, move cooldowns, damage, ultimate charge, respawns, and a training dummy. The classroom geometry and combat use procedural low-poly shapes. The control panel can be dismissed with its × button.

Run `npm test` for the multiplayer integration checks. They cover movement limits, attacks, blocks, moves, dummy combat, status effects, removal, respawns, static file handling, and WebSocket message limits.

