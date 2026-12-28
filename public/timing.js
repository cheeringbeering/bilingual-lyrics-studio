let current = () =>
  data.findIndex(
    (r, j) => r.s !== "" && a.currentTime >= +r.s && a.currentTime < end(j),
  );
function reflect() {
  let n = current();
  $("live").textContent = n < 0 ? "Khoảng nghỉ" : "Đang hiện câu " + (n + 1);
}
a.addEventListener("timeupdate", reflect);
function fix(next) {
  if (busy || !a.duration) return msg("Chọn nhạc trước.");
  let i = current(),
    t = +a.currentTime.toFixed(3);
  if (next && i < 0) i = data.findLastIndex((r) => r.s !== "" && +r.s < t);
  if (i < 0 || (next && !data[i + 1]))
    return msg("Không có câu phù hợp tại vị trí này.");
  let at = next ? Math.max(0, Math.round((t - 0.2) * 1000) / 1000) : t;
  if (at <= +data[i].s || (next && at >= end(i + 1)))
    return msg("Hãy kiểm tra lại vị trí phát.");
  let old = structuredClone(data);
  if (!next || end(i) > at) data[i].e = at;
  if (next) data[i + 1].s = at;
  show(data);
  backup = old;
  $("undo").hidden = false;
  select(i + Number(next));
  reflect();
  msg(
    (next ? "Câu " + (i + 2) + " bắt đầu" : "Câu " + (i + 1) + " kết thúc") +
      " ở " +
      formatTime(at) +
      " · Có thể hoàn tác.",
  );
}
$("cut").onclick = () => fix(false);
$("next").onclick = () => fix(true);
