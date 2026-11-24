import { open, readFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const envFile = new URL("../csavargo-api/.env", import.meta.url);
const logFile = fileURLToPath(new URL("../csavargo-api/backend.log", import.meta.url));
const chunkSize = 64 * 1024;

async function backendIsRunning() {
  const settings = await readFile(envFile, "utf8").then(parseEnv).catch((error) => {
    if (error.code === "ENOENT") return {};
    throw error;
  });
  const port = Number(process.env.PORT ?? settings.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid Csavargo backend PORT");
  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1500) });
    if (!response.ok) {
      await response.body?.cancel();
      return false;
    }
    return (await response.json()).service === "csavargo-api";
  } catch {
    return false;
  }
}

async function followLog() {
  console.log(`Backend log: ${logFile}`);
  let offset = 0;
  let fileId;
  for (;;) {
    let file;
    try {
      file = await open(logFile, "r");
      const { size, ino, dev } = await file.stat();
      const identity = `${dev}:${ino}`;
      const reset = identity !== fileId || size < offset;
      const start = reset ? Math.max(0, size - chunkSize) : offset;
      if (size > start) {
        const buffer = Buffer.alloc(Math.min(size - start, chunkSize));
        const { bytesRead } = await file.read(buffer, 0, buffer.length, start);
        const data = buffer.subarray(0, bytesRead);
        if (reset) {
          const lines = data.toString("utf8").split("\n");
          if (start) lines.shift();
          process.stdout.write(lines.slice(-31).join("\n"));
        } else {
          process.stdout.write(data);
        }
        offset = start + bytesRead;
      } else {
        offset = start;
      }
      fileId = identity;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      fileId = undefined;
    } finally {
      await file?.close();
    }
    await setTimeout(500);
  }
}

if (process.argv.includes("--logs-only")) {
  await followLog();
} else if (await backendIsRunning()) {
  console.log("Csavargo API is already running. Following its output in this terminal.");
  await followLog();
} else {
  console.log("Starting the Csavargo API. Local services and migrations are prepared in this terminal.");
}
