const $ = (id) => document.getElementById(id),
  a = $("a"),
  c = $("c"),
  ctx = c.getContext("2d"),
  msg = (t) => ($("msg").textContent = t);
let data = [],
  idx = 0,
  busy = false;
const fonts = Promise.all(
  ["400", "700", "italic", "italic 700"].map((s) => document.fonts.load(s + " 40px Public")),
);
function syncEdgeHex() {
  $("edgeHex").value = $("edge").value;
  $("edgeHex").removeAttribute("aria-invalid");
}
$("edge").oninput = syncEdgeHex;
$("edgeHex").oninput = () => {
  const hex = $("edgeHex").value.trim().replace(/^#/, "");
  const valid = /^[0-9a-f]{6}$/i.test(hex);
  $("edgeHex").setAttribute("aria-invalid", String(!valid));
  if (valid) $("edge").value = "#" + hex;
};
$("song").onchange = (e) => {
  const file = e.target.files[0];
  if (a.src) URL.revokeObjectURL(a.src);
  a.removeAttribute("src");
  a.load();
  if (!file) return;
  if (!file.type.startsWith("audio/") && !/\.(mp3|mp4|m4a|wav|ogg|flac)$/i.test(file.name)) {
    e.target.value = "";
    return msg("Chọn tệp âm thanh hoặc MP4.");
  }
  a.src = URL.createObjectURL(file);
};
function select(i, seek = false) {
  if (!data[i]) return;
  dirty = true;
  idx = i;
  document.querySelector(".on")?.classList.remove("on");
  let el = $("rows").children[i];
  el.className = "on";
  const viewport = $("rows").getBoundingClientRect();
  const box = el.getBoundingClientRect();
  if (box.top < viewport.top) $("rows").scrollTop += box.top - viewport.top;
  else if (box.bottom > viewport.bottom) $("rows").scrollTop += box.bottom - viewport.bottom;
  if (seek && data[i].s !== "" && a.duration) a.currentTime = +data[i].s;
}
function show(list, restoring = false) {
  if (!busy) {
    backup = null;
    $("undo").hidden = true;
  }
  data = list;
  idx = 0;
  $("rows").replaceChildren();
  $("count").textContent = list.length + " câu";
  list.forEach((r, i) => {
    let d = document.createElement("div"),
      b = document.createElement("button"),
      t = document.createElement("i"),
      l = document.createElement("i");
    if (r.warn || (r.e !== "" && r.e - r.s > 8.5)) b.style.color = "#ffd06a";
    b.textContent = i + 1;
    b.onclick = () => select(i, true);
    d.addEventListener("focusin", () => { if (idx !== i) select(i); });
    d.append(b, t, l);
    $("rows").append(d);
    for (const k of ["s", "e"]) {
      const f = document.createElement("input");
      f.value = formatTime(r[k]);
      f.placeholder = k === "s" ? "Từ" : "Đến";
      f.setAttribute("aria-label", f.placeholder + " · câu " + (i + 1));
      f.onchange = () => {
        const seconds = parseTime(f.value);
        if (seconds === null) {
          msg("Mốc không hợp lệ. Nhập phút:giây, ví dụ 01:23.250.");
        } else {
          if (k === "s") changeStart(i, seconds);
          else r.e = seconds;
          msg("Đã cập nhật mốc câu " + (i + 1));
        }
        f.value = formatTime(r[k]);
      };
      t.append(f);
    }
    r.lines.forEach((line, j) => {
      const f = document.createElement("input");
      f.value = line;
      f.title = "Tiếng " + (j + 1) + " · câu " + (i + 1);
      f.oninput = () => (r.lines[j] = f.value);
      l.append(f);
    });
  });
  select(0);
  msg("Đã nạp " + list.length + " câu.");
  persist();
  if (!restoring) document.dispatchEvent(new Event("rowsEdited"));
}
$("sample").onclick = () => {
  resetTranslation();
  const sample = [
  [
    "The last train crosses the river",
    "Chuyến tàu cuối băng qua sông"
  ],
  [
    "A blue light flickers on the bridge",
    "Ánh đèn xanh chập chờn trên cầu"
  ],
  [
    "You draw a map on the window",
    "Bạn vẽ bản đồ lên ô cửa kính"
  ],
  [
    "The rain erases every street",
    "Mưa xóa nhòa từng con phố"
  ],
  [
    "We miss our stop again",
    "Mình lại lỡ trạm rồi"
  ],
  [
    "I fold the ticket into a boat",
    "Tôi gấp tấm vé thành con thuyền"
  ],
  [
    "Morning finds us by the sea",
    "Sáng ra mình đã ở bên biển"
  ]
];
  show(sample.map((lines, i) => ({ lines, s: i * 4, e: i * 4 + 4 })));
};
const languages = $("languages");
function addLanguage() {
  const row = document.createElement("div");
  row.innerHTML = '<label><span></span><input type="file" accept=".txt"></label>';
  if (languages.children.length >= 2) {
    const remove = document.createElement("button");
    remove.textContent = "Bỏ";
    remove.onclick = () => {
      row.remove();
      numberLanguages();
    };
    row.append(remove);
  }
  languages.append(row);
  numberLanguages();
}
function numberLanguages() {
  languages.querySelectorAll("span").forEach((span, i) => {
    span.textContent = i ? "Tiếng " + (i + 1) + " (tùy chọn)" : "Lời gốc · TXT";
  });
}
addLanguage();
addLanguage();
$("add").onclick = addLanguage;
function insertRow(at) {
  if (busy) return;
  const count = data[0]?.lines.length ?? languages.children.length;
  const previous = data;
  const next = structuredClone(data);
  next.splice(at, 0, { s: "", e: "", lines: Array(count).fill("") });
  a.pause();
  show(next);
  backup = previous;
  $("undo").hidden = false;
  select(at);
  $("rows").children[at].querySelector("i:last-child input").focus();
  persist();
  msg("Đã thêm câu " + (at + 1) + ". Nhập lời và mốc giờ cho câu mới.");
}
$("insert").onclick = () => insertRow(Math.min(idx + 1, data.length));
$("append").onclick = () => insertRow(data.length);
function stamp() {
  if (!data[idx] || !a.duration || busy) return;
  let s = Math.max(0, a.currentTime - 0.2).toFixed(2);
  if (idx && data[idx - 1].s !== "" && +data[idx - 1].s >= +s)
    return msg("Mốc phải sau câu trước.");
  changeStart(idx, s);
  document.dispatchEvent(new Event("rowsEdited"));
  $("rows").children[idx].querySelector("input").value = formatTime(s);
  persist();
  msg("Đã đánh dấu câu " + (idx + 1) + " ở " + formatTime(s));
  if (idx + 1 < data.length) select(idx + 1);
  else idx = data.length;
}
$("stamp").onclick = stamp;
document.onkeydown = (e) => {
  if (!document.querySelector("main").inert && e.code === "KeyG" && !e.repeat && !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) stamp();
};
function end(i) {
  return data[i].e !== ""
    ? +data[i].e
    : data[i + 1]?.s != null && data[i + 1].s !== ""
      ? +data[i + 1].s
      : a.duration;
}
let replayStart = null;
$("replay").onclick = () => {
  if (!data.length) return msg("Thêm lời hoặc mở Bài mẫu để xem thử.");
  a.pause();
  if (!data[idx]) select(data.length - 1);
  replayStart = performance.now();
};
a.addEventListener("play", () => { replayStart = null; });
function textPosition(id, fallback) {
  const input = $(id);
  if (input.value === "") return fallback;
  return Math.max(0, Math.min(+input.max, input.valueAsNumber));
}
function draw(t, preview, elapsed = null) {
  ctx.fillStyle = $("bg").value;
  ctx.fillRect(0, 0, 1920, 1080);
  const still = preview && a.paused && data[idx] &&
    (!a.src || data[idx].s === "" || Math.abs(t - data[idx].s) < 0.001);
  const i = still || elapsed !== null ? idx :
    data.findIndex((r, j) => r.s !== "" && +r.s <= t && t < end(j));
  const r = data[i];
  if (!r) return;
  const effect = $("transition").value;
  const duration = elapsed !== null ? 1.4 : end(i) - r.s;
  const age = elapsed !== null ? elapsed : t - r.s;
  const animated = effect !== "none" && (elapsed !== null || !still);
  const enter = animated ? Math.min(1, age / Math.min(0.2, duration / 2)) : 1;
  const exit = animated ? Math.min(1, (duration - age) / Math.min(0.15, duration / 2)) : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(enter, exit));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const count = r.lines.length;
  const size = Math.min(80, Math.max(20, +$("size").value), 960 / (count * 1.35));
  const gap = Math.min(Math.max(63, size * 1.35), 960 / count);
  const bottom = Math.min(1020, 910 + gap);
  const center = bottom - (count - 1) * gap / 2;
  if (effect === "up") ctx.translate(0, 22 * (exit - enter));
  if (effect === "side") ctx.translate(54 * (enter - exit), 0);
  if (effect === "zoom") {
    const scale = 0.78 + 0.22 * Math.min(enter, exit);
    ctx.translate(960, center);
    ctx.scale(scale, scale);
    ctx.translate(-960, -center);
  }
  if (effect === "wipe") {
    ctx.beginPath();
    ctx.rect(0, 0, 1920 * enter, 1080);
    ctx.clip();
  }
  ctx.lineJoin = "round";
  ctx.strokeStyle = $("edge").value;
  const outline = Math.min(20, Math.max(0, +$("width").value));
  if (outline) ctx.lineWidth = outline * 2;
  r.lines.forEach((line, j) => {
    const group = j ? 2 : 1;
    const weight = $("bold" + group).checked ? "700" : "400";
    const style = $("italic" + group).checked ? "italic" : "normal";
    ctx.font = style + " " + weight + " " + size + "px " + $("family").value;
    ctx.fillStyle = $(j ? "vn" : "col").value;
    const moved = $("positionLine").valueAsNumber === j + 1;
    const defaultY = bottom - (count - 1 - j) * gap;
    const x = moved ? textPosition("positionX", 960) : 960;
    const y = moved ? textPosition("positionY", defaultY) : defaultY;
    if ($("outline").checked && outline) ctx.strokeText(line, x, y, 1780);
    ctx.fillText(line, x, y, 1780);
  });
  ctx.restore();
}
let lastTime = -1,
  dirty = true;
function loop() {
  if (replayStart !== null) {
    const elapsed = (performance.now() - replayStart) / 1000;
    if (busy || elapsed >= 1.4) {
      replayStart = null;
      dirty = true;
    } else draw(0, true, elapsed);
  }
  if (!busy && replayStart === null && (dirty || lastTime !== a.currentTime)) {
    draw(a.currentTime, true);
    lastTime = a.currentTime;
    dirty = false;
  }
  requestAnimationFrame(loop);
}
loop();
document.fonts.ready.then(() => (dirty = true));

function valid() {
  if (!data.length) {
    msg("Chưa có lời.");
    return false;
  }
  for (let [i, r] of data.entries())
    if (
      r.s === "" ||
      +r.s < 0 ||
      !(end(i) > +r.s) ||
      !isFinite(end(i)) ||
      (i && end(i - 1) > +r.s) ||
      r.lines.some(line => !line.trim())
    ) {
      select(i);
      msg(
        "Kiểm tra giờ và lời câu " +
          (i + 1) +
          ". Cần nhạc hoặc mốc kết thúc câu cuối.",
      );
      return false;
    }
  return true;
}
function save(name, blob) {
  let link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
async function renderVideo() {
  if (busy || !valid()) return;
  let dur = a.duration || end(data.length - 1);
  if (dur < end(data.length - 1) - 0.05)
    return msg("Nhạc ngắn hơn phụ đề. Kiểm tra mốc cuối.");
  if (!window.VideoEncoder)
    return msg("Hãy mở bằng Chrome có hỗ trợ WebCodecs.");
  busy = true;
  a.pause();
  document
    .querySelectorAll("input,button,select,textarea")
    .forEach((x) => (x.disabled = true));
  let enc;
  try {
    await fonts;
    let target = new Mp4Muxer.ArrayBufferTarget(),
      m = new Mp4Muxer.Muxer({
        target,
        video: { codec: "avc", width: 1920, height: 1080 },
        fastStart: "in-memory",
      }),
      err;
    enc = new VideoEncoder({
      output: (b, o) => m.addVideoChunk(b, o),
      error: (e) => (err = e),
    });
    enc.configure({
      codec: "avc1.420028",
      width: 1920,
      height: 1080,
      framerate: 30,
      bitrate: 4000000,
    });
    let previous;
    for (let n = 0; n < dur * 30; n++) {
      if (err) throw err;
      let t = n / 30,
        at = data.findIndex((r, j) => t >= +r.s && t < end(j));
      let key =
        at < 0 ? -1 : t - data[at].s < 0.21 || end(at) - t < 0.16 ? "anim" : at;
      if (n === 0 || key === "anim" || key !== previous) draw(t, false);
      previous = key;
      let f = new VideoFrame(c, {
        timestamp: Math.round((n * 1e6) / 30),
        duration: 33333,
      });
      enc.encode(f, { keyFrame: n % 120 === 0 });
      f.close();
      if (n % 30 === 0) {
        msg("Đang xuất " + Math.floor(n / dur / 0.3) + "%");
        await yieldUI();
      }
      while (enc.encodeQueueSize > 10 && !err)
        await Promise.race([
          new Promise((r) => (enc.ondequeue = r)),
          new Promise((r) => setTimeout(r, 100)),
        ]);
    }
    await enc.flush();
    m.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } catch (e) {
    msg("Lỗi xuất MP4. Thử lại bằng Chrome. " + e.message);
  } finally {
    if (enc && enc.state !== "closed") enc.close();
    busy = false;
    dirty = true;
    document
      .querySelectorAll("input,button,select,textarea")
      .forEach((x) => (x.disabled = false));
  }
};
