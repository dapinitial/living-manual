# How to contribute

You can help without writing code. [Open an issue](https://github.com/dapinitial/living-manual/issues/new/choose) to report a mistake, share a tip, or send a link to a part, a video or a post.

To make the change yourself, open a pull request. You can do it by hand or with Claude Code.

## Set up

1. Install Node 22 or later.
2. Fork the repo on GitHub, then clone your fork.
3. Run `npm ci` to install the code checker. The site itself has no dependencies.
4. Run `npm start` and open http://localhost:4500.

## Use your own Claude

Open Claude Code in your clone. It reads `CLAUDE.md` automatically, so it already knows the rules. Then tell it what you know, for example:

> I replaced the front control arms on my 2005 V8. Interview me about the tools, bolt sizes and steps, add it as a job, and open a pull request.

You are responsible for what you submit. Check every value before you open the pull request.

## Research a job

1. Pick something from [What we still need](https://living-manual-three.vercel.app/#needed).
2. Tell Claude Code, for example: "Research the rear suspension bolts." It uses the skill in `.claude/skills/researching-a-job`. You can also follow that file by hand.
3. The result is one file in `research/`. Run `node tools/evidence.mjs research/<name>.json` to check it, answer any questions you can, and open a pull request with that file only.
4. A person approves the research before any value goes into the manual.

## Correct something

1. Change the value and keep its source.
2. Add an entry at the top of `corrections` in the vehicle file: what it said before, what it says now, and the source.

## Add a torque value or a fact

1. Add the source to `sources` with a name, a `kind` and a link. The kinds are `factory`, `maker`, `shop`, `forum`, `copy`, `owner`, `photo`, `practice`, `reference` and `notes`.
2. Add the value with that source. If a value is already there and yours is different, keep both.

## Add or correct a fluid

Fluids live only in `fluids` in the vehicle file, so an amount is never written twice. Each entry in `amounts` and `use` names its source. If something is not known, leave it out and say so in `missing`. `tools`, `parts`, `warn` and `job` fill in the rest of the card, so it reads like a recipe.

Tire pressures live in `pressures`, one entry for each kind of tire. Every row names its source. If you worked a number out from a load table, show the working in `notes`. Leave out `front` and `rear` when nobody gives a number, and the page says it is not found yet.

## Add a job

1. List its tools, including a `pinch` option and a `never` warning for any new tool.
2. Write the steps. Each step names its source. `takes` removes parts, `brings` shows a new part, and `fits` installs it. If the front of the truck goes up on stands, set `raised` to `front` on that step and to `no` on the step that lowers it. Set `steer` to `passenger`, `driver` or `straight` when the front wheels are turned, and `side` to `passenger` or `driver` when a part comes off one side only. `view` shows one step from a different place, such as `outside`.
3. Fill in `needs`: the parts with their count and number, the fluids, and the time if someone has timed it. Set `open` on a part whose number we still need. Never guess one.
4. Every bolt that comes off must go back on by the last step. A test checks this.

## Add a 3D part

1. Give it an ID in `parts`, then draw it with the same ID in the file for that area. `CLAUDE.md` lists them.
2. Say in `about` whether it was measured or drawn from photos.

## Add your truck

1. On the site, choose "My build", pick changes from other builds, and select "Copy my build file".
2. Save it as `site/data/builds/<your-github-name>-<your-truck>.json` and add its ID to `index.json`.
3. Fill in `vehicle` with the generation, year, engine, engine code, market and `paint` (an ID from `paints` in the vehicle file). A job counts as confirmed on your truck only if you write in `did` how you did it.
4. List only what is different from stock. `replaces` names the stock parts that come off, and `parts` names the ones that go on. `finish` gives a painted or coated part its color, by part ID. Set `kind` to `mod`, `repair`, or `option` for something the factory fitted, such as heated rear seats.
5. Add your own costs and notes if you want to. In `did`, write only what you did yourself.

## What happens to a pull request

1. Automatic checks run the formatter, the linter and the tests.
2. A person reviews it. Nothing goes live without that review.
3. Once merged, it is live within a minute.
