const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const accessToken = process.env.TMDB_ACCESS_TOKEN;
if (!accessToken || accessToken.startsWith("replace-with-")) {
  console.error("Set TMDB_ACCESS_TOKEN in .env before starting the server.");
  process.exit(1);
}

const port = Number(process.env.PORT || 3000);
const host =
  process.env.HOST ||
  (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const allowedOrigin = process.env.ALLOWED_ORIGIN || "https://somyayq.github.io";
const serveStatic = process.env.SERVE_STATIC !== "false";
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}

const staticFiles = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/index.css", "index.css"],
  ["/api-config.js", "api-config.js"],
  ["/dist/main.js", "dist/main.js"],
  [
    "/node_modules/sakura-js/dist/sakura.js",
    "node_modules/sakura-js/dist/sakura.js",
  ],
  [
    "/node_modules/sakura-js/dist/sakura.css",
    "node_modules/sakura-js/dist/sakura.css",
  ],
]);

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
]);

const corsHeaders = (request) =>
  request.headers.origin === allowedOrigin
    ? {
        "Access-Control-Allow-Origin": allowedOrigin,
        Vary: "Origin",
      }
    : {};

const sendJson = (response, status, body, headers = {}) => {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  response.end(JSON.stringify(body));
};

const sendApiJson = (request, response, status, body) =>
  sendJson(response, status, body, corsHeaders(request));

const proxyTmdb = async (request, requestUrl, response) => {
  const apiPath = requestUrl.pathname.slice("/api/tmdb".length);
  const allowedPath =
    /^\/(?:trending\/all\/day|search\/movie|(?:movie|tv)\/[1-9]\d*(?:\/watch\/providers)?)$/;

  if (!allowedPath.test(apiPath)) {
    sendApiJson(request, response, 404, {
      status_message: "TMDB endpoint not found.",
    });
    return;
  }

  const targetUrl = new URL(`/3${apiPath}`, "https://api.themoviedb.org");
  if (apiPath === "/search/movie") {
    const queryEntries = Array.from(requestUrl.searchParams.entries());
    const query = requestUrl.searchParams.get("query")?.trim();
    if (
      queryEntries.length !== 1 ||
      queryEntries[0][0] !== "query" ||
      !query ||
      query.length > 100
    ) {
      sendApiJson(request, response, 400, {
        status_message: "A valid search query is required.",
      });
      return;
    }
    targetUrl.searchParams.set("query", query);
  } else if (requestUrl.search) {
    sendApiJson(request, response, 400, {
      status_message: "Unexpected query parameters.",
    });
    return;
  }

  try {
    const tmdbResponse = await fetch(targetUrl, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const body = await tmdbResponse.text();
    response.writeHead(tmdbResponse.status, {
      "Cache-Control": "no-store",
      "Content-Type":
        tmdbResponse.headers.get("content-type") ||
        "application/json; charset=utf-8",
      ...corsHeaders(request),
    });
    response.end(body);
  } catch (error) {
    console.error("TMDB proxy request failed:", error);
    sendApiJson(request, response, 502, {
      status_message: "TMDB is temporarily unavailable. Please try again.",
    });
  }
};

const server = http.createServer((request, response) => {
  let requestUrl;
  try {
    requestUrl = new URL(request.url || "/", "http://localhost");
  } catch {
    sendJson(response, 400, { status_message: "Invalid request URL." });
    return;
  }

  if (requestUrl.pathname === "/health") {
    response.writeHead(204, { "Cache-Control": "no-store" });
    response.end();
    return;
  }

  if (requestUrl.pathname.startsWith("/api/tmdb/")) {
    if (request.method === "OPTIONS") {
      if (request.headers.origin !== allowedOrigin) {
        sendApiJson(request, response, 403, {
          status_message: "Origin is not allowed.",
        });
        return;
      }
      response.writeHead(204, {
        ...corsHeaders(request),
        "Access-Control-Allow-Headers": "Accept",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      });
      response.end();
      return;
    }

    if (request.method !== "GET") {
      response.writeHead(405, { Allow: "GET, OPTIONS" });
      response.end();
      return;
    }

    void proxyTmdb(request, requestUrl, response);
    return;
  }

  if (request.method !== "GET") {
    response.writeHead(405, { Allow: "GET" });
    response.end();
    return;
  }

  const relativePath = serveStatic
    ? staticFiles.get(requestUrl.pathname)
    : undefined;
  if (!relativePath) {
    sendJson(response, 404, { status_message: "Resource not found." });
    return;
  }

  fs.readFile(path.join(__dirname, relativePath), (error, contents) => {
    if (error) {
      if (error.code === "ENOENT") {
        sendJson(response, 404, { status_message: "Resource not found." });
      } else {
        console.error("Static file read failed:", error);
        sendJson(response, 500, {
          status_message: "Could not read the requested file.",
        });
      }
      return;
    }

    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type":
        contentTypes.get(path.extname(relativePath)) ||
        "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(contents);
  });
});

server.listen(port, host, () => {
  console.log(`Movie Finder is running at http://localhost:${port}`);
});
