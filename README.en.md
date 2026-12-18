# MG67 Moto Simulator · Portfolio Edition 1.0

**[Play in your browser](https://mg67.ru/moto-simulator/)** · [Русский](README.md) · [Gallery](docs/portfolio/GALLERY.md) · [Case study in Russian](docs/portfolio/CASE_STUDY.md)

A browser motorcycle game with a second mode for reviewing road decisions. The interface and lessons are in Russian. Created by Глеб Симдянкин with OpenAI Codex.

![Summer ride](docs/portfolio/images/alpine.jpg)

## Run locally

Use Node.js 24 and a WebGL 2 browser. Run `npm ci`, then `npm run dev` and open [the local app](http://127.0.0.1:5173/). For a production preview, run `npm run build` and `npm run preview -- --port 4173 --strictPort`, then open [the deployment path](http://127.0.0.1:4173/moto-simulator/).

## Ride

Choose touring, sport or enduro. Explore freely or record a timed run through six sectors with traffic, collision recovery and local best times. Alpine Pass covers 8.4 km of summer switchbacks, bridges and a tunnel. Golden Autumn crosses 6.72 km of forest and villages. Northern Pass runs for 7.488 km past snowy slopes and a frozen lake. Snow is visual only.

Use WASD or arrows, Space to brake, C to cycle cameras, P to pause, R to restart and G to exit. Press F for photo mode, orbit with the mouse and press Enter to save a PNG. Riding requires a keyboard.

## Moto Academy

Try four actions per lesson. The ten scenes cover a turning car behind a van, a parked car door, a pothole behind a vehicle, wet rails, a turning truck, a narrowing gap, overtaking, a driveway, a pedestrian behind a bus and cascading braking. Mark a hazard by tapping or pressing Space. Compare outcomes using three views and replay markers. Progress lives in localStorage. Touch input is supported in the course.

![Decision review](docs/portfolio/images/002-comparison.jpg)

## Design and verification

The owner directed the product, reviewed handling and defined acceptance criteria. OpenAI Codex implemented code and tests. The main challenges were making keyboard input forgiving, matching computed visibility to geometry and keeping replay independent of display order. TypeScript modules separate fixed-step physics, Three.js rendering, Web Audio synthesis and lesson data. Each action has a stable ID. A timestamped sequence feeds all cameras. Vite builds static files.

Run `npm test` and `npm run test:handling`. After building, use installed Google Chrome and run `npm run test:keyboard`, `npm run test:graphics`, `npm run test:visual`, `npm run test:academy`, `npm run test:release`, `npm run e2e` and `npm run test:routes` sequentially. See [measurements](TEST_REPORT.md) and [deployment](DEPLOYMENT.md).

This educational prototype simplifies real traffic and cannot certify riding skills. See [methodology](EDUCATION_SOURCES.md). [Poly Haven assets](ASSETS.md) are CC0. [Three.js](public/THREE-LICENSE.txt) uses MIT. No open source license has been assigned to the project code.
