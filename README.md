# The living manual

**[View the live site](https://living-manual-three.vercel.app)**

An interactive 3D repair manual. Search for a job, see the tools you need, and follow each step as the 3D model shows the parts being removed and installed. This is a proof of concept. The first vehicle is a 2006 VW Touareg V8, and the first jobs are the driveshaft center support bearing and the transfer case motor.

**Do not use this for real repairs yet.** The 3D shapes are based on pictures, and all dimensions are estimates.

## Getting started

Run `npm start` and open http://localhost:4500. The site has no dependencies. To check your changes, run `npm ci` once, then `npm run check` and `npm test`.

## Stock and builds

The manual starts with the truck as VW built it. A build lists what one owner changed. The first is [dapinitial's 2006 V8](site/data/builds/dapinitial-2006-v8.json). You can start from stock, copy a build, or pick single changes from several.

## Contribute

Corrections, tips, links and builds are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how, including how to use your own Claude. [CLAUDE.md](CLAUDE.md) has the rules every contribution must follow.

## Project structure

- `site/data/touareg-t1.json`: torque values, tools, jobs, steps, parts and sources
- `site/data/builds/`: one file for each truck that is not stock
- `site/builds.js`: how changes from different builds are mixed
- `site/driveline.js`, `corners.js`, `engine.js`, `rear.js`, `body.js` and `cabin.js`: the 3D parts, in millimeters, listed by part ID
- `site/intake.js` and `winch.js`: the intake manifold with its vacuum parts, and the winch
- `site/callouts.js`: the numbers around a parts diagram
- `site/shifter.js`: the transfer case motor and the parts around it
- `site/pose.js`: which parts are removed or installed at each step
- `site/looks.js`: the Outline, Simple and Real drawing styles
- `site/drive.js`, `yard.js`, `trail.js` and `driving.js`: driving the truck around. The speed, weight and grip are made up for fun
- `tools/serve.mjs`: the local server
- `tools/pages.mjs`: opens every page and looks for errors. It needs Playwright, and the file says how to get it
- `tools/live.mjs`: compares the live site with your files
- `tools/evidence.mjs`: checks a research file
- `vercel.json`: deploys `site/` and sets the security headers

Three.js is included under its MIT license (`site/vendor/three/LICENSE`).
