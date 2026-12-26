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
let keyDraft = "studio-lyrics-3",
  songName = "",
  pending;
function persist() {
  dirty = true;
  if (!data.length) return;
  try {
    let d = {
      rows: data,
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
    $("draft").textContent = "Không lưu được trên Chrome. Hãy xuất SRT.";
  }
}
function recover() {
  let d = JSON.parse(localStorage.getItem(keyDraft));
  if (!d) return;
  songName = d.name;
  pending = d.time;
  ["size", "col", "vn"].forEach((k, i) => ($(k).value = d.settings[i]));
  $("bg").value = d.bg || "black";
  show(d.rows);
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
