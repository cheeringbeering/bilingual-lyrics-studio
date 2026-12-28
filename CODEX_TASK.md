# Codex task: Build a simpler batch-oriented Lyrics Studio workflow

## Goal

Extend the current Bilingual Lyrics Studio app with a simpler workflow where the main input is a song name, while preserving the existing manual and export features.

## Required priority rules

1. MP3/MP4 audio upload is the preferred audio source.
2. Original lyrics upload is the preferred lyrics source.
3. Search the internet for lyrics only when the user does not upload a lyrics file.
4. Do not implement vocal separation.
5. Do not implement automatic lyric identification from audio.
6. Do not search or download copyrighted audio. The app may search for metadata and openly licensed or user-provided lyrics sources.
7. Do not implement AI translation yet. Leave a clear translation step/provider interface to be configured later.
8. Support batch processing for multiple songs.

## Current app

Inspect the existing repository first, especially:

- `public/index.html`
- `public/editor.js`
- `public/sync.js`
- `public/worker.js`
- `server.cjs`
- `package.json`
- `tests/studio.test.cjs`

Reuse the existing UI, timing engine, SRT export, canvas preview, and MP4 export wherever possible.

## Desired workflow

The user enters a song title and optional artist name.

For each job, provide these inputs:

- Song title
- Artist name (optional)
- Audio file upload (preferred)
- Original lyrics file upload (preferred)
- Optional translation instructions later
- Output options

If a lyrics file is not uploaded:

- Search for the song and lyrics on permitted lyric sources.
- Show a candidate or result preview before the user uses it.
- Let the user choose or correct the result.
- Keep an error state when no suitable result is found.

Do not infer lyrics from the uploaded audio.

## Translation

Create an abstraction for AI translation, but do not choose or wire a provider unless the repository already contains one or the user provides provider details.

The interface should accept:

- Original lyrics
- A detailed style instruction string
- Source language
- Target language
- One output line per input line

The detailed translation prompt will be provided later. Do not invent permanent style rules.

## Batch processing

Add a batch view or queue where the user can add several jobs and process them.

Expected job states:

- Draft
- Waiting for files
- Searching lyrics
- Lyrics ready
- Translating
- Alignment ready
- Rendering
- Complete
- Failed

The app should support:

- Adding/removing jobs
- Viewing each job separately
- Retrying a failed job
- Removing completed jobs
- Downloading output per job
- Clearly showing progress and errors

Keep local-only behavior where possible. The existing app is browser-local and has no database. Avoid introducing unnecessary infrastructure unless needed.

## UI requirements

- Keep the existing visual direction and compact studio layout.
- Do not create a marketing page or oversized hero.
- Make the upload controls primary and easy to scan.
- Use clear labels and status text.
- Preserve existing manual timing controls and exports.
- Make it usable on desktop and mobile.
- Use existing browser dependencies where possible.

## Acceptance criteria

- A user can enter a song title and start with no uploaded lyrics.
- A user can upload a lyrics file and skip the search step.
- A user can upload an MP3/audio file; uploaded audio is used first.
- Search is used only for lyrics, never for uploading/downloading the song audio.
- No vocal separation or lyric auto-identification UI or behavior is added.
- Existing MP4/SRT export still works.
- Manual timing remains available after any automation step.
- Multiple jobs can be queued and tracked independently.
- Tests cover uploads, source priority, job states, and exported text.
- The implementation is documented briefly.

## Constraints

- First inspect the repo and explain a short implementation plan before editing.
- Use the smallest practical changes.
- Follow existing patterns and avoid adding a framework unless necessary.
- Do not use external copyrighted lyrics as default test fixtures.
- Ask for provider/API credentials only when implementing provider wiring that needs them.
- Before finishing, run `npm test` and any relevant build or browser check.
