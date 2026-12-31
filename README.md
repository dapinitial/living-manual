# The living manual

**[See it live](https://living-manual-three.vercel.app)**

A proof of concept: a repair manual you can take apart. Search what you are fixing, lay out your tools, and step through the job while the parts come off and go back on. It starts with a 2006 VW Touareg V8 and its center support bearing.

**Do not wrench from it yet.** The shapes are drawn from pictures and every size is an estimate.

## Run it

`npm start`, then http://localhost:4500. `npm test` runs the checks. There is nothing to install.

## The rules

- Never guess a number. Every value names its source.
- When sources disagree, show both. Never average.
- Only a factory source makes a value "checked". Cite the manual, page and year; never copy its pages or drawings.
- Photos must be your own.

## Where things are

- `site/data/touareg-t1.json`: every torque, tool, job, step, part and source
- `site/driveline.js`: the 3D parts, in millimetres, by part id
- `site/pose.js`: what comes off and goes on at each step
- `site/looks.js`: Outline, Simple and Real
- `vercel.json`: publishes `site/` with its security headers

Three.js is included under its MIT license (`site/vendor/three/LICENSE`).
