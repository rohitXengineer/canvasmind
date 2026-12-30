import { installed } from "./planner.mjs";
import { videoPath, byteRange } from "./video.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createFalClient } from "@fal-ai/client";
import { run } from "./agent.mjs";
const port = Number(process.env.PORT || 3000);
import { studio } from "./studio.mjs";

import { resultPath } from "./local.mjs";
const mode = process.argv[2] || "local";
if (mode === "fal" && !process.env.FAL_KEY) throw Error("Missing FAL_KEY");
const client =
  mode === "fal" ? createFalClient({ credentials: process.env.FAL_KEY }) : null;
const assets = {
  "/index.html": "text/html",

  "/app.js": "text/javascript",
  "/style.css": "text/css",
  "/scene.svg": "image/svg+xml",
};
let busy = false;
createServer(async (req, res) => {
  const route = req.url === "/" ? "/index.html" : req.url;
  const host = req.headers.host;
  if (!["localhost:" + port, "127.0.0.1:" + port].includes(host))
    return res.writeHead(403).end();
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' https: blob:; media-src 'self' https: blob:; connect-src 'self' https:; frame-ancestors 'none'; base-uri 'none'",
  );
  if (req.method === "GET" && Object.hasOwn(assets, route))
    return res
      .writeHead(200, { "Content-Type": assets[route] + "; charset=utf-8" })
      .end(await readFile("public" + route.slice(0)));
  if (route === "/example.png")
    return res
      .writeHead(200, { "Content-Type": "image/png" })
      .end(await readFile("example.png"));
  if (route === "/mode")
    return res.end(
      JSON.stringify({
        live: !!client,
        mode,
        chatReady: installed(),
        startVideo: process.env.START_VIDEO === "1",
      }),
    );
  if (mode === "local" && videoPath.test(route) && req.method === "GET") {
    const data = await readFile(route.slice(1)).catch(() => null);
    if (!data) return res.writeHead(404).end();
    const range = byteRange(req.headers.range, data.length);
    if (!range)
      return res
        .writeHead(416, { "Content-Range": "bytes */" + data.length })
        .end();
    const [start, end] = range;
    if (req.headers.range)
      res.setHeader(
        "Content-Range",
        "bytes " + start + "-" + end + "/" + data.length,
      );
    return res
      .writeHead(req.headers.range ? 206 : 200, {
        "Content-Type": "video/mp4",
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
      })
      .end(data.subarray(start, end + 1));
  }
  if (mode === "local" && resultPath.test(route)) {
    try {
      const png = await readFile(route.slice(1));
      return res.writeHead(200, { "Content-Type": "image/png" }).end(png);
    } catch {
      return res.writeHead(404).end();
    }
  }
  if (
    route != "/chat" ||
    req.method !== "POST" ||
    req.headers.origin !== "http://" + host ||
    req.headers["content-type"] !== "application/json"
  )
    return res.writeHead(403).end();
  const send = (o) => res.write(JSON.stringify(o) + "\n");
  res.setHeader("Content-Type", "application/x-ndjson");
  if (busy)
    return res.end(
      JSON.stringify({ error: "Another task is active. Try again shortly." }),
    );
  busy = true;
  try {
    let raw = "";
    for await (const c of req.setEncoding("utf8")) {
      raw += c;
      if (raw.length > 15000000) throw Error("size");
    }
    const b = JSON.parse(raw);
    if (!b.resume && !b.answer && (!b.text?.trim() || b.text.length > 4000))
      throw Error("prompt");
    if (mode === "local") {
      await studio(b, send);
    } else if (!client) {
      send({ phase: "Loading sample" });
      await new Promise((resolve) => setTimeout(resolve, 650));
      send({
        phase: "finished",
        text: "Sample artwork only. No prompt or attachment was processed by fal.",
        media: [{ type: "image", url: "/scene.svg" }],
      });
    } else {
      for await (const update of run(client, b)) send(update);
    }
  } catch (e) {
    if (mode === "local")
      return send({
        phase: "finished",
        error:
          "Local generation failed. Check Python setup, model download and terminal details.",
      });
    send({
      error:
        {
          401: "Check the server FAL_KEY.",
          402: "Check your fal credit balance.",
          429: "Rate limited. Wait before trying again.",
        }[e.status] ||
        "Could not finish. Check fal activity before retrying to avoid duplicate charges.",
    });
  } finally {
    busy = false;
    res.end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("http://127.0.0.1:" + port, client ? "LIVE • billable" : mode),
);
