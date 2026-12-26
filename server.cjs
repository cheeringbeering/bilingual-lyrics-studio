const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const root = path.join(__dirname, "public");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript; charset=utf-8",
  ".ttf": "font/ttf",
  ".srt": "text/plain; charset=utf-8",
  ".txt": "text/plain",
};
const server = http.createServer((req, res) => {
  const name = req.url.split("?")[0];
  const file = path.resolve(root, "." + (name === "/" ? "/index.html" : name));
  const type = types[path.extname(file)];
  if (!file.startsWith(root + path.sep) || !type) {
    res.writeHead(404);
    return res.end();
  }
  fs.readFile(file, (e, b) => {
    if (e) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    res.end(b);
  });
});
if (require.main === module)
  server.listen(5173, "127.0.0.1", () =>
    console.log("Mở Chrome tại http://127.0.0.1:5173 · Ctrl+C để dừng"),
  );
module.exports = server;
