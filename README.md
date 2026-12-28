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
    audio/, data/audio.json  recordings, and the list of them (see Recordings)
    src/audio.js             plays the recordings and keeps the coming Masses on the device
    src/speech.js            Listen buttons: a recording if there is one, else the device's Italian voice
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


## Texts and their source

Latin and English come from the Divinum Officium project (https://github.com/DivinumOfficium/divinum-officium, MIT
licence, commit 16808d09). The files used are kept in `tools/source/`. `tools/import_texts.py` cuts them into verses and
never rewords them. Small corrections (missing accents, crosses, typing slips) are listed in `FIXES` there.

Taken from outside those files:
- The middle versicles of the Angelus, and the English for "Sequéntia sancti Evangélii secúndum N."
- Accents on the grace before meals, which the source prints without them.
- Typing slips in the Propers: cœtum, cœlo, Apostolórum, homínibus, vobis fácio, habéret, éxpedit, prophetíæ, redémit, mandúcat.
- Some short English rubrics.

1962 points: Saint Joseph is named in the Canon, and the Confiteor before the people's Communion is described in a
rubric, not printed. Left out: the incensations and other texts of Solemn Mass, and the variants for Masses for the
Dead (noted in rubrics). The glossary was written for this app; check it against a dictionary such as Lewis & Short or
Stelten if you rely on it for study.

Fonts: Gentium Book Plus and Alegreya Sans, SIL Open Font License (see `fonts/`).

## Recordings

`audio/` holds one mp3 per verse, made ahead of time with the Kokoro voice model (Apache 2.0), Italian voice `im_nicola`. The voice is given phonetic signs from `ipa()` in `src/phonetics.js`, not spelling, so it follows the Roman rules. The file name is a hash of those signs: change a word or a rule and the old file no longer matches. Single words use the device's Italian voice.

To add Masses (ids are in `data/propers.json`), with the model from https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models unpacked:

    node tools/audio/list.mjs todo core <mass id>... > todo.json
    python3 tools/audio/make.py <model folder> todo.json
    node tools/audio/list.mjs index && node tools/build-sw.mjs && npm test

Words printed without an accent take their stress from the same word elsewhere, or from `MORE` in `list.mjs`. If that stress is corrected, delete the old mp3 by hand, since its name does not change.

On the device, `src/audio.js` keeps the core and the next four Masses, and lets older ones go. It does this whenever the app is opened online.

## Sync between devices

`src/sync.js` shares progress between one learner's devices through Firebase, with plain HTTPS calls and no library. It is optional, and the app works offline without it. Each learner has one document, `learners/{uid}/data/progress`. `src/merge.js` merges three ways against the last copy both sides agreed on: a card takes its latest review, counts add up, and removals carry over. Settings stay on each device. Accounts are made in the Firebase console (Authentication, Users), not in the app. The web API key is not a secret; these Firestore rules protect the data:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /learners/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

## Cards the learner makes

`src/mycards.js` keeps them in the saved state under `mine`, so they are part of a backup and stay when progress is erased. "Make a card" (or tapping or highlighting words) opens the sheet in `src/reader.js`. A word in the glossary or a phrase already in the app uses the app's card; for anything else the learner gives the meaning. Their own cards join the quiz once `LEARNED` (remembered on two separate days, or once with "Easy").

## Propers of the Mass

- `data/propers.json` holds the Masses (`forms`) and their texts (`texts`). Each form lists its parts as `[slot, text key]`, so a text shared by several Masses is stored once.
- `data/calendar.json` maps each Sunday and major feast, 27 December 2026 to January 2037, to its Mass or Masses.
- `src/propers.js` chooses the Mass of the day; `src/views/propers.js` shows it; `src/views/mass.js` fits the Ordinary to it.
- Covered: Sundays, first-class days, and feasts that can replace a Sunday. Not covered: Good Friday, the Easter Vigil, the Chrism Mass, blessings and processions, ordinary weekdays, local calendars.
- To add a Mass, add its texts and a form, then its dates in the calendar, and run `npm test`.

The texts and calendar were generated with the scripts in `tools/propers/` from [Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (MIT), commit 16808d0, using its "Rubrics 1960" setting. The scripts expect that project's Mass pages, one per day, in an `out/` folder. The English of the readings and chants is the Douay-Rheims Bible, Challoner revision (Project Gutenberg no. 1581), stored in `tools/propers/douay_rheims.json` by text and row. A `note` on a row says where it was adapted to the Latin of the Mass, or translated for this app. Row breaks were matched by script and reviewed.

**English of the prayers:** Collects, Secrets, Postcommunions, most Prefaces and most sequences come from *The Roman Missal adapted to the use of the laity* (Burns & Oates; W. E. Blake reprint), read from the Internet Archive scans `romanmissaladapt00unknuoft`. The printing is undated but cites a decree of April 1919, so its exact year is not settled. Prayers that are not in it were translated for this app and carry a note. Still open: that date, and the source of the English in the Ordinary. Settle both before any paid release. The text files used are in `tools/propers/old_missal/`; do not rerun `emit.py`, which would bring back the earlier English.
