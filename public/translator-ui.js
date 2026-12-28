function previewTranslation() {
  $("translated").value = data.map(row => row.lines[1] || "").join("\n");
  $("reference").hidden = !active.contextUrl;
  if (active.contextUrl) $("reference").href = active.contextUrl;
}
function resetTranslation() {
  active.contextUrl = "";
  active.promptInput = null;
  for (const id of ["preface", "responseText", "requestText"]) $(id).value = "";
  $("translationNote").textContent = "";
  $("translationPreview").open = false;
  previewTranslation();
}
function translationInput() {
  return {
    title: $("title").value.trim(), artist: $("artist").value.trim(),
    instructions: $("instructions").value, target: $("target").value,
    original: data.map(r => r.lines[0].trim()),
  };
}
async function translateSong(mode) {
  const input = translationInput();
  const note = text => $("translationNote").textContent = text;
  if (input.original.some(line => !line)) throw Error("Hãy điền đủ các dòng lời gốc.");
  if (mode !== "prompt" && data.some(r => r.lines[1]?.trim()) &&
      !confirm("Thay lời Tiếng 2 và đề tựa hiện tại bằng bản dịch mới?"))
    return update(editorStage());
  update("translating");
  const text = $("responseText").value;
  let contextUrl = active.contextUrl;
  if (mode !== "import") {
    note("Đang tra bối cảnh…");
    const context = await lookupContext(input.title, input.artist);
    contextUrl = context?.url || "";
    const prompt = translationPrompt({...input, context});
    $("requestText").value = prompt;
    $("responseText").value = "";
    active.contextUrl = contextUrl;
    active.promptInput = JSON.stringify(input);
    previewTranslation();
    note("Chép yêu cầu vào ChatGPT, sau đó dán phản hồi JSON vào ô bên dưới.");
    return update(editorStage());
  } else if (active.promptInput && active.promptInput !== JSON.stringify(input)) {
    throw Error("Lời gốc hoặc tùy chọn đã đổi. Hãy tạo lại yêu cầu dịch.");
  }
  const result = await translationResult(text, data);
  const previous = data;
  const at = idx;
  active.outputs = {};
  active.previousPreface = {rows: previous, text: $("preface").value, url: active.contextUrl};
  active.contextUrl = contextUrl;
  $("preface").value = result.preface;
  show(result.rows);
  select(Math.min(at, data.length - 1));
  backup = previous;
  $("undo").hidden = false;
  $("translationPreview").open = true;
  $("responseText").value = "";
  previewTranslation();
  persist();
  note(input.target + " · " + data.length + " câu. " +
    (contextUrl ? "Đã kèm tư liệu trong yêu cầu dịch." : "Chưa xác minh được bối cảnh từ Wikipedia."));
  update(editorStage(), "Đã dịch và viết đề tựa.");
}
$("prompt").onclick = () => run([active], "prompt");
$("importTranslation").onclick = () => run([active], "import");
$("translationPreview").ontoggle = previewTranslation;
$("rows").addEventListener("input", previewTranslation);
$("downloadTranslation").onclick = () => {
  try {
    const text = translationText($("preface").value, data);
    const name = ($("title").value.trim() || "Lyrics").replace(/[\\/:*?"<>|]/g, "_");
    save(name + " - " + $("target").value + ".txt", new Blob([text], {type: "text/plain;charset=utf-8"}));
  } catch (error) {
    $("translationNote").textContent = error.message;
  }
};
previewTranslation();
