import { test as base, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const apiRequire = createRequire(resolve("csavargo-api/package.json"));
const { Client } = apiRequire("pg");

export const test = base.extend<{ isolatedAuthRates: void }>({
  isolatedAuthRates: [async ({}, use) => {
    const connectionString = process.env.AUTH_TEST_DATABASE_URL;
    if (!connectionString || !new URL(connectionString).pathname.endsWith("_test")) {
      throw new Error("Use a dedicated Playwright database ending in _test");
    }
    const client = new Client({ connectionString });
    await client.connect();
    try {
      // The browser suite runs with one worker against one dedicated database.
      await client.query('DELETE FROM "RateLimit"');
    } finally {
      await client.end();
    }
    await use();
  }, { auto: true }],
});
export { expect };
