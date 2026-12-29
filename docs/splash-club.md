# Splash Club

Crown Chase, Ink Rink and High Tide share the Party Rush simulation. An orthographic camera projects the circular wall and player centers onto the dock. The white crest marks the wave contact line. The foam trails it. Scores, jumps and transfers come from the same clock and snapshots as the 2D arena.

Run `node --test tests/rush.test.mjs tests/arcade.test.mjs` and, with Playwright and Chromium available, `node tests/splash.cjs`. Set `SHOTS` to an existing directory to capture the phone and TV fixtures. These exercise rendering and snapshot handling. Check responsiveness and crowd readability with real players on phones before tuning the games.

## Three.js

The browser loads a local ES module only for these arenas. The existing Three.js MIT license in assets/vendor covers this bundle. To reproduce it in an empty temporary directory, run the following and copy three.min.js to assets/vendor.

```sh
npm install three@0.188.0 esbuild@0.28.2
cat >vendor.js <<'JS'
export {InstancedMesh,Matrix4,Scene,Group,Mesh,WebGLRenderer,OrthographicCamera,DirectionalLight,HemisphereLight,MeshStandardMaterial,MeshBasicMaterial,PlaneGeometry,CylinderGeometry,SphereGeometry,ConeGeometry,TorusGeometry,CanvasTexture,SRGBColorSpace,LinearFilter,Color} from 'three';
export {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
JS
node_modules/.bin/esbuild vendor.js --bundle --format=esm --minify --supported:template-literal=false --outfile=three.min.js
```
