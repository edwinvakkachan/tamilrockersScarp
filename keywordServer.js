import "dotenv/config";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createKeywordRule, deleteKeywordRule, ensureKeywordRulesTable, listKeywordRules, updateKeywordRule } from "./keywords/keywordStore.js";

const port = Number(process.env.KEYWORD_SERVER_PORT || 3001);
const adminToken = process.env.KEYWORD_ADMIN_TOKEN;
const pagePath = fileURLToPath(new URL("./keywords/admin.html", import.meta.url));

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  if (request.method === "GET" && url.pathname === "/") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(await readFile(pagePath));
    return;
  }

  if (!url.pathname.startsWith("/api/keywords")) {
    response.writeHead(404).end("Not found");
    return;
  }
  if (!adminToken || request.headers["x-admin-token"] !== adminToken) {
    response.writeHead(401, { "content-type": "application/json" }).end(JSON.stringify({ error: "Invalid or missing admin token" }));
    return;
  }

  try {
    if (request.method === "GET" && url.pathname === "/api/keywords") {
      return json(response, 200, await listKeywordRules());
    }
    if (request.method === "POST" && url.pathname === "/api/keywords") {
      return json(response, 201, await createKeywordRule(await readJson(request)));
    }
    const match = url.pathname.match(/^\/api\/keywords\/(\d+)$/);
    if (match && request.method === "PUT") {
      const rule = await updateKeywordRule(match[1], await readJson(request));
      return rule ? json(response, 200, rule) : json(response, 404, { error: "Rule not found" });
    }
    if (match && request.method === "DELETE") {
      const deleted = await deleteKeywordRule(match[1]);
      return deleted ? json(response, 200, { deleted: true }) : json(response, 404, { error: "Rule not found" });
    }
    return json(response, 404, { error: "Not found" });
  } catch (error) {
    const status = error.code === "23505"
      ? 409
      : /required|must be|invalid/i.test(error.message)
        ? 400
        : 500;
    console.error("Keyword manager request failed:", error);
    const message = status === 409
      ? "A rule with this keyword already exists."
      : status === 500
        ? "The keyword manager could not complete the database request. Check the keyword-manager server logs and database connection."
        : error.message;
    return json(response, status, { error: message });
  }
});

function json(response, status, value) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) body += chunk;
  if (body.length > 100_000) throw new Error("Request body is too large");
  return JSON.parse(body || "{}");
}

if (!adminToken) throw new Error("KEYWORD_ADMIN_TOKEN is required");
await ensureKeywordRulesTable();
server.listen(port, "0.0.0.0", () => console.log(`Keyword manager listening on port ${port}`));
