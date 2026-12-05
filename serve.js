/* Servidor estático simples para testar a Forja de Heróis no navegador.
   Uso: node serve.js [porta]   (padrão 8280)
   Não é preciso para jogar: dá para abrir o index.html com dois cliques. */
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.argv[2]) || 8280;
const ROOT = __dirname;
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

http
  .createServer((req, res) => {
    let url;
    try { url = decodeURIComponent(req.url.split("?")[0]); } catch (e) { res.writeHead(400); res.end("url inválida"); return; }
    const file = path.join(ROOT, url === "/" ? "/index.html" : url);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      res.end("nope");
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end("não encontrado");
        return;
      }
      res.writeHead(200, {
        "Content-Type": TIPOS[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(data);
    });
  })
  .listen(PORT, () => console.log("Forja de Heróis em http://localhost:" + PORT));
