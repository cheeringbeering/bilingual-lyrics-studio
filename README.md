# Vietsub Lyrics Studio

Sync lyrics in multiple languages and export a silent MP4 overlay for CapCut. Each line shares its timing across all languages.

![Vietsub Lyrics Studio with English and Vietnamese lyrics, timing controls and seven example captions](docs/editor.png)

## Try it

Use a recent Chrome browser and Node.js 20 or newer. The app includes its browser dependencies.

```sh
git clone https://github.com/cheeringbeering/bilingual-lyrics-studio.git vietsub-lyrics-studio
cd vietsub-lyrics-studio
npm start
```

Open [the editor](http://127.0.0.1:5173), select **Bài mẫu**, then click a line number to preview the included original example. No audio is required for this preview.

## Batch workflow

1. Enter a title and optional artist. Prefer a local MP3, MP4 with audio or other browser-supported audio file and an original UTF-8 TXT. Additional language files are optional.
2. Select MP4, SRT or both. **+ Thêm bài** adds another job. **Chạy hàng đợi** processes unfinished jobs in order. **Xử lý bài này** processes just the selected job.
3. With no original TXT or existing lyrics, the app sends only the title and artist as search terms to English Wikisource. It checks public-domain tags, including validated pre-1900 collections with scanned pages, and previews verse for review. This limited catalog can miss songs. Correct the text and select **Dùng lời đã sửa**, or supply your own TXT and retry. No audio is searched, uploaded or identified.
4. Enable automatic timing for untimed English lyrics or edit the timeline manually. Run again when ready. Review failed jobs individually with **Thử lại**. Download files from each job before removing completed jobs or closing the tab. The queue, media and outputs are session-only. Only the latest editor draft survives reload.

## Translate lyrics and write a preface

Choose **Dịch sang** and open **Dịch thủ công qua ChatGPT**. Generate the request, copy it into a chat and paste the JSON response. The studio checks one translated line per original line and preserves other languages and timestamps. Edit the preface and translated lines before downloading both together as TXT. No API key is needed. Only the title and artist are used to look up context on English Wikipedia. The studio does not send lyrics or audio to a translation service.

## From lyrics to a video

1. Select an MP3 and one UTF-8 TXT file per language. Start with **Lời gốc** and optionally **Tiếng 2**, then use **+ Thêm ngôn ngữ** for more. Match lines across files, including blank lines. Click **Ghép lời**.
2. For English vocals with English in the first file, choose **AI · Tự căn lời**. For any language, press **G** at each vocal onset. Both methods place the caption 200 ms early.
3. Check yellow cues and edit times in minutes and seconds, such as `01:23` or `01:23.250`. Leave the end blank to use the next start or the end of the track.
4. Export a silent **1080p MP4** at 30 fps for compositing. Place the video above the background in CapCut. Use Screen for white text on black or Multiply for black text on white.

## Styling and editing

Choose a transition and click **Xem thử hiệu ứng** to replay it on the selected cue. Public Sans is bundled. Other fonts depend on the device. Bold and italic can be combined independently for the first language and the remaining languages. Enable **Viền chữ** to set a shared outline color and thickness.

Click a row and choose **Chèn sau câu đã chọn** to insert a cue, or **Thêm câu cuối** to append one. Each new cue has one field per language. Fill in the lyrics and timing before exporting. **Hoàn tác** reverses the last insertion.

## Implementation

- [Alignment worker](public/worker.js) uses ONNX Runtime Web to score English speech in chunks and dynamic programming to match the supplied text. All translations share those timestamps.
- [Editor](public/editor.js) draws the preview and export on Canvas. WebCodecs encodes H.264 frames, and mp4-muxer packages them into MP4. Encoding depends on browser support.
- [Draft recovery](public/draft.js) stores a single draft in local storage. Loading new lyrics replaces that draft. Reselect audio after a reload.
- Run `npm test` to check static asset serving, JavaScript syntax the 200 ms lead, upload priority, queue transitions, translation validation and subtitle formatting. These tests do not measure alignment accuracy.

## Privacy and credits

Audio processing, timing and rendering run in the browser. Search and context lookup use the services described above. The first AI run fetches about 106 MB from Hugging Face and jsDelivr. The browser can cache the model and intermediate results in IndexedDB. Clear site data to remove local drafts and caches.

Built with [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), [Wav2Vec2](https://huggingface.co/Xenova/wav2vec2-base-960h), [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) and [Public Sans](public/vendor/OFL.txt). See **Giấy phép** in the app for library notices.
