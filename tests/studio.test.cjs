const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
test("Local studio assets", async (t) => {
  const app = require("../server.cjs");
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  t.after(() => app.close());
  const url = "http://127.0.0.1:" + app.address().port;
  const html = await (await fetch(url)).text();
  assert.match(html, /Vietsub Lyrics Studio/);
  assert.match(html, /id="importTranslation"/);
  assert.doesNotMatch(html, /id="translate"/);
  assert.equal((await fetch(url + "/api/translate", {method:"POST"})).status, 404);
  for (const p of [
    ...Array.from(html.matchAll(/<script src="(.*?)"/g), (m) => m[1]),
    "worker.js",
    "vendor/ort.js",
    "style.css",
    "vendor/PublicSans-Regular.ttf",
    "vendor/PublicSans-BoldItalic.ttf",
    "vendor/PublicSans-Bold.ttf",
    "vendor/PublicSans-Italic.ttf",
  ]) {
    const res = await fetch(url + "/" + p);
    assert.equal(res.status, 200, p);
    const body = await res.text();
    if (p.endsWith(".js")) new vm.Script(body);
  }
  assert.equal((await fetch(url + "/AGENTS.md")).status, 404);
});
test("Onset 1s gives 0.8s subtitle", () => {
  const source = fs.readFileSync("public/worker.js", "utf8");
  const z = Array.from({ length: 130 }, (_, i) => {
    const v = new Float32Array(32).fill(-12);
    v[i === 50 ? 5 : 0] = 8;
    return v;
  });
  const rows = vm.runInNewContext(
    source.slice(source.indexOf("function align(")) + "\nalign(z)",
    { z, data: [{ lines: ["E", "Ê", "え"] }] },
  );
  assert.equal(rows[0].s, 0.8);
});
const lyrics = {};
vm.runInNewContext(fs.readFileSync("public/lyrics.js", "utf8"), lyrics);
test("Minute and second fields preserve precise timing", () => {
  for (const [seconds, text] of [[0, "00:00"], [83.25, "01:23.250"], [6000, "100:00"], ["", ""]]) {
    assert.equal(lyrics.formatTime(seconds), text);
    assert.equal(lyrics.parseTime(text), seconds);
  }
  assert.equal(lyrics.parseTime("1:02,005"), 62.005);
  assert.equal(lyrics.parseTime("01:60"), null);
  assert.equal(lyrics.parseTime("72.5"), null);
});
test("Shared rows preserve language order and reject missing translations", () => {
  const rows = lyrics.mergeLyrics(["A\r\n\r\nB", "Một\n\nHai", "一\n\n二"]);
  assert.equal(rows.length, 2);
  assert.deepEqual([...rows[1].lines], ["B", "Hai", "二"]);
  assert.throws(() => lyrics.mergeLyrics(["A\nB", "Một"]));
  assert.throws(() => lyrics.mergeLyrics(["A\nB", "\nHai"]));
});
const studio = { ...lyrics };
vm.runInNewContext(fs.readFileSync("public/workflow.js", "utf8"), studio);
test("Original TXT takes priority over search, with optional translations", async () => {
  let calls = 0;
  const item = { title: "Test", artist: "", rows: [] };
  const original = new File(["First\nSecond"], "original.txt");
  const other = new File(["Một\nHai"], "vi.txt");
  await studio.prepareLyrics(item, [original, other], () => calls++);
  assert.equal(item.state, "lyrics");
  assert.deepEqual([...item.rows[1].lines], ["Second", "Hai"]);
  await studio.prepareLyrics(item, [new File([""], "empty.txt")], () => calls++);
  assert.equal(item.state, "failed");
  assert.equal(calls, 0);
  await studio.prepareLyrics(item, [original, undefined], () => calls++);
  assert.equal(item.rows[0].lines.length, 1);
});
test("Title-only lookup requires review, failed job can retry independently", async () => {
  const a = { title: " Test ", artist: "Artist", audio: new File(["x"], "test.mp4"), rows: [] };
  const b = { title: "", rows: [] };
  await studio.prepareLyrics(b, [], () => assert.fail());
  assert.equal(b.state, "waiting");
  await studio.prepareLyrics(a, [], async (...args) => {
    assert.deepEqual(args, ["Test", "Artist"]);
    assert.equal(a.state, "searching");
    return [];
  });
  assert.equal(a.state, "failed");
  await studio.prepareLyrics(a, [], async () => [{ text: "Example" }]);
  assert.equal(a.state, "lyrics");
  assert.equal(a.rows.length, 0);
  assert.equal(a.candidates[0].text, "Example");
  for (const state of ["draft", "translating", "aligned", "rendering", "complete"]) {
    studio.stage(a, state);
    assert.equal(a.state, state);
  }
  assert.equal(b.state, "waiting");
});
test("SRT preserves all languages, inferred ends and hour boundaries", () => {
  const rows = [{s: 59.9998, lines: ["A","B","C"]}, {s: 3600, lines: ["D"]}];
  assert.equal(studio.subtitleText(rows, i => i ? 3601.05 : 3600),
    "1\r\n00:01:00,000 --> 01:00:00,000\r\nA\r\nB\r\nC\r\n\r\n2\r\n01:00:00,000 --> 01:00:01,050\r\nD\r\n");
});
test("Translation contract passes instructions and checks line counts", async () => {
  const request = {original: ["A","B"], instructions: "test", source: "en", target: "vi"};
  await assert.rejects(studio.translateLines(null, request));
  await assert.rejects(studio.translateLines(async () => ["A"], request));
  await assert.rejects(studio.translateLines(async () => ["A\nB","C"], request));
  assert.deepEqual(await studio.translateLines(async input => {
    assert.equal(input.instructions, "test");
    return ["Một","Hai"];
  }, request), ["Một","Hai"]);
});
vm.runInNewContext(fs.readFileSync("public/translation.js", "utf8"), studio);
test("Translation preserves times and other languages, and exports edited preface", async () => {
  const rows = [{s:1.2, e:2, lines:["A", "old", "一"]}, {s:2,e:3,lines:["B"]}];
  const text = JSON.stringify({preface:"Tựa", lines:["Một","Hai"]});
  const result = await studio.translationResult(text, rows);
  assert.equal(result.rows[0].s,1.2);
  assert.deepEqual([...result.rows[0].lines],["A","Một","一"]);
  assert.equal(rows[0].lines[1],"old");
  assert.equal(studio.translationText("Tựa mới", result.rows), "Tựa mới\n\nMột\nHai\n");
  for (const invalid of ["{}", "bad", '{"preface":"Hi","lines":["A"]}', '{"lines":["A","B"]}'])
    await assert.rejects(studio.translationResult(invalid,rows));
});
