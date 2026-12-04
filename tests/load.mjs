// Teste de carga sem dependencias.
// Uso:
//   node tests/load.mjs --url http://127.0.0.1:8788 --users 100 --duration 20 --ramp 5
//   node tests/load.mjs --url https://www.viziercontabilidade.com.br --users 50 --duration 30 --paths /,/pages/faq
import http from "node:http";
import https from "node:https";
import { performance } from "node:perf_hooks";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const base = new URL(getArg("url", "http://127.0.0.1:8788"));
const users = Number(getArg("users", "100"));
const duration = Number(getArg("duration", "20"));
const ramp = Number(getArg("ramp", "5"));
const paths = getArg("paths", "/,/pages/faq,/css/main.css,/js/main.js,/assets/images/logo-40.png").split(",");

if (!Number.isFinite(users) || users < 1) throw new Error("--users invalido");
if (!Number.isFinite(duration) || duration < 1) throw new Error("--duration invalido");

const lib = base.protocol === "https:" ? https : http;
const agent = new lib.Agent({ keepAlive: true, maxSockets: users, maxFreeSockets: users });
const latencies = [];
const errors = [];
const statuses = new Map();
let totalBytes = 0;
let sent = 0;
let stop = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const requestOnce = (path) => new Promise((resolve) => {
  const started = performance.now();
  const req = lib.request(
    {
      protocol: base.protocol,
      hostname: base.hostname,
      port: base.port || (base.protocol === "https:" ? 443 : 80),
      path,
      method: "GET",
      agent,
      headers: { "Accept-Encoding": "gzip", "User-Agent": "vizier-loadtest/1.0" }
    },
    (res) => {
      res.on("data", (chunk) => { totalBytes += chunk.length; });
      res.on("end", () => {
        latencies.push(performance.now() - started);
        statuses.set(res.statusCode, (statuses.get(res.statusCode) || 0) + 1);
        if (res.statusCode !== 200) errors.push(`HTTP ${res.statusCode} ${path}`);
        resolve();
      });
    }
  );
  req.setTimeout(15000, () => req.destroy(new Error("timeout")));
  req.on("error", (error) => {
    latencies.push(performance.now() - started);
    errors.push(`${error.message} ${path}`);
    resolve();
  });
  req.end();
});

const worker = async (id, until) => {
  let i = id;
  while (!stop && performance.now() < until) {
    await requestOnce(paths[i % paths.length]);
    i++;
    sent++;
  }
};

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];

const run = async () => {
  const started = performance.now();
  const endAt = started + duration * 1000;
  const workers = [];
  for (let i = 0; i < users; i++) {
    workers.push(worker(i, endAt));
    if (ramp > 0) await sleep((ramp * 1000) / users);
  }
  await Promise.all(workers);
  stop = true;
  agent.destroy();

  const elapsed = (performance.now() - started) / 1000;
  const sorted = [...latencies].sort((a, b) => a - b);
  const mean = sorted.reduce((sum, value) => sum + value, 0) / (sorted.length || 1);
  const summary = {
    url: base.origin,
    users,
    duration: Number(elapsed.toFixed(1)),
    requests: sorted.length,
    rps: Number((sorted.length / elapsed).toFixed(1)),
    errors: errors.length,
    errorRate: `${((errors.length / (sorted.length || 1)) * 100).toFixed(2)}%`,
    latencyMs: {
      mean: Number(mean.toFixed(1)),
      p50: Number(percentile(sorted, 50).toFixed(1)),
      p95: Number(percentile(sorted, 95).toFixed(1)),
      p99: Number(percentile(sorted, 99).toFixed(1)),
      max: Number((sorted[sorted.length - 1] || 0).toFixed(1))
    },
    bytes: totalBytes,
    statuses: Object.fromEntries([...statuses.entries()].sort((a, b) => a[0] - b[0]))
  };
  console.log(JSON.stringify(summary, null, 2));
  if (errors.length) {
    console.log("Amostra de erros:", [...new Set(errors)].slice(0, 10));
  }
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
