const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const port = Number(process.env.PORT || 3000);
const accessToken = process.env.TMDB_ACCESS_TOKEN;
const root = __dirname;

const mimeTypes = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8"
};

async function fetchTmdb(url) {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            return await fetch(url, {
                headers: {
                    Accept: "application/json",
                    Authorization: `Bearer ${accessToken}`
                }
            });
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError;
}

const server = http.createServer(async (request, response) => {
    const requestUrl = new URL(request.url, `http://${request.headers.host}`);

    if (requestUrl.pathname === "/api/search") {
        if (!accessToken) {
            response.writeHead(500, { "Content-Type": "application/json" });
            response.end(JSON.stringify({ error: "TMDB_ACCESS_TOKEN is not configured" }));
            return;
        }

        try {
            const query = requestUrl.searchParams.get("query")?.trim();
            if (!query) {
                response.writeHead(400, { "Content-Type": "application/json" });
                response.end(JSON.stringify({ status_message: "A movie title is required" }));
                return;
            }

            const tmdbResponse = await fetchTmdb(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(query)}`);
            response.writeHead(tmdbResponse.status, {
                "Content-Type": "application/json; charset=utf-8"
            });
            response.end(await tmdbResponse.text());
        } catch {
            response.writeHead(502, { "Content-Type": "application/json" });
            response.end(JSON.stringify({ error: "Unable to reach TMDB" }));
        }
        return;
    }

    if (requestUrl.pathname === "/api/trending") {
        if (!accessToken) {
            response.writeHead(500, { "Content-Type": "application/json" });
            response.end(JSON.stringify({ error: "TMDB_ACCESS_TOKEN is not configured" }));
            return;
        }

        const timeWindow = requestUrl.searchParams.get("time_window") || "day";
        if (!["day", "week"].includes(timeWindow)) {
            response.writeHead(400, { "Content-Type": "application/json" });
            response.end(JSON.stringify({ status_message: "time_window must be day or week" }));
            return;
        }

        try {
            const tmdbResponse = await fetchTmdb(`https://api.themoviedb.org/3/trending/all/${timeWindow}`);
            response.writeHead(tmdbResponse.status, {
                "Content-Type": "application/json; charset=utf-8"
            });
            response.end(await tmdbResponse.text());
        } catch {
            response.writeHead(502, { "Content-Type": "application/json" });
            response.end(JSON.stringify({ error: "Unable to reach TMDB" }));
        }
        return;
    }

    const requestedPath = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
    const filePath = path.resolve(root, `.${requestedPath}`);
    if (!filePath.startsWith(root + path.sep) || !fs.existsSync(filePath)) {
        response.writeHead(404);
        response.end("Not found");
        return;
    }

    response.writeHead(200, {
        "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream"
    });
    fs.createReadStream(filePath).pipe(response);
});

server.listen(port, () => {
    console.log(`Movie Finder running at http://localhost:${port}`);
});
