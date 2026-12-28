function formatTime(seconds) {
  if (seconds === "") return "";
  const ms = Math.round(Number(seconds) * 1000);
  const minutes = String(Math.floor(ms / 60000)).padStart(2, "0");
  const secs = String(Math.floor(ms / 1000) % 60).padStart(2, "0");
  const fraction = ms % 1000 ? "." + String(ms % 1000).padStart(3, "0") : "";
  return minutes + ":" + secs + fraction;
}

function parseTime(value) {
  const text = value.trim().replace(",", ".");
  if (!text) return "";
  const match = /^(\d+):([0-5]?\d(?:\.\d{1,3})?)$/.exec(text);
  if (!match) return null;
  const ms = Number(match[1]) * 60000 + Math.round(Number(match[2]) * 1000);
  return Number.isSafeInteger(ms) ? ms / 1000 : null;
}

function mergeLyrics(texts) {
  const columns = texts.map(text => text.trimEnd().split(/\r\n?|\n/).map(line => line.trim()));
  if (columns.some(col => col.length !== columns[0].length))
    throw Error("Số dòng không khớp: " + columns.map(col => col.length).join(" / "));
  const rows = [];
  columns[0].forEach((_, i) => {
    const lines = columns.map(col => col[i]);
    if (lines.every(line => !line)) return;
    const missing = lines.indexOf("");
    if (missing >= 0) throw Error("Tiếng " + (missing + 1) + " thiếu lời ở dòng " + (i + 1));
    rows.push({ s: "", e: "", lines });
  });
  if (!rows.length) throw Error("Tệp lời trống.");
  return rows;
}
