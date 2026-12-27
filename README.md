# Introibo

Learn the Latin of the Traditional Latin Mass (1962 Missal) and common Catholic prayers. Plain HTML, CSS and
JavaScript modules: no framework, no build step, no account, no network calls once it is loaded.

## Run it

    npm start            # serves the folder at http://localhost:8080 (needs Python 3)
    npm test             # checks the texts, the pronunciation rules and the review schedule (Node 20 or later)

**Offline on your phone.** Put this folder on any https static host (GitHub Pages, Netlify, Cloudflare Pages), open
it once, and add it to the Home Screen. The service worker stores every file, fonts included.
**Offline on a computer.** Open `dist/introibo.html`. It is the whole app in one file and needs no server.

## Where things are

    data/ordinary.json       the Ordinary, part by part
    data/prefaces.json       texts for the "preface" slot (five so far)
    data/prayers.json        the prayer library
    data/vocabulary.json     glossary: dictionary form, grammar, meaning, forms found in the texts
    data/phrases.json        responses and phrases for the cards
    data/notes.json          "About this prayer" notes, by prayer id, with links to their sources
    data/pronunciation.json  the rules shown on the Sounds page
    src/data.js              loads data/ and builds indexes, cards and quiz exchanges
    src/phonetics.js         respells any accented Latin word by rule
    src/speech.js            says words with the device's Italian voice, using italian() from phonetics.js
    src/srs.js, store.js     review schedule; progress saved in the browser
    src/reader.js            parallel verses and the word sheet
    src/views/               one file per page
    tools/                   importer, pinned sources, service worker and single-file builders

A verse is `{ "id", "kind": "text", "who": "P" | "R" | "A", "la", "en" }`: priest, response, all. Other kinds are
`rubric` and `proper`. Text in parentheses is shown as a rubric. A cross inside a word is written `bene✠díctam`.

## Add a prayer

Add an entry to `prayers` in `tools/import_texts.py` and run it, or edit `data/prayers.json` directly (the importer
overwrites that file, so keep to one way). Give each verse a new id. Then:

    npm test && node tools/build-sw.mjs

`build-sw.mjs` must run after every change, or installed copies will keep the old files.

## Add Propers

The Ordinary already marks where they go, with `{ "kind": "proper", "slot": "introit" | "collect" | "epistle" |
"gradual" | "gospel" | "offertory" | "secret" | "preface" | "communion" | "postcommunion" }`. The preface slot is filled
from `data/prefaces.json` and shows the pattern:

1. Create `data/<name>.json` as `{ "schema": 1, "slot": "collect", "items": [{ "id", "title", "en", "lines": [verses] }] }`.
2. Add the name to `FILES` and the slot to `db.slots` in `src/data.js`.

For whole Mass formularies, let one chosen day fill all the slots instead of a menu in each.

## Texts and their source

Latin and English come from the Divinum Officium project (https://github.com/DivinumOfficium/divinum-officium, MIT
licence, commit 16808d09). The files used are kept in `tools/source/`. `tools/import_texts.py` cuts them into verses and
never rewords them. Small corrections (missing accents, crosses, typing slips) are listed in `FIXES` there.

Taken from outside those files:
- The middle versicles of the Angelus, and the English for "Sequéntia sancti Evangélii secúndum N."
- Accents on the grace before meals, which the source prints without them.
- Some short English rubrics.

1962 points: Saint Joseph is named in the Canon, and the Confiteor before the people's Communion is described in a
rubric, not printed. Left out: the incensations and other texts of Solemn Mass, and the variants for Masses for the
Dead (noted in rubrics). The glossary was written for this app; check it against a dictionary such as Lewis & Short or
Stelten if you rely on it for study.

Fonts: Gentium Book Plus and Alegreya Sans, SIL Open Font License (see `fonts/`).
