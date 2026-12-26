let job, abortJob, backup, cancelled;
$("undo").onclick = () => {
  if (backup) {
    show(backup);
    backup = null;
    $("undo").hidden = true;
  }
};
function changeStart(i, s) {
  let r = data[i],
    prev = data[i - 1],
    next = data[i + 1];
  if (prev && prev.e !== "" && (+prev.e === +r.s || +prev.e > +s) && s !== "") {
    prev.e = s;
    $("rows").children[i - 1].querySelectorAll("input")[1].value = s;
  }
  if (r.e !== "" && +r.e <= +s) {
    r.e = "";
    $("rows").children[i].querySelectorAll("input")[1].value = "";
  }
  r.s = s;
}
$("cancel").onclick = () => {
  cancelled = true;
  abortJob?.();
  msg("Đang dừng sau đoạn hiện tại…");
};
$("review").onclick = () => {
  if (busy) return;
  let i = data.findIndex((r, j) => r.warn && j > idx);
  if (i < 0) i = data.findIndex((r) => r.warn);
  if (i < 0) return msg("Không có câu được đánh dấu.");
  select(i, true);
  a.currentTime = Math.max(0, +data[i].s - 0.8);
  a.play().catch(() => {});
};

const bytes = (s) => {
  let b = atob(s),
    u = new Uint8Array(b.length);
  for (let k = 0; k < b.length; k++) u[k] = b.charCodeAt(k);
  return u;
};
$("auto").onclick = async () => {
  if (busy) return;
  let file = $("song").files[0];
  if (!file || !data.length) return msg("Chọn nhạc và ghép hai TXT trước.");
  if (
    data.some((r) => r.s !== "") &&
    !confirm("Căn lại toàn bộ mốc giờ hiện có?")
  )
    return;
  cancelled = false;
  a.pause();
  busy = true;
  document
    .querySelectorAll("input,button,select")
    .forEach((b) => (b.disabled = true));
  $("cancel").hidden = false;
  $("cancel").disabled = false;
  try {
    msg("Đang đọc nhạc và mở mô hình tiếng Anh trên máy…");
    let ac = new OfflineAudioContext(1, 16000, 16000),
      buf = await ac.decodeAudioData(await file.arrayBuffer());
    let x = buf.getChannelData(0).slice();
    if (buf.numberOfChannels > 1) {
      let y = buf.getChannelData(1);
      for (let j = 0; j < x.length; j++) x[j] = (x[j] + y[j]) / 2;
    }
    if (cancelled) throw Error();
    let result = await new Promise((resolve, reject) => {
      job = new Worker("worker.js");
      abortJob = () => reject(Error("Dừng"));
      job.onerror = (e) => reject(Error(e.message));
      job.onmessage = ({ data: d }) =>
        d.error
          ? reject(Error(d.error))
          : d.status
            ? msg(d.status)
            : resolve(d.result);
      let files = {};
      for (let key of ["net", "engine"]) {
        files[key + "Link"] = { href: $(key + "Link").href };
        files[key + "File"] = { files: [$(key + "File").files[0]] };
      }
      job.postMessage({ x, rows: data, files }, [x.buffer]);
    });
    backup = data;
    show(result);
    $("undo").hidden = false;
    msg(
      "Đã ước tính " +
        result.length +
        " câu · Nghe lại các số màu vàng trước khi xuất.",
    );
  } catch (e) {
    if (cancelled) return msg("Đã dừng. Giữ nguyên mốc cũ.");
    msg("Chưa căn được. Mở mục Tải thủ công và chọn hai tệp. " + e.message);
  } finally {
    job?.terminate();
    job = abortJob = null;
    busy = false;
    $("cancel").hidden = true;
    document
      .querySelectorAll("input,button,select")
      .forEach((b) => (b.disabled = false));
  }
};
