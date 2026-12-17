import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { connectDB, disconnectDB } from "../../src/config/mongo.config.js";

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

const waitForPort = async (port, timeoutMs = 15000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const socket = net.connect(port, "127.0.0.1", () => {
          socket.end();
          resolve();
        });
        socket.on("error", reject);
      });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error(`Timed out waiting for MongoDB on port ${port}`);
};

const findLocalMongod = () => {
  const candidates = [
    process.env.MONGOD_PATH,
    "C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe",
    "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe",
    "C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
};

export const startTestDatabase = async () => {
  const externalUri = process.env.TEST_MONGO_URI;
  if (externalUri) {
    await connectDB(externalUri);
    return {
      uri: externalUri,
      stop: async () => {
        await disconnectDB();
      },
    };
  }

  const mongodBin = findLocalMongod();
  if (!mongodBin) {
    throw new Error(
      "Neither TEST_MONGO_URI is set nor local mongod.exe was found. Set TEST_MONGO_URI to run integration tests."
    );
  }

  const port = await getFreePort();
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), "url-shortener-test-db-"));
  const mongodProc = spawn(
    mongodBin,
    ["--dbpath", dbDir, "--port", String(port), "--bind_ip", "127.0.0.1"],
    { stdio: "ignore", windowsHide: true }
  );

  await waitForPort(port);
  const uri = `mongodb://127.0.0.1:${port}/url_shortener_test`;
  await connectDB(uri);

  return {
    uri,
    stop: async () => {
      await disconnectDB();
      if (!mongodProc.killed) {
        mongodProc.kill();
        await new Promise((resolve) => {
          mongodProc.once("exit", resolve);
          setTimeout(resolve, 3000);
        });
      }
      fs.rmSync(dbDir, { recursive: true, force: true });
    },
  };
};
