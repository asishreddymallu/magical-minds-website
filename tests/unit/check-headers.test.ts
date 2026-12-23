import { execFile } from "node:child_process";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { headerTargetFrom, securityHeaders } from "../../src/lib/security/headers";

const SCRIPT = join(process.cwd(), "scripts", "check-headers.mjs");
const PRODUCTION = securityHeaders(headerTargetFrom({ NODE_ENV: "production" }));
const PREVIEW = securityHeaders(headerTargetFrom({ NODE_ENV: "production", VERCEL_ENV: "preview" }));
const HOME = '<html><head><script src="/_next/static/chunks/app.js" async=""></script></head></html>';

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

/** A site that sends `headers` on every path, with a home page that names one static script. */
function site(headers: readonly { key: string; value: string }[], extra: Record<string, string> = {}): Handler {
  return (request, response) => {
    for (const { key, value } of headers) response.setHeader(key, value);
    for (const [key, value] of Object.entries(extra)) response.setHeader(key, value);
    response.statusCode = request.url === "/no-such-page" ? 404 : 200;
    response.end(request.url === "/" ? HOME : "");
  };
}

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))));
});

async function serve(handler: Handler): Promise<string> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

interface Run {
  code: number;
  output: string;
}

/** Runs the script without blocking this process, which serves the site it reads. */
function check(args: string[], env: Record<string, string> = {}): Promise<Run> {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", SCRIPT, ...args],
      { env: { ...process.env, ...env } },
      (error, stdout, stderr) => {
        resolve({ code: error ? Number(error.code ?? 1) : 0, output: `${stdout}${stderr}` });
      },
    );
  });
}

describe("check-headers", () => {
  it("passes a site that sends every header, on every path it checks", async () => {
    const seen: string[] = [];
    const handler = site(PRODUCTION);
    const url = await serve((request, response) => {
      seen.push(request.url ?? "");
      handler(request, response);
    });

    const run = await check([url, "--target=production"]);

    expect(run.output).toContain("All 7 security headers as expected");
    expect(run.code).toBe(0);
    expect(seen).toEqual(
      expect.arrayContaining(["/", "/about", "/contact", "/no-such-page", "/robots.txt", "/sitemap.xml", "/_next/static/chunks/app.js"]),
    );
  });

  it("checks a preview against the preview policy by default", async () => {
    const url = await serve(site(PREVIEW));

    expect((await check([url])).code).toBe(0);
    expect((await check([url, "--target=production"])).code).toBe(1);
  });

  it("names the path and the header that is wrong", async () => {
    const url = await serve((request, response) => {
      const headers = request.url === "/robots.txt" ? PRODUCTION.filter(({ key }) => key !== "X-Frame-Options") : PRODUCTION;
      site(headers)(request, response);
    });

    const run = await check([url, "--target=production"]);

    expect(run.code).toBe(1);
    expect(run.output).toContain("✗ /robots.txt (200)");
    expect(run.output).toContain('X-Frame-Options: expected "DENY", got nothing');
    expect(run.output).toContain("✓ /about (200)");
  });

  it("fails a site that says it runs Next.js", async () => {
    const url = await serve(site(PRODUCTION, { "X-Powered-By": "Next.js" }));

    const run = await check([url, "--target=production"]);

    expect(run.code).toBe(1);
    expect(run.output).toContain('X-Powered-By should be absent, got "Next.js"');
  });

  it("says when Deployment Protection answers instead of the site, and sends the bypass secret when given", async () => {
    const url = await serve((request, response) => {
      if (request.headers["x-vercel-protection-bypass"] === "test-bypass") {
        site(PRODUCTION)(request, response);
        return;
      }
      response.statusCode = 401;
      response.end("Authentication Required");
    });

    const blocked = await check([url, "--target=production"]);
    expect(blocked.code).toBe(2);
    expect(blocked.output).toContain("Deployment Protection is on");

    const bypassed = await check([url, "--target=production"], { VERCEL_AUTOMATION_BYPASS_SECRET: "test-bypass" });
    expect(bypassed.code).toBe(0);
  });

  it("sends the bypass secret only over https or to localhost", async () => {
    const run = await check(["http://example.invalid", "--target=production"], { VERCEL_AUTOMATION_BYPASS_SECRET: "test-bypass" });

    expect(run.code).toBe(2);
    expect(run.output).toContain("Refusing to send VERCEL_AUTOMATION_BYPASS_SECRET");
    expect(run.output).not.toContain("test-bypass");
  });

  it("says where the home page redirects instead of checking a redirect", async () => {
    const url = await serve((request, response) => {
      for (const { key, value } of PRODUCTION) response.setHeader(key, value);
      response.statusCode = 308;
      response.setHeader("Location", "https://www.example.invalid/");
      response.end();
    });

    const run = await check([url, "--target=production"]);

    expect(run.code).toBe(2);
    expect(run.output).toContain("answered 308 (to https://www.example.invalid/)");
  });

  it("asks for a URL and a known target", async () => {
    expect((await check([])).code).toBe(2);
    const run = await check(["http://127.0.0.1:9", "--target=staging"]);
    expect(run.code).toBe(2);
    expect(run.output).toContain("--target must be preview or production");
  });
});
