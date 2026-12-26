# Bilingual Lyrics Studio

Time English lyrics and Vietnamese translations together, then export a single overlay for CapCut. The editor keeps each pair on one timeline so a timing correction moves both lines.

![Vietnamese editor with bilingual preview, timing controls and seven example captions](docs/editor.png)

## Try it

Use a recent Chrome browser and Node.js 20 or newer. The app includes its browser dependencies.

```sh
git clone https://github.com/cheeringbeering/bilingual-lyrics-studio.git
cd bilingual-lyrics-studio
npm start
```

Open [the editor](http://127.0.0.1:5173), select **Bài mẫu**, then click a line number to preview the included original example. No audio is required for this preview.

## From two text files to a video

1. Select a recording and two UTF-8 text files with one matching pair per line. Click **Ghép hai TXT**. You can also import a bilingual SRT with two lines per cue.
2. Choose **AI · Tự căn lời** for a first pass, or press **G** at each vocal onset. Both methods place the caption 200 ms early so it fades in as the voice starts.
3. Review the yellow cues and adjust start and end times. Fast rap, repeated lines and backing vocals can confuse the English speech model. Yellow flags are heuristics and can miss errors.
4. Export **SRT** for editing or a silent **1080p MP4** at 30 fps for compositing. Place the video above the background in CapCut. Use Screen for white text on black or Multiply for black text on white.

## Implementation

- [Alignment worker](public/worker.js) uses ONNX Runtime Web to score English speech in chunks and dynamic programming to match the supplied text. The translation shares those timestamps.
- [Editor](public/editor.js) draws the preview and export on Canvas. WebCodecs encodes H.264 frames, and mp4-muxer packages them into MP4. Encoding depends on browser support.
- [Draft recovery](public/draft.js) stores a single draft in local storage. Export SRT before switching projects. Reselect audio after a reload.
- Run `npm test` to check static asset serving, JavaScript syntax and the 200 ms lead. These tests do not measure alignment accuracy.

## Privacy and credits

Audio and text are processed in the browser. The first AI run fetches about 106 MB from Hugging Face and jsDelivr. The browser can cache the model and intermediate results in IndexedDB. Clear site data to remove local drafts and caches.

Built with [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), [Wav2Vec2](https://huggingface.co/Xenova/wav2vec2-base-960h), [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) and [Public Sans](public/vendor/OFL.txt). See **Giấy phép** in the app for library notices.
