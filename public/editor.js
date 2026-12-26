const $ = (id) => document.getElementById(id),
  a = $("a"),
  c = $("c"),
  ctx = c.getContext("2d"),
  msg = (t) => ($("msg").textContent = t);
let data = [],
  idx = 0,
  busy = false;
const fonts = Promise.all(
  ["700", "italic"].map((s) => document.fonts.load(s + " 40px Public")),
);
$("song").onchange = (e) => {
  if (e.target.files[0]) a.src = URL.createObjectURL(e.target.files[0]);
};
function select(i, seek = false) {
  if (!data[i]) return;
  dirty = true;
  idx = i;
  document.querySelector(".on")?.classList.remove("on");
  let el = $("rows").children[i];
  el.className = "on";
  el.scrollIntoView({ block: "nearest" });
  if (seek && data[i].s !== "" && a.duration) a.currentTime = +data[i].s;
}
function show(list) {
  if (!busy) {
    backup = null;
    $("undo").hidden = true;
  }
  data = list;
  idx = 0;
  $("rows").replaceChildren();
  $("count").textContent = list.length + " cặp lời";
  list.forEach((r, i) => {
    let d = document.createElement("div"),
      b = document.createElement("button"),
      t = document.createElement("i"),
      l = document.createElement("i");
    if (r.warn || (r.e !== "" && r.e - r.s > 8.5)) b.style.color = "#ffd06a";
    b.textContent = i + 1;
    b.onclick = () => select(i, true);
    d.append(b, t, l);
    $("rows").append(d);
    for (let k of ["s", "e", "x", "y"]) {
      let f = document.createElement("input");
      f.value = r[k];
      f.oninput = () => {
        if (k !== "s") r[k] = f.value;
      };
      if (k === "s") f.onchange = () => changeStart(i, f.value);
      if (k === "s" || k === "e") {
        f.type = "number";
        f.step = ".01";
        f.placeholder = k === "s" ? "Từ" : "Đến";
        t.append(f);
      } else l.append(f);
    }
  });
  select(0);
  msg("Đã nạp " + list.length + " cặp lời.");
  persist();
}
function parse(s) {
  try {
    let clock = (v) =>
      v
        .replace(",", ".")
        .split(":")
        .reduce((u, w) => u * 60 + Number(w), 0);
    let list = s
      .trim()
      .replaceAll("\r", "")
      .split(/\n\s*\n/)
      .map((b) => {
        let [n, t, x, y, ...rest] = b.split("\n"),
          [s, e] = t.split(" --> ").map(clock);
        if (!x || !y || rest.length || !isFinite(s + e)) throw Error();
        return { s: +s.toFixed(3), e: +e.toFixed(3), x, y };
      });
    show(list);
  } catch {
    msg("Cần SRT có đúng hai dòng lời mỗi mốc.");
  }
}
$("sample").onclick = async () =>
  parse(await (await fetch("sample.srt")).text());
$("srt").onchange = async (e) => parse(await e.target.files[0].text());
$("pair").onclick = async () => {
  if (!$("en").files.length || !$("vi").files.length)
    return msg("Chọn đủ hai file TXT.");
  let [x, y] = await Promise.all(
    ["en", "vi"].map(async (id) =>
      (await $(id).files[0].text())
        .split(/\r?\n/)
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  );
  if (!x.length || x.length !== y.length)
    return msg("Kiểm tra số dòng gốc / dịch: " + x.length + " / " + y.length);
  show(x.map((v, i) => ({ s: "", e: "", x: v, y: y[i] })));
};
function stamp() {
  if (!data[idx] || !a.duration || busy) return;
  let s = Math.max(0, a.currentTime - 0.2).toFixed(2);
  if (idx && data[idx - 1].s !== "" && +data[idx - 1].s >= +s)
    return msg("Mốc phải sau câu trước.");
  changeStart(idx, s);
  $("rows").children[idx].querySelector("input").value = s;
  persist();
  msg("Đã đánh dấu câu " + (idx + 1) + " ở " + s + " s");
  if (idx + 1 < data.length) select(idx + 1);
  else idx = data.length;
}
$("stamp").onclick = stamp;
document.onkeydown = (e) => {
  if (e.code === "KeyG" && !e.repeat && e.target.tagName !== "INPUT") stamp();
};
function end(i) {
  return data[i].e !== ""
    ? +data[i].e
    : data[i + 1]?.s
      ? +data[i + 1].s
      : a.duration;
}
function draw(t, preview) {
  ctx.fillStyle = $("bg").value;
  ctx.fillRect(0, 0, 1920, 1080);
  if (preview && !a.src && data[idx]?.s !== "" && data[idx]) t = +data[idx].s + 0.3;
  let i = data.findIndex((r, j) => r.s !== "" && +r.s <= t && t < end(j)),
    still = i < 0 && preview && a.paused && data[idx]?.s === "";
  if (still) i = idx;
  if (i < 0) return;
  let r = data[i],
    p = still ? 1 : Math.min(1, (t - r.s) / 0.2);
  ctx.save();
  ctx.globalAlpha = still ? 1 : Math.min(p, (end(i) - t) / 0.15);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let j of [0, 1]) {
    ctx.font =
      (j ? "italic " : "700 ") +
      Math.max(20, Math.min(80, +$("size").value)) +
      "px Public";
    ctx.fillStyle = $(j ? "vn" : "col").value;
    ctx.fillText(
      j ? r.y : r.x,
      960,
      910 + j * Math.max(63, +$("size").value * 1.35) + 14 * (1 - p),
      1780,
    );
  }
  ctx.restore();
}
let lastTime = -1,
  dirty = true;
function loop() {
  if (!busy && (dirty || lastTime !== a.currentTime)) {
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
      !r.x.trim() ||
      !r.y.trim()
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
$("sub").onclick = () => {
  if (!valid()) return;
  let time = (t) =>
    new Date(Math.round(t * 1000))
      .toISOString()
      .slice(11, 23)
      .replace(".", ",");
  save(
    "Song-ngu.srt",
    new Blob(
      [
        data
          .map((r, i) =>
            [i + 1, time(r.s) + " --> " + time(end(i)), r.x, r.y].join("\n"),
          )
          .join("\n\n"),
      ],
      { type: "text/plain" },
    ),
  );
};
$("render").onclick = async () => {
  if (busy || !valid()) return;
  let dur = a.duration || end(data.length - 1);
  if (dur < end(data.length - 1) - 0.05)
    return msg("Nhạc ngắn hơn phụ đề. Kiểm tra mốc cuối.");
  if (!window.VideoEncoder)
    return msg("Hãy mở bằng Chrome có hỗ trợ WebCodecs.");
  busy = true;
  a.pause();
  document
    .querySelectorAll("input,button,select")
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
    save("Lyrics.mp4", new Blob([target.buffer], { type: "video/mp4" }));
    msg("Đã xuất Lyrics.mp4");
  } catch (e) {
    msg("Lỗi xuất MP4. Thử Chrome hoặc xuất SRT. " + e.message);
  } finally {
    if (enc && enc.state !== "closed") enc.close();
    busy = false;
    document
      .querySelectorAll("input,button,select")
      .forEach((x) => (x.disabled = false));
  }
};
