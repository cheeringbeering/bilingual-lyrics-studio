const stages = {
  draft: "Bản nháp", waiting: "Chờ tệp", searching: "Đang tìm lời",
  lyrics: "Đã có lời", translating: "Đang dịch", aligned: "Đã căn giờ",
  rendering: "Đang xuất", complete: "Hoàn tất", failed: "Thất bại",
};
function stage(item, state, note = "") {
  if (!Object.hasOwn(stages, state)) throw Error("Trạng thái không hợp lệ");
  item.state = state;
  item.note = note;
}
function subtitleText(rows, finish) {
  function clock(seconds) {
    const ms = Math.round(seconds * 1000);
    const two = n => String(Math.floor(n)).padStart(2, "0");
    return two(ms / 3600000) + ":" + two(ms / 60000 % 60) + ":" +
      two(ms / 1000 % 60) + "," + String(ms % 1000).padStart(3, "0");
  }
  return rows.map((row, i) =>
    [i + 1, clock(row.s) + " --> " + clock(finish(i)), ...row.lines].join("\r\n")
  ).join("\r\n\r\n") + "\r\n";
}
async function translateLines(provider, { original, instructions, source, target }) {
  if (!provider) throw Error("Chưa cấu hình dịch.");
  const result = await provider({ original: [...original], instructions, source, target });
  if (!Array.isArray(result) || result.length !== original.length ||
      result.some(line => typeof line !== "string" || !line.trim() || /[\r\n]/.test(line)))
    throw Error("Cần một dòng dịch cho mỗi dòng gốc.");
  return result;
}
async function readLyrics(files, original = "") {
  const texts = [];
  if (original) texts.push(original);
  for (const file of files.filter(Boolean)) {
    if (!/\.txt$/i.test(file.name)) throw Error("Chọn tệp lời TXT.");
    texts.push(await file.text());
  }
  return mergeLyrics(texts);
}
async function prepareLyrics(item, files, search) {
  try {
    if (files[0]) {
      item.rows = await readLyrics(files);
      item.candidates = [];
    } else if (!item.rows.length) {
      if (!item.title.trim()) return stage(item, "waiting", "Nhập tên bài hoặc chọn lời gốc.");
      stage(item, "searching");
      item.candidates = await search(item.title.trim(), item.artist.trim());
      if (!item.candidates.length) throw Error("Không tìm thấy lời phù hợp. Sửa tên hoặc tải TXT.");
      return stage(item, "lyrics", "Kiểm tra và chọn lời trước khi dùng.");
    }
    stage(item, "lyrics");
  } catch (error) {
    stage(item, "failed", error.message);
  }
}
async function searchOpenLyrics(title, artist) {
  const request = async params => {
    const query = new URLSearchParams({ origin: "*", format: "json", formatversion: 2, ...params });
    const response = await fetch("https://en.wikisource.org/w/api.php?" + query, {
      credentials: "omit", signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error("Wikisource HTTP " + response.status);
    const result = await response.json();
    if (result.error) throw Error(result.error.info);
    return result;
  };
  const result = await request({
    action: "query", generator: "search", gsrsearch: [title, artist].join(" ").trim(),
    gsrnamespace: 0, gsrlimit: 5, prop: "templates", tllimit: "max",
  });
  const pages = result.query?.pages || [];
  const parents = [...new Set(pages.filter(p => p.title.includes("/") &&
    p.templates?.some(t => t.title.startsWith("Page:"))).map(p => p.title.split("/")[0]))];
  const approved = new Set();
  if (parents.length) {
    const collections = await request({
      action: "query", titles: parents.join("|"), prop: "categories", cllimit: "max",
    });
    for (const book of collections.query?.pages || []) {
      const tags = book.categories?.map(c => c.title) || [];
      if (tags.some(t => /^Category:PD-(old|old-100|US|US-expired)$/i.test(t)) &&
          tags.some(t => /^Category:1[0-8]\d\d works$/.test(t)) &&
          tags.includes("Category:Validated texts")) approved.add(book.title);
    }
  }
  const candidates = [];
  for (const page of pages) {
    const direct = page.templates?.some(t => /^Template:PD-(old|old-100|US-expired)$/i.test(t.title));
    const collection = approved.has(page.title.split("/")[0]) && page.title.includes("/") &&
      page.templates?.some(t => t.title.startsWith("Page:"));
    if (!direct && !collection) continue;
    const { parse } = await request({ action: "parse", pageid: page.pageid, prop: "text" });
    // A template keeps remote markup inert. Only plain verse text leaves it.
    const template = document.createElement("template");
    template.innerHTML = parse.text;
    template.content.querySelectorAll("br").forEach(br => br.replaceWith("\n"));
    const verse = ".poem, .ppoem, .poem-verse";
    const text = Array.from(template.content.querySelectorAll(verse))
      .filter(el => !el.parentElement?.closest(verse))
      .map(el => el.textContent.trim()).join("\n").trim();
    if (text) candidates.push({ title: page.title, text, url: "https://en.wikisource.org/?curid=" + page.pageid });
  }
  return candidates;
}
