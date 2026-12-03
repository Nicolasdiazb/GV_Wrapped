# Grupo de vida

Phone-first closing story for the Grupo de vida Joven. People open one link, answer four questions, watch a full-screen story, and can leave a message. Those messages are read together at the end of the night ("Leer la mesa").

This is an original story in the grammar of a year-in-review (one idea per screen, progress bars, tap to advance). Do not add a Spotify logo, Spotify green, Spotify illustrations, or call the product Spotify Wrapped.

The audience is Spanish-speaking. Screen copy stays in Spanish. Code, comments, filenames, and this README stay in English.

## What to copy

Copy this whole `grupo-wrapped` folder. It is a static site. There is no build, no `package.json`, and no server code inside the folder.

```
grupo-wrapped/
  index.html      page shell, Spanish, noindex
  config.js       group name and the Apps Script URL
  app.js          story, questions, mesa client
  styles.css
  mesa.gs         paste into Google Apps Script (not served to the browser)
  photos/         eight JPEGs used by the story
  README.md
```

Do not publish the parent desktop folder. It has unrelated files.

## Run it

Open `index.html` through any static host. A `file://` open is a poor check: fonts and the mesa request behave differently.

Until `config.js` has a `scriptUrl`, the personal story still works. "Leer la mesa" then shows only the message saved on that phone, plus a note that the shared mesa is not connected.

## Publish the shared mesa

The shared store is a Google Sheet plus the script in `mesa.gs`.

1. Create a Google Sheet.
2. Extensions > Apps Script, and replace the default file with `mesa.gs`.
3. Deploy > New deployment > Web app.
4. Execute as: Me. Who has access: Anyone.
5. Paste the web app URL into `config.js`:

```js
window.MESA_CONFIG = {
  groupName: "Grupo de vida",
  scriptUrl: "https://script.google.com/macros/s/.../exec"
};
```

The browser only uses GET. A browser POST follows a redirect and drops the body, so list and save both go through `doGet` (`action=list` and `action=save`). The script also implements `doPost`. It locks writes, stores text as plain text (`@`) so a cell cannot run as a formula, and caps the sheet at 500 rows.

Columns: `id`, `name`, `word`, `message`, `createdAt`, `updatedAt`. Delete a row to keep it out of the closing reading.

Same browser updates its own row. The id lives in `localStorage` under `gv-wrapped-profile`.

## What is shared and what stays on the phone

Shared mesa columns are only name, word, and message.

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
- Colors come from the room: green chairs, navy, wood, cream paper, thin topographic lines.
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

`mesa.gs` does not need to be on the web server. It only has to be deployed in Apps Script, and `config.js` has to point at that deployment. Until `scriptUrl` is set, the personal story still works and the shared mesa stays disconnected.

After changing `mesa.gs`, create a new Apps Script deployment (or a new version). An old `/exec` URL keeps serving the previous version until you deploy again.
