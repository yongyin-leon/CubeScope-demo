# CubeScope Demo

Static public demo build for CubeScope, a browser-native ENVI hyperspectral viewer prototype.

Demo URL after GitHub Pages deployment:

https://yongyin-leon.github.io/CubeScope-demo/

## What is included

- A prebuilt static demo under `site/`.
- CubeScope browser runtime assets needed by the demo.
- A tiny synthetic ENVI fixture used for deterministic browser validation.
- A remote sample catalog for public/demo datasets.

## What is not included

- The private in-progress CubeScope source repository.
- Local real test datasets.
- Files under `test-data/`.
- JavaScript sourcemaps from the private development repo.

## Notes

The demo prefers WebGPU where the browser supports it and falls back to WebGL. It is intended as an alpha reviewer/demo surface, not a final production release.
