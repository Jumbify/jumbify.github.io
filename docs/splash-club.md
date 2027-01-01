# Splash Club

Party Rush uses orthographic views for arenas and individual stations. The kart races use perspective chase cameras on phones and an orthographic TV overview. The white crest marks the wave contact line. The foam trails it. Scores, jumps and transfers come from the same clock and snapshots as the 2D arena.

Loop Rally and Shortcut Sprint share track coordinates in the existing snapshot. Each kart sends course progress in x and signed distance from the center in y. Every device reconstructs the same banked road from arc-length samples. The host resolves lateral contacts, drift boosts, pad and log crossings, and finish times. Whole percentages score 0–99 until the line. Finishers receive 120 minus the number who crossed earlier, preserving ties within the event score limit.

High Tide shrinks the dock radius from 260 to 170 between seconds 3 and 18. A bear falls when its center crosses the rim. The simulation, WebGL foam and fallback renderer use the same crest coordinates. Two crossing waves arrive 220 ms apart at the center, then the second pair approaches from the opposite sides. Each player can score once per crest. Snapshots carry the dock radius, a bit per resolved wave and each seat’s return time. A fall preserves the player’s connection and disables Jump until they land.

Ink Rink scores the same rectangular paint mask it renders. The host samples every brush together at 24 Hz. Overlapping claims leave the previous color intact. Each new mark resists repainting for 24 samples. Scores are tenths of a percent of the full canvas. A three-character brush sample encodes the position and dash width. The relay sends six recent samples per player and a complete history every half second. At eight players the full history fits in 11,520 characters. Host checkpoints retain this history so a reload reproduces the score, wet paint and stolen area.

Run `node --test tests/rush.test.mjs tests/arcade.test.mjs` and, with Playwright and Chromium available, `node tests/splash.cjs`. Set `SHOTS` to an existing directory to capture the phone and TV fixtures. These exercise rendering and snapshot handling. Check responsiveness and crowd readability with real players on phones before tuning the games.

## Three.js

The browser loads a local ES module only for these arenas. The existing Three.js MIT license in assets/vendor covers this bundle. To reproduce it in an empty temporary directory, run the following and copy three.min.js to assets/vendor.

```sh
npm install three@0.188.0 esbuild@0.28.2
cat >vendor.js <<'JS'
export {InstancedMesh,Matrix4,Scene,Group,Mesh,WebGLRenderer,OrthographicCamera,PerspectiveCamera,Vector3,DirectionalLight,HemisphereLight,MeshStandardMaterial,MeshBasicMaterial,PlaneGeometry,CylinderGeometry,SphereGeometry,ConeGeometry,TorusGeometry,CanvasTexture,SRGBColorSpace,LinearFilter,Color} from 'three';
export {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
JS
node_modules/.bin/esbuild vendor.js --bundle --format=esm --minify --supported:template-literal=false --outfile=three.min.js
```
