# The living manual

**[View the live site](https://living-manual-three.vercel.app)**

An interactive 3D repair manual. Search for a job, see the tools you need, and follow each step as the 3D model shows the parts being removed and installed. This is a proof of concept. The first vehicle is a 2006 VW Touareg V8, and the first jobs are the driveshaft center support bearing and the transfer case motor.

**Do not use this for real repairs yet.** The 3D shapes are based on pictures, and all dimensions are estimates.

## Getting started

Run `npm start` and open http://localhost:4500. Run `npm test` to run the tests. There are no dependencies to install.

## Contribution rules

- Do not guess values. Every value must list its source.
- If sources disagree, show both values. Do not average them.
- Only values from a factory source are marked as checked. Cite the manual, page and year, but do not copy its pages or drawings.
- Only submit photos you took yourself.

## Project structure

- `site/data/touareg-t1.json`: torque values, tools, jobs, steps, parts and sources
- `site/driveline.js`: the 3D parts, in millimeters, listed by part ID
- `site/shifter.js`: the transfer case motor and the parts around it
- `site/pose.js`: which parts are removed or installed at each step
- `site/looks.js`: the Outline, Simple and Real drawing styles
- `vercel.json`: deploys `site/` and sets the security headers

Three.js is included under its MIT license (`site/vendor/three/LICENSE`).
