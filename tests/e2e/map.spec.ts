import { test, expect } from "./fixtures";
import { randomUUID } from "node:crypto";

test("V39/V40: selecting map places spends no search requests and a rate limit requires an explicit retry", async ({ page, baseURL }) => {
  await page.route("https://*.geoapify.com/**", (route) => route.abort());
  let suggestions = 0;
  await page.route("**/api/maps/suggest", async (route) => {
    suggestions++;
    if (suggestions === 1) {
      await route.fulfill({ status: 429, headers: { "retry-after": "2" }, json: { code: "MAP_PROVIDER_LIMIT" } });
    } else {
      await route.fulfill({ json: { suggestions: [] } });
    }
  });
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: { name: "Térkép teszt", email: `map-budget-${randomUUID()}@example.test`, password: randomUUID() },
  });
  expect(signup.status()).toBe(200);
  await page.goto("/terkep");
  const select = (name: string) => page.getByRole("button", { name: `Hely megnyitása: ${name}` }).click();
  await select("Országház");
  await select("Halászbástya");
  await select("Hősök tere");
  await select("Halászbástya");
  await select("Országház");
  expect(suggestions).toBe(0);

  await page.getByRole("button", { name: "Részletek betöltése" }).click();
  const retry = page.getByRole("button", { name: "Helyadatok újrapróbálása" });
  await expect(retry).toBeDisabled();
  await expect(page.getByRole("region", { name: "Országház adatai" })).toBeVisible();
  await expect(retry).toBeEnabled({ timeout: 5000 });
  expect(suggestions).toBe(1);
  await retry.click();
  await expect(retry).toBeHidden();
  expect(suggestions).toBe(2);
  await select("Halászbástya");
  await select("Országház");
  await expect(page.getByRole("button", { name: "Részletek betöltése" })).toBeHidden();
  expect(suggestions).toBe(2);
});

test("V19/V22: map worker renders and map container keeps its height on desktop and mobile", async ({ page, baseURL }) => {
  // Initialize the production MapLibre renderer against an offline style.
  await page.route("https://*.geoapify.com/**", (route) => route.abort());
  await page.route("https://maps.geoapify.com/v1/styles/**", (route) => route.fulfill({
    json: {
      version: 8,
      sources: {
        fixture: {
          type: "geojson",
          data: {
            type: "Feature",
            geometry: { type: "Point", coordinates: [19.04, 47.49] },
            properties: {},
          },
        },
      },
      layers: [{ id: "fixture", type: "circle", source: "fixture" }],
    },
  }));
  await page.goto("/terkep");
  await expect(page).toHaveURL(/\/belepes$/);
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: { name: "Térkép Elrendezés", email: `map-layout-${randomUUID()}@example.test`, password: randomUUID() },
  });
  expect(signup.ok()).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await Promise.all([
    page.waitForEvent("worker", (worker) => {
      const url = new URL(worker.url());
      return url.origin === new URL(baseURL!).origin && url.pathname.includes("/maplibre-gl-worker.");
    }),
    page.goto("/terkep"),
  ]);
  const region = page.getByRole("region", { name: "Interaktív térkép" });
  const host = region.locator(":scope > div").first();
  await expect(host).toHaveClass(/maplibregl-map/);
  await expect(region.getByRole("button", { name: "Hely kiválasztása: Országház" })).toBeVisible();
  await expect(host).toHaveCSS("position", "relative");
  const height = () => host.evaluate((element) => element.getBoundingClientRect().height);
  await expect.poll(height).toBeGreaterThan(300);
  await expect.poll(async () => Math.abs((await height()) - (await region.boundingBox())!.height)).toBeLessThan(3);
  await page.getByRole("complementary", { name: "Oldalsáv" }).hover();
  await expect.poll(height).toBeGreaterThan(300);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(height).toBeGreaterThan(300);
  await expect.poll(async () => Math.abs((await height()) - (await region.boundingBox())!.height)).toBeLessThan(3);
});
