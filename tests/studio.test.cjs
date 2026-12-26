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
  assert.match(html, /Bilingual Lyrics Studio/);
  for (const p of [
    ...Array.from(html.matchAll(/<script src="(.*?)"/g), (m) => m[1]),
    "worker.js",
    "vendor/ort.js",
    "style.css",
    "sample.srt",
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
    { z, data: [{ x: "E" }] },
  );
  assert.equal(rows[0].s, 0.8);
});
