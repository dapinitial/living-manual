---

name: researching-a-job
description: Use when bolts, sizes, torque values, part numbers, tips or videos are missing for an assembly or repair in this manual, when someone picks an item from "What we still need", or when they ask to look up a schematic, parts diagram, repair guide, forum thread or how-to video.
---

# Researching a job

Work joint by joint. A joint is one place where a fastener holds parts together. The result is one research file, `research/<diagram-id>.json`, that a script can check and a person can approve. Research never edits `site/`.

## Steps

1. **List the joints first.** Open the diagram in `site/data/touareg-t1.json`. Write a joint for every part in `items`, with `holds` naming the parts on both sides. Every joint starts as `not-found`.
2. **Find a drawing with numbers on it.** Search for the parts diagram, the maker's installation guide and the repair guide for the exact year, engine and suspension.
3. **Look at the pictures.** Text alone does not show where a bolt goes. Open the PDF pages or pictures and look at each drawing. Reading tools often return only the text of a PDF, or nothing. When that happens, open the file it saved with a tool that shows images. Set the source's `read` to `picture` only after you have looked.
4. **Match numbers to parts.** For each number on the drawing: number, name, part number, size, count, then the joint it belongs to. Put the drawing and its number in `where`. A catalog row that no drawing places goes in `unmatched`, with your best guess in `why`.
5. **Cross-check.** Compare each value with a second, unrelated source. Two sites that copied the same page are one source. Keep every value that disagrees.
6. **Search for videos on purpose.** Do at least three searches: the job with this model, the job with the related Porsche Cayenne 955 or Audi Q7, and the name of the hard step. Record the time and what it shows. If you cannot watch it, record the link in `ask` for a person.
7. **Try to prove it wrong.** Open each source again and check the value, the unit, the year, the engine, front or rear, and air or coil suspension. Compare with what the manual already says, and add a question to `ask` if they conflict.
8. **Run `node tools/evidence.mjs research/<diagram-id>.json`** until it reports no problems.

## Where to look, strongest first

| Source                                                                                | How to use it                                                                                                                                                                       | `kind`            |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| VW's own repair manual, from [erWin](https://vw-us.erwin-store.com) or a printed copy | This settles a value. A person buys or owns it and reads out the value, the page and the edition. List every open question for the vehicle first, so one day pass answers them all. | `factory`         |
| VW bulletins and booklets on static.nhtsa.gov                                         | Free to read. Check the generation: many are for the 2011 and later truck.                                                                                                          | `factory`         |
| A parts catalog with drawings                                                         | Best for names, part numbers, counts and places. It rarely gives torque.                                                                                                            | `shop`            |
| The part maker's installation guide                                                   | Good for steps and pictures.                                                                                                                                                        | `maker`           |
| A copy of a workshop manual on another site                                           | A lead. It needs a second source.                                                                                                                                                   | `copy`            |
| ClubTouareg, Rennlist (Cayenne 955) and other owner forums                            | Best for tips and first-hand accounts. Search finds the thread, and a person opens it.                                                                                              | `forum`           |
| Videos                                                                                | Best for reach, order and tricks.                                                                                                                                                   | `forum` or `shop` |
| An AI answer, such as Google's AI search                                              | Never a source. Use it to find links, then open them.                                                                                                                               | none              |
| A torque chart that names no source, marks values as estimates or contradicts itself  | Do not use its values. Say in `unmatched` that you rejected it, and why.                                                                                                            | none              |

A value is settled by the factory manual, or by two unrelated sources that agree. Otherwise it stays open.

## The research file

```json
{
  "diagram": "rear-suspension",
  "vehicle": "2006 T1 (7L), 4.2 V8, air suspension",
  "sources": {
    "arnott-rear": {
      "name": "Arnott A-2523 installation instructions (PDF)",
      "kind": "maker",
      "url": "https://...",
      "read": "picture",
      "covers": "2004 to 2010 Touareg with air suspension"
    }
  },
  "joints": [
    {
      "name": "Rear strut, top",
      "holds": ["rear-struts", "body-shell"],
      "found": {
        "count": [{ "value": "4 on each side", "source": "arnott-rear", "where": "page 4, figure 6" }]
      },
      "status": "needs-person",
      "open": "Size, torque and part number"
    }
  ],
  "unmatched": [{ "name": "", "partNumber": "", "size": "", "count": "", "source": "", "where": "", "why": "" }],
  "tips": [{ "text": "In your own words.", "source": "", "where": "" }],
  "videos": [{ "id": "YouTube ID", "title": "", "by": "", "at": "4:10", "shows": "" }],
  "ask": ["A question that someone with the truck, or the VW manual, can answer in one line."]
}
```

| Field      | Values                                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read`     | `page` (you read it), `picture` (you looked at the drawing), `person` (someone read it to you), `search` (seen only in search results)                   |
| `found`    | `size`, `count`, `partNumber`, `torque`, `singleUse`. Each is a list, so sources that disagree sit side by side.                                         |
| `inferred` | Add `"inferred": true` and `because` to a value you worked out by matching two sources, such as a size from a bolt kit and a part number from a catalog. |
| `missing`  | The names of parts at this joint that the manual does not have yet, such as a sway bar.                                                                  |
| `status`   | `ready` (size, count and torque all seen), `needs-person` (something found, something open), `not-found`                                                 |

## When a site refuses

Write the link and the exact question in `ask`. The person can open the page and paste the answer, and then `read` is `person`. ClubTouareg refuses automated reading, so forum questions usually end up here.

## Finish

Tell the person how many joints are ready, what is open, what conflicts with the manual, and which three questions would help most. A person approves the file before any value goes into `site/data/`.
