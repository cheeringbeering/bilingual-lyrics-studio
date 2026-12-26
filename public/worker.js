importScripts("vendor/ort.js");

let model,
  cancelled = false,
  data,
  files;
const $ = (id) => files[id],
  msg = (status) => postMessage({ status });
let db = new Promise((resolve) => {
  let r = indexedDB.open("lyrics-worker-v1", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("assets");
  r.onerror = () => resolve(null);
  r.onsuccess = () => resolve(r.result);
}).catch(() => null);
async function dbop(key, v) {
  let d = await db;
  if (!d) return;
  return new Promise((resolve) => {
    let tx = d.transaction("assets", v ? "readwrite" : "readonly"),
      store = tx.objectStore("assets");
    let r = v ? store.put(v, key) : store.get(key);
    tx.oncomplete = () => resolve(r.result);
    tx.onabort = () => resolve();
  }).catch(() => null);
}
onmessage = async (e) => {
  try {
    files = e.data.files;
    data = e.data.rows;
    let z = await infer(e.data.x);
    msg("Đang ghép mốc giờ…");
    postMessage({ result: align(z) });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
async function infer(x) {
  if (!model) {
    ort.env.wasm.numThreads = 1;
    async function get(url, file) {
      if (file) return new Uint8Array(await file.arrayBuffer());
      const stored = await dbop(url);
      if (stored) return stored;
      const r = await fetch(url);
      if (!r.ok) throw Error("HTTP " + r.status);
      let v = new Uint8Array(await r.arrayBuffer());
      if (v.length > 10000000) await dbop(url, v);
      return v;
    }
    msg("Đang tải bộ chạy AI…");
    let engine = await get($("engineLink").href, $("engineFile").files[0]);
    msg("Đang tải mô hình tiếng Anh 95 MB…");
    let net = await get($("netLink").href, $("netFile").files[0]);
    msg("Đang khởi động AI…");
    ort.env.wasm.wasmPaths = {
      "ort-wasm-simd.wasm": URL.createObjectURL(
        new Blob([engine], { type: "application/wasm" }),
      ),
    };
    model = await ort.InferenceSession.create(net, {
      executionProviders: ["wasm"],
    });
  }
  let scores = [];
  let id = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", x.buffer)),
  ).join("-");
  let cache = await dbop("last");
  if (cache?.id !== id) cache = { id, parts: [] };

  for (let k = 0; k < x.length; k += 160000) {
    msg("Đang phân tích giọng hát · " + Math.floor((k / x.length) * 100) + "%");
    if (cancelled) throw Error("Đã dừng.");
    if (cache.parts[k / 160000]) {
      scores.push(...cache.parts[k / 160000]);
      continue;
    }
    let start = scores.length;
    let y = x.slice(k, k + 160320);
    if (y.length < 16000) {
      let z = new Float32Array(16000);
      z.set(y);
      y = z;
    }
    let avg = y.reduce((a, b) => a + b, 0) / y.length,
      sd = Math.sqrt(
        y.reduce((a, b) => a + (b - avg) ** 2, 0) / y.length + 1e-7,
      );
    for (let j = 0; j < y.length; j++) y[j] = (y[j] - avg) / sd;
    let r = await model.run({
      input_values: new ort.Tensor("float32", y, [1, y.length]),
    });
    let v = r[model.outputNames[0]].data;
    for (let j = 0; j < v.length && k + j * 10 + 400 <= x.length; j += 32)
      scores.push(v.slice(j, j + 32));
    cache.parts.push(scores.slice(start));
    await dbop("last", cache);
  }
  return scores;
}
function align(z) {
  let alphabet = "0123|ETAONIHSRDLUMWCFGYPBVK'XJQZ",
    lines = data.map((r) =>
      r.x
        .toUpperCase()
        .replaceAll("’", "'")
        .replace(/[^A-Z']+/g, " ")
        .trim()
        .replaceAll(" ", "|"),
    );
  if (lines.some((l) => !l)) throw Error("Mỗi câu cần có chữ tiếng Anh.");
  let ids = [...lines.join("|")].map((c) => alphabet.indexOf(c)),
    m = ids.length;
  if (m > z.length || m * z.length > 150000000)
    throw Error("Kiểm tra độ dài nhạc và lời hoặc chia nhỏ bài.");
  let gap = new Float32Array(m + 1),
    q = 0;
  for (let l of lines) {
    gap[q] = 1;
    if (q) gap[q - 1] = 1;
    q += l.length + 1;
  }
  let back = new Uint8Array(m * z.length),
    d = new Float32Array(m + 1).fill(-1e9);
  d[0] = 0;
  for (let h = 0; h < z.length; h++) {
    let v = z[h],
      max = Math.max(...v);
    let score = v.map((u, i) => Math.max(-3, Math.min(6, u - max + 3.5)));

    for (let j = Math.min(h, m - 1); j >= 0; j--) {
      let a = d[j] + score[ids[j]];
      if (j + 1 < m && !gap[j + 1]) d[j + 1] -= 0.055;
      if (a > d[j + 1]) {
        d[j + 1] = a;
        back[h * m + j] = 1;
      }
    }
  }
  let frames = [],
    k = m;
  for (let h = z.length - 1; h >= 0 && k; h--)
    if (back[h * m + k - 1]) frames[--k] = h;
  let p = 0,
    last = -1;
  return lines.map((l, i) => {
    let f = frames.slice(p, p + l.length),
      good = f.filter(
        (h, j) => Math.max(...z[h]) - z[h][ids[p + j]] < 2,
      ).length;
    let split = f.findIndex((h, j) => j > 0 && h - f[j - 1] > 90);
    let s = Math.max(last + 1, 0, 2 * f[0] - 20);
    last = s;
    p += l.length + 1;
    let e = Math.min(
      frames[p] === undefined ? z.length * 2 : 2 * frames[p] - 20,
      (split > 0 ? f[split - 1] : f.at(-1)) * 2 + 100,
    );
    let warn =
      good / l.length < 0.45 ||
      (l.includes("|") && l.length > 25 && e - s < 160) ||
      e - s < 80 ||
      e - s > 850 ||
      f.some((h, j) => j && h - f[j - 1] > 85);
    return { ...data[i], s: s / 100, e: e > s ? e / 100 : "", warn };
  });
}
