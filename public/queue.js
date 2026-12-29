const fields = [...songFields, "requestText", "responseText", "output", "alignJob", "bg",
  "size", "col", "vn", ...appearance];
const settings = () => Object.fromEntries(fields.map(id => [id, $(id)[property(id)]]));
const defaults = settings();
const jobs = [];
let active, running = false;
function makeJob() {
  const item = { ...defaults, title: "", artist: "", preface: "", instructions: "", target: "Tiếng Việt", rows: [], candidates: [],
    files: [], outputs: {}, state: "draft", note: "", index: 0 };
  jobs.push(item);
  return item;
}
function capture() {
  Object.assign(active, settings(), {
    rows: data, index: idx, audio: $("song").files[0], time: a.currentTime,
    files: Array.from(languages.querySelectorAll("input"), input => input.files[0]),
    translationNote: $("translationNote").textContent,
    undo: backup, choice: $("candidate").selectedIndex,
  });
}
function restoreFile(input, file) {
  const transfer = new DataTransfer();
  if (file) transfer.items.add(file);
  input.files = transfer.files;
}
function openJob(item) {
  if (item === active) return;
  capture();
  a.pause();
  replayStart = null;
  active = item;
  for (const id of fields) $(id)[property(id)] = item[id];
  syncEdgeHex();
  languages.replaceChildren();
  for (let i = 0; i < Math.max(2, item.files.length); i++) {
    addLanguage();
    restoreFile(languages.lastChild.querySelector("input"), item.files[i]);
  }
  songName = item.audio?.name || "";
  pending = item.time || 0;
  restoreFile($("song"), item.audio);
  $("song").onchange({ target: $("song") });
  show(item.rows, true);
  $("translationNote").textContent = item.translationNote || "";
  $("translationPreview").open = !!item.preface;
  previewTranslation();
  select(Math.min(item.index, data.length - 1));
  backup = item.undo;
  $("undo").hidden = !backup;
  $("live").textContent = "";
  if (!data.length) $("draft").textContent = "Chưa lưu";
  hintMode();
  displayChoices();
  listJobs();
}
function displayChoices() {
  $("choices").hidden = !active.candidates.length;
  $("candidate").replaceChildren();
  for (const result of active.candidates) $("candidate").add(new Option(result.title));
  if (!active.candidates.length) return;
  $("candidate").selectedIndex = Math.max(0, active.choice || 0);
  $("candidate").onchange();
}
$("candidate").onchange = () => {
  const candidate = active.candidates[$("candidate").selectedIndex];
  $("candidateText").value = candidate.text;
  $("source").href = candidate.url;
};
$("candidateText").oninput = () => {
  active.candidates[$("candidate").selectedIndex].text = $("candidateText").value;
};
function button(text, action) {
  const el = document.createElement("button");
  el.textContent = text;
  el.onclick = action;
  return el;
}
function download(item, ext) {
  save((item.title.trim() || "Lyrics").replace(/[\\/:*?"<>|]/g, "_") + "." + ext, item.outputs[ext]);
}
function listJobs() {
  if (!running) $("progress").textContent = jobs.filter(j => j.state === "complete").length +
    " / " + jobs.length + " hoàn tất · Hàng đợi và tệp xuất chỉ giữ trong tab này.";
  $("jobs").replaceChildren();
  for (const item of jobs) {
    const row = document.createElement("div");
    row.className = item === active ? "selected" : "";
    const name = item.title || "Bài " + (jobs.indexOf(item) + 1);
    const label = button(name + " · " + stages[item.state], () => openJob(item));
    label.title = item.note;
    row.append(label);
    if (item.state === "failed") row.append(button("Thử lại", () => run([item], item.retryMode)));
    for (const ext of Object.keys(item.outputs))
      row.append(button("Tải " + ext.toUpperCase(), () => download(item, ext)));
    row.append(button("Xóa", () => removeJobs([item])));
    $("jobs").append(row);
  }
  $("status").textContent = stages[active.state] + (active.note ? " · " + active.note : "");
}
function removeJobs(items) {
  if (!items.length) return;
  if (items.includes(active)) openJob(jobs.find(item => !items.includes(item)) || makeJob());
  for (const item of items) jobs.splice(jobs.indexOf(item), 1);
  listJobs();
}
$("newJob").onclick = () => { openJob(makeJob()); $("title").focus(); };
$("clearJobs").onclick = () => removeJobs(jobs.filter(item => item.state === "complete"));
function update(state, note) {
  stage(active, state, note);
  listJobs();
}
function changed(event) {
  if (running || busy || event.target.id === "candidateText" || event.target.id === "candidate") return;
  const target = event.target;
  if (target.closest("#translation")) return;
  if (languages.contains(target)) {
    active.reload = true;
    if (languages.querySelector("input").files.length) active.candidates = [];
  }
  if (["title", "artist"].includes(target.id)) active.candidates = [];
  if (!active.candidates.length) $("choices").hidden = true;
  active.title = $("title").value;
  active.outputs = {};
  update(editorStage());
}
function editorStage() {
  if (!data.length || active.reload) return "draft";
  return data.every((r, i) => r.s !== "" && end(i) > +r.s && (!i || end(i - 1) <= +r.s))
    ? "aligned" : "lyrics";
}
document.addEventListener("input", changed);
document.addEventListener("change", event => {
  if ($("rows").contains(event.target)) changed(event);
});
document.addEventListener("rowsEdited", () => {
  if (running || !active) return;
  if (data === active.previousPreface?.rows) {
    $("preface").value = active.previousPreface.text;
    active.contextUrl = active.previousPreface.url;
    active.previousPreface = null;
    persist();
  }
  previewTranslation();
  active.outputs = {};
  active.candidates = [];
  displayChoices();
  update(editorStage());
});

languages.addEventListener("click", event => {
  if (event.target.tagName === "BUTTON") {
    active.reload = true;
    active.outputs = {};
    update("draft");
  }
});
function lock(value) {
  running = value;
  for (const el of document.querySelectorAll("header,main,#queue")) el.inert = value;
}
async function processJob(mode) {
  capture();
  const item = active;
  item.retryMode = mode;
  if (mode === "accept") {
    item.outputs = {};
    if (item.files[0]) throw Error("Đã có tệp lời gốc. Bấm Ghép lời.");
    if (!$("candidateText").value.trim()) throw Error("Lời trống.");
    const approvedRows = await readLyrics(item.files.slice(1), $("candidateText").value);
    resetTranslation();
    show(approvedRows);
    item.candidates = [];
    item.reload = false;
    displayChoices();
    update("lyrics");
    return;
  }
  if (mode === "pair" || item.reload || !data.length) {
    if (mode === "pair" && !item.files[0]) throw Error("Chọn TXT lời gốc trước.");
    if (!item.files[0] && item.candidates.length)
      return update("lyrics", "Kiểm tra và chọn lời trước khi dùng.");
    if (!item.files[0] && item.reload && data.length)
      throw Error("Chọn lại TXT lời gốc để ghép các tệp mới.");
    if (!item.files[0] && item.title) update("searching");
    await prepareLyrics(item, item.files, searchOpenLyrics);
    if (item.state === "failed" || item.state === "waiting") return;
    displayChoices();
    if (item.candidates.length) return;
    item.outputs = {};
    resetTranslation();
    show(item.rows);
    item.reload = false;
    if (mode === "pair") return;
  }
  if (["prompt", "import"].includes(mode)) return translateSong(mode);
  if (item.audio && !a.readyState) {
    await new Promise((resolve, reject) => {
      const finish = () => {
        clearTimeout(timer);
        a.removeEventListener("loadedmetadata", finish);
        a.removeEventListener("error", finish);
        if (Number.isFinite(a.duration)) resolve();
        else reject(Error("Không đọc được âm thanh. Chọn lại tệp."));
      };
      const timer = setTimeout(finish, 15000);
      a.addEventListener("loadedmetadata", finish);
      a.addEventListener("error", finish);
      if (a.error) finish();
    });
  }
  if (mode === "batch" && item.alignJob && data.every(row => row.s === "")) {
    if (!item.audio) return update("waiting", "Chọn âm thanh để tự căn.");
    update("lyrics", "Đang căn giờ…");
    document.querySelector("main").inert = false;
    try {
      await $("auto").onclick();
    } finally {
      document.querySelector("main").inert = true;
    }
    if (!data.some(row => row.s !== "")) throw Error($("msg").textContent);
  }
  if (data.some(row => row.s === "")) {
    return update(item.audio ? "lyrics" : "waiting", "Nhập mốc giờ hoặc chọn nhạc để căn lời.");
  }
  if (!item.audio && data.at(-1).e === "")
    return update("waiting", "Chọn nhạc hoặc nhập mốc cuối.");
  if (!valid()) throw Error($("msg").textContent);
  update("aligned");
  const format = mode === "batch" ? item.output : mode;
  if (format !== "mp4") {
    item.outputs.srt = new Blob([subtitleText(data, end)], { type: "application/x-subrip;charset=utf-8" });
  }
  if (format !== "srt") {
    update("rendering");
    const blob = await renderVideo();
    if (!blob) throw Error($("msg").textContent);
    item.outputs.mp4 = blob;
  }
  update("complete");
  if (mode !== "batch") download(item, format);
}
async function run(items, mode = "batch") {
  if (busy || running) return;
  const original = active;
  lock(true);
  try {
    for (const [i, item] of items.entries()) {
      openJob(item);
      $("progress").textContent = "Đang xử lý " + (i + 1) + " / " + items.length;
      try {
        await processJob(mode);
      } catch (error) {
        if (["prompt", "import"].includes(mode))
          $("translationNote").textContent = error.message;
        update("failed", error.message);
      }
      capture();
      listJobs();
    }
  } finally {
    if (items.length > 1) openJob(original);
    lock(false);
    listJobs();
  }
}
$("runAll").onclick = () => run(jobs.filter(item => item.state !== "complete"));
$("runJob").onclick = () => run([active]);
$("pair").onclick = () => run([active], "pair");
$("accept").onclick = () => run([active], "accept");
$("render").onclick = () => run([active], "mp4");
$("sub").onclick = () => run([active], "srt");
active = makeJob();
capture();
update(editorStage());
