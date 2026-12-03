# Grupo de vida

Phone-first closing story for the Grupo de vida Joven. People open one link, answer four questions, watch a full-screen story, and can leave a message. Those messages are read together at the end of the night ("Leer la mesa").

This is an original story in the grammar of a year-in-review (one idea per screen, progress bars, tap to advance). Do not add a Spotify logo, Spotify green, Spotify illustrations, or call the product Spotify Wrapped.

The audience is Spanish-speaking. Screen copy stays in Spanish. Code, comments, filenames, and this README stay in English.

## What to copy

Copy this whole `grupo-wrapped` folder. It is a static site. There is no build, no `package.json`, and no server code inside the folder.

```
grupo-wrapped/
  index.html      page shell, Spanish, noindex
  config.js       group name
  app.js          story, questions, mesa client
  styles.css
  mesa.txt        shared messages, one block per person
  mesa.gs         old Google Sheet script, not called by the page
  photos/         eight JPEGs used by the story
  README.md
```

Do not publish the parent desktop folder. It has unrelated files.

## Run it

Open `index.html` through any static host. A `file://` open is a poor check: fonts and the mesa request behave differently.

The personal story works with or without shared messages. "Leer la mesa" reads `mesa.txt`.

## Shared mesa

`mesa.txt` is the shared store. The page loads it, so every device sees the same blocks.

```
---
id: 123e4567-e89b-12d3-a456-426614174000
name: Ana
word: casa
at: 2026-12-03T21:40:00.000Z
updated: 2026-12-03T21:40:00.000Z

El mensaje
```

One block per person. `id` matches `[A-Za-z0-9-]{8,60}`. Name, word, and message are trimmed to 40, 24, and 240 characters. Delete a block to keep it out of the reading. The same browser updates its own block. The id lives in `localStorage` under `gv-wrapped-profile`. The file is capped at 500 blocks.

GitHub Pages only serves the file. A phone cannot save a new block back into the repository. Until that block is in `mesa.txt` on `main`, the page keeps the message on that phone and says it could not be saved to the shared mesa.

## What is shared and what stays on the phone

Shared mesa fields are only name, word, and message.

These answers never leave the device:

- "Un momento que te quieres llevar"
- "Qué te llevas de este grupo"

Limits: name 40, word 24, moment 160, keeping 160, message 240.

`index.html` sends `noindex, nofollow` because the photos identify people. Keep that.

## Story order

Defined in `storySlides()` in `app.js`.

1. Intro with the person's name.
2. First meeting, 26 February 2026. Caption: "26 de febrero de 2026. El primer grupo de vida."
3. Classroom, Vida de Adoración poster.
4. One circle photo only. Caption: "Celebramos todos los cumpleaños con tortas carísimas." Do not add a second story about the Somos sign. That sign is already in this photo.
5. Hallway, four photos in a 2 by 2 frame.
6. Stairs photo. Caption: "Todas las reuniones tuvieron foto final. Gracias a Diego." Do not put back a caption about the staircase itself.
7. Three separate figure cards, in this order, with a count-up:
   - Oraciones contestadas: `9834908450974537`
   - Veces que peleamos: `0`
   - Refrigerios repartidos: `9745897239073425790`
8. The person's word.
9. That word as a title, plus what they are keeping.
10. Share card (the stairs photo, name, word).
11. Guess the group's repeated word, only when the mesa is connected, there are at least 3 words, and one word appears at least twice. Otherwise this screen is skipped.
12. Leave a message.

Every photo kicker is the gray label "Reu Joven". The 26 February date is part of the first photo's sentence, not a separate label. Do not remove that date.

Night reading ("Leer la mesa") skips the questions and reads messages one by one, then the top repeated word when one exists, then a closing line.

## Figures

The two long numbers are jokes Nicolas supplied. They are not measured stats. Keep the digits exact. Do not invent attendance, months, percentages, or rankings.

Both long values are above `Number.MAX_SAFE_INTEGER`. The counter in `animateCount()` uses `BigInt`. Do not animate them with a normal `Number`.

## Photos

Portrait phones were cropping landscape photos. Each photo story keeps the same image as a blurred background and shows the full photo inside a cream frame (`object-fit: contain`). The hallway is four framed photos. Do not go back to full-bleed face crops.

Files:

| File | Scene |
| --- | --- |
| `photos/first-meeting.jpg` | First meeting, 26 February 2026 |
| `photos/salon.jpg` | Classroom and the Vida de Adoración poster |
| `photos/circle.jpg` | Circle, cake, Somos sign |
| `photos/hallway-wide.jpg` | Hallway grid and the blurred wash behind it |
| `photos/hallway-books.jpg` | Hallway grid |
| `photos/hallway-gate.jpg` | Hallway grid |
| `photos/doorway.jpg` | Hallway grid |
| `photos/stairs.jpg` | Final-photo story and the share card |

Do not name people who appear in the photos. The only personal credit on screen is the line Nicolas asked for: "Gracias a Diego."

## Visual rules already settled

- Mobile first. Check a portrait phone width (about 390 by 844) after layout changes.
- One idea per screen. The three figures are three screens, each a centered card.
- Long figure numbers stay on one line. The zero is a large italic Fraunces glyph.
- Questions and the message field are filled boxes with a full-width button.
- Type: Fraunces for titles, Outfit for UI and the long numbers.
- Colors come from the mark: wine, cranberry, cream paper, candle gold, thin topographic lines.
- Tap the right side to advance a story. Tap the left side, or the back arrow, to go back.

## Where to edit copy

- Photo sentences and kickers: `storySlides()` and `hallwayScene()` in `app.js`.
- Questions: `QUESTIONS`.
- The three figures: `SEASON_STATS`.
- Cover name: `groupName` in `config.js`. The story also says "primer año del grupo de vida Joven" where it used to say "temporada". Do not switch that phrasing back to "temporada".

## Hosting notes

This repository is the site. GitHub Pages serves the `main` branch from `/` (repository root). There is no build. `.nojekyll` is in the root so Pages publishes the files as they are.

Live URL: https://nicolasdiazb.github.io/GV_Wrapped/

Paths in `index.html` and `app.js` are relative (`styles.css`, `photos/...`), so they resolve under `/GV_Wrapped/`.

`mesa.txt` is served with the rest of the site. `mesa.gs` is not called.
