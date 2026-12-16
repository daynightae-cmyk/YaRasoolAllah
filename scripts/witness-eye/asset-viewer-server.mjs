/**
 * Tiny read-only static server for the Witness Eye GLB inspector.
 * Serves the viewer, three.js modules from node_modules, and the 54 GLBs
 * straight from K:/New folder (5) without copying or mutating the originals.
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, normalize, extname } from "node:path";

const PORT = Number(process.env.WITNESS_EYE_VIEWER_PORT || 3199);
const ROOT = process.cwd();
const GLB_DIR = process.env.WITNESS_EYE_GLB_DIR || "K:/New folder (5)";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    let filePath;
    if (url.pathname === "/" || url.pathname === "/viewer.html") {
      filePath = join(ROOT, "scripts/witness-eye/asset-viewer.html");
    } else if (url.pathname.startsWith("/three/")) {
      const rel = normalize(url.pathname.slice("/three/".length)).replace(/^(\.\.[/\\])+/, "");
      filePath = join(ROOT, "node_modules/three", rel);
    } else if (url.pathname.startsWith("/glb/")) {
      const name = decodeURIComponent(url.pathname.slice("/glb/".length));
      if (name.includes("/") || name.includes("\\") || name.includes("..")) {
        res.writeHead(400).end("bad name");
        return;
      }
      filePath = join(GLB_DIR, name);
    } else {
      res.writeHead(404).end("not found");
      return;
    }
    const info = await stat(filePath);
    const type = MIME[extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": info.size,
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    });
    const data = await readFile(filePath);
    res.end(data);
  } catch (error) {
    res.writeHead(404).end(String(error?.message ?? error));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[asset-viewer] http://127.0.0.1:${PORT}/`);
});
