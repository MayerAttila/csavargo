import { randomUUID } from "node:crypto";
import { test, expect } from "./fixtures";

test("saved programs have private, persistent attachments", async ({ page, browser, baseURL }) => {
  const origin = baseURL!;
  const signUp = (request: typeof page.request) => request.post("/api/auth/sign-up/email", {
    headers: { origin },
    data: { name: "Tesztutazó", email: `${randomUUID()}@example.test`, password: randomUUID() },
  });
  expect((await signUp(page.request)).ok()).toBe(true);

  const date = "2026-12-02";
  const otherDate = "2026-12-03";
  const place = { id: "poi:teszt/1", label: "Tesztprogram", coordinates: [19.05, 47.49] };
  const destination = { ...place, id: "budapest", label: "Budapest" };
  const created = await page.request.post("/api/trips", {
    headers: { origin }, data: { id: randomUUID(), destination, start: date, end: otherDate },
  });
  expect(created.status()).toBe(201);
  const { slug, name, version, plan } = await created.json();
  const days = [{ date, stops: [place] }, { date: otherDate, stops: [place] }];
  const tripUrl = `/api/trips/${slug}`;
  const filesUrl = `${tripUrl}/attachments?${new URLSearchParams({ date, stopId: place.id })}`;
  const saved = await page.request.put(tripUrl, { headers: { origin }, data: { name, version, plan: { ...plan, days } } });
  expect(saved.ok()).toBe(true);

  await page.route("https://*.geoapify.com/**", (route) => route.abort());
  await page.goto(`/utazasok/${slug}`);
  const ticket = page.getByRole("button", { name: "Csatolmányok: Tesztprogram" });
  await expect(ticket).toHaveAttribute("title", "Csatolmányok");
  await ticket.click();
  const dialog = page.getByRole("dialog", { name: "Csatolmányok" });
  const content = Buffer.from("Ez egy szintetikus csatolmány a teszthez.");
  await dialog.getByLabel("Fájlok feltöltése").setInputFiles({ name: "Belépő.txt", mimeType: "text/plain", buffer: content });
  await expect(dialog.getByRole("link", { name: "Belépő.txt" })).toBeVisible();
  await dialog.getByRole("button", { name: "Bezárás" }).click();
  await expect(ticket).toHaveAttribute("title", "Van feltöltött fájl");
  await page.reload();
  await expect(ticket).toHaveAttribute("title", "Van feltöltött fájl");
  await ticket.click();
  const link = dialog.getByRole("link", { name: "Belépő.txt" });
  await expect(link).toBeVisible();
  const downloadUrl = (await link.getAttribute("href"))!;
  const response = await page.request.get(downloadUrl);
  expect(response.status()).toBe(200);
  expect(await response.body()).toEqual(content);
  expect(response.headers()["content-disposition"]).toContain("attachment;");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(await (await page.request.get(`${tripUrl}/attachments?${new URLSearchParams({ date: otherDate, stopId: place.id })}`)).json()).toEqual([]);
  expect((await page.request.post(filesUrl, { headers: { origin: "https://foreign.example" }, data: {
    id: randomUUID(), name: "Próba.txt", data: content.toString("base64"),
  } })).status()).toBe(403);

  const outsider = await browser.newContext({ baseURL });
  try {
    expect((await signUp(outsider.request)).ok()).toBe(true);
    expect((await outsider.request.get(filesUrl)).status()).toBe(404);
    expect((await outsider.request.get(downloadUrl)).status()).toBe(404);
  } finally {
    await outsider.close();
  }

  const remove = dialog.getByRole("button", { name: "Fájl törlése: Belépő.txt", exact: true });
  await remove.click();
  await expect(link).toBeVisible();
  await dialog.getByRole("button", { name: "Törlés megszakítása: Fájl törlése: Belépő.txt" }).click();
  await expect(remove).toBeFocused();
  await remove.click();
  await dialog.getByRole("button", { name: "Törlés megerősítése: Fájl törlése: Belépő.txt" }).click();
  await expect(link).toHaveCount(0);
  await dialog.getByRole("button", { name: "Bezárás" }).click();
  await expect(ticket).toHaveAttribute("title", "Csatolmányok");

  const uploaded = await page.request.post(filesUrl, { headers: { origin }, data: {
    id: randomUUID(), name: "Belépő.txt", data: content.toString("base64"),
  } });
  expect(uploaded.status()).toBe(201);
  const { id } = await uploaded.json();
  const updated = await page.request.put(tripUrl, { headers: { origin }, data: {
    name, version: version + 1, plan: { ...plan, days: [days[1]] },
  } });
  expect(updated.ok()).toBe(true);
  expect((await page.request.get(`${tripUrl}/attachments/${id}`)).status()).toBe(404);
});
