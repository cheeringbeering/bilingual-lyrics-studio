function yieldUI() {
  return new Promise((r) => {
    let ch = new MessageChannel();
    ch.port1.onmessage = () => {
      ch.port1.close();
      ch.port2.close();
      r();
    };
    ch.port2.postMessage(1);
  });
}
const songFields = ["title", "artist", "instructions", "target", "preface"];
const appearance = ["transition", "family", "bold1", "italic1", "bold2", "italic2", "outline", "edge", "width", "positionLine", "positionX", "positionY"];
function property(id) {
  return $(id).type === "checkbox" ? "checked" : "value";
}
let keyDraft = "studio-lyrics-3",
  songName = "",
  pending;
function persist() {
  dirty = true;
  try {
    if (!data.length) {
      return;
    }
    let d = {
      rows: data,
      song: Object.fromEntries(songFields.map(id => [id, $(id).value])),
      appearance: Object.fromEntries(appearance.map(id => [id, $(id)[property(id)]])),
      bg: $("bg").value,
      settings: ["size", "col", "vn"].map((k) => $(k).value),
      name: $("song").files[0]?.name || songName,
      time: a.currentTime,
      index: idx,
    };
    localStorage.setItem(keyDraft, JSON.stringify(d));
    $("draft").textContent =
      "Đã lưu lời và mốc giờ trên trình duyệt · " + d.name;
  } catch {
    $("draft").textContent = "Không lưu được trên Chrome. Hãy kiểm tra dung lượng lưu trữ.";
  }
}
function recover() {
  let d = JSON.parse(localStorage.getItem(keyDraft));
  if (!d) return;
  for (const id of songFields) if (d.song?.[id] != null) $(id).value = d.song[id];
  songName = d.name;
  pending = d.time;
  ["size", "col", "vn"].forEach((k, i) => ($(k).value = d.settings[i]));
  $("bg").value = d.bg || "black";
  for (const id of appearance) {
    if (d.appearance?.[id] != null) $(id)[property(id)] = d.appearance[id];
  }
  syncEdgeHex();
  show(d.rows.map(({ x, y, ...row }) => ({ ...row, lines: row.lines ?? [x, y] })));
  select(Math.min(d.index, data.length - 1));
  msg("Đã khôi phục. Chọn lại nhạc " + songName + " để tiếp tục.");
}
try {
  if (localStorage.getItem(keyDraft)) recover();
} catch {
  msg("Không đọc được bản nháp");
}
a.addEventListener("loadedmetadata", () => {
  if (pending && $("song").files[0]?.name === songName) a.currentTime = pending;
  pending = 0;
});
document.addEventListener("input", (e) => {
  if (e.target.type !== "file") persist();
});
document.addEventListener("change", (e) => {
  if (e.target.type !== "file") persist();
});
document.addEventListener("visibilitychange", () => {
  dirty = true;
  if (document.hidden) persist();
});
window.addEventListener("pagehide", persist);
window.addEventListener("beforeunload", (e) => {
  persist();
  if (busy) {
    e.preventDefault();
    e.returnValue = "";
  }
});
