import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { readMail } from "./mailpit";

test("V36/V37: owners can manage companions in the trip dialog and invited companions can view the itinerary", async ({ page, browser, baseURL, request }) => {
  const friendContext = await browser.newContext({ baseURL });
  const outsiderContext = await browser.newContext({ baseURL });
  const friend = await friendContext.newPage();
  const outsider = await outsiderContext.newPage();
  const headers = { origin: baseURL! };
  const ownerEmail = `owner-${randomUUID()}@example.test`;
  const friendEmail = `friend-${randomUUID()}@example.test`;
  const accounts = [
    { tab: page, email: ownerEmail, name: "Anna" },
    { tab: friend, email: friendEmail, name: "Nóra" },
    { tab: outsider, email: `outsider-${randomUUID()}@example.test`, name: "Máté" },
  ];
  const cover = { imageUrl: `${baseURL}/images/csavargo-logo.png`, sourceUrl: "https://commons.wikimedia.org/wiki/Test",
    author: "Tesztfotós", license: "CC BY 4.0", licenseUrl: null };
  try {
    for (const { tab, email, name } of accounts) {
      expect((await tab.request.post("/api/auth/sign-up/email", { headers, data: { email, name, password: randomUUID() } })).ok()).toBe(true);
    }
    const date = "2026-11-18";
    const destination = { id: "pecs", label: "Pécs", coordinates: [18.23, 46.07] };
    const created = await page.request.post("/api/trips", { headers,
      data: { id: randomUUID(), name: "Pécsi hétvége", destination, start: date, end: date } });
    expect(created.status()).toBe(201);
    const trip = await created.json();
    const tripPath = `/api/trips/${trip.slug}`;
    const invitePath = `${tripPath}/invitations`;
    const stop = { id: "museum", label: "Csontváry Múzeum", coordinates: [18.23, 46.08] };
    expect((await page.request.put(tripPath, { headers, data: {
      name: trip.name, version: trip.version, plan: { ...trip.plan, arrival: { mode: "plane", time: "24:00" } },
    } })).status()).toBe(400);
    expect((await page.request.put(tripPath, { headers, data: {
      name: trip.name, version: trip.version, plan: {
        ...trip.plan, arrival: { mode: "plane", time: "17:00" }, departure: { mode: "train", time: "20:30" },
        lodging: { id: "hotel", label: "Pécsi Hotel", coordinates: [18.24, 46.07], checkInTime: "15:00", checkOutTime: "10:00" },
        days: [{ date, stops: [stop] }],
      },
    } })).ok()).toBe(true);

    expect((await page.request.post("/api/companions", { headers, data: { email: friendEmail } })).status()).toBe(204);
    const companion = (await (await friend.request.get("/api/companions")).json()).incoming[0];
    const data = { companionId: companion.id };
    expect((await page.request.post(invitePath, { headers, data })).status()).toBe(403);
    expect((await friend.request.post(`/api/companions/${companion.id}/accept`, { headers })).status()).toBe(204);
    expect((await outsider.request.get(invitePath)).status()).toBe(404);

    await page.route("https://*.mapbox.com/**", (route) => route.abort());
    await friend.route("https://*.mapbox.com/**", (route) => route.abort());
    await page.route("**/api/trips/*/cover", (route) => route.fulfill({ json: { cover } }));
    await friend.route("**/api/trip-invitations/*/cover", (route) => route.fulfill({ json: { cover } }));
    await page.goto(`/utazasok/${trip.slug}`);
    await page.getByRole("link", { name: "Útitárs meghívása" }).click();
    await expect(page.getByRole("heading", { name: "Útitárs meghívása" })).toBeVisible();
    await expect(page.getByRole("link", { name: cover.author })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("heading", { name: "Meghívás küldése" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/utazasok");
    const manage = page.getByRole("button", { name: /Útitársak kezelése – Pécsi hétvége/ });
    const dialog = page.getByRole("dialog", { name: "Útitársak kezelése" });
    await expect.poll(() => manage.evaluate((badge) => {
      const tripCard = badge.closest("article");
      const heading = tripCard?.querySelector("h2")?.getBoundingClientRect();
      const date = tripCard?.querySelector("time")?.closest("p")?.getBoundingClientRect();
      const badgeBounds = badge.getBoundingClientRect();
      return Boolean(heading && date && date.right <= badgeBounds.left &&
        Math.abs((badgeBounds.top + badgeBounds.bottom) / 2 - (heading.top + date.bottom) / 2) < 1);
    })).toBe(true);
    await manage.click();
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/utazasok$/);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(manage).toBeFocused();
    await manage.click();
    await dialog.getByRole("combobox", { name: "Útitárs", exact: true }).selectOption({ label: "Nóra" });
    await dialog.getByRole("button", { name: "Meghívás küldése" }).click();
    await expect(dialog.getByRole("region", { name: "Elküldött meghívások" })).toContainText("Válaszra vár");
    const companionField = dialog.getByRole("combobox", { name: "Útitárs", exact: true });
    await expect(companionField).toBeDisabled();
    await expect(companionField).toHaveText("Nincs meghívható útitárs");
    await expect(page).toHaveURL(/\/utazasok$/);
    await dialog.getByRole("button", { name: "Bezárás" }).click();
    await expect(dialog).toBeHidden();
    const mail = await readMail(request, friendEmail, "Meghívást kaptál egy utazásra");
    const emailLink = `${baseURL}/belepes?folytatas=utazasok`;
    expect(mail.Text).toContain(trip.name);
    expect(mail.Text).toContain(emailLink);
    expect((await page.request.post(invitePath, { headers, data })).status()).toBe(204);

    const pending = await (await friend.request.get("/api/trip-invitations")).json();
    expect(pending).toHaveLength(1);
    expect(pending[0]).not.toHaveProperty("plan");
    const id = pending[0].id;
    const inboxPath = `/api/trip-invitations/${id}`;
    expect((await friend.request.get(inboxPath)).status()).toBe(404);
    expect((await friend.request.get(`${inboxPath}/cover`)).status()).toBe(404);
    expect((await (await page.request.get("/api/trips")).json())[0]).toMatchObject({ companionCount: 0 });
    expect((await outsider.request.post(`${inboxPath}/accept`, { headers })).status()).toBe(404);
    expect((await outsider.request.delete(inboxPath, { headers })).status()).toBe(404);
    expect((await page.request.post(`${inboxPath}/accept`, { headers })).status()).toBe(404);

    await friend.goto(emailLink);
    await expect(friend).toHaveURL(/\/utazasok$/);
    const inbox = friend.getByRole("region", { name: "Beérkezett utazási meghívások" });
    await inbox.getByRole("button", { name: "Elfogadás" }).click();
    const card = friend.getByRole("region", { name: "Velem megosztott utazások" });
    const companionBadge = card.getByTitle("1 útitárs", { exact: true });
    await expect(companionBadge).toBeVisible();
    await expect(companionBadge).toHaveText("1 útitárs");
    await expect(card.getByText("Szervező: Anna", { exact: true })).toBeVisible();
    await expect(card.getByRole("link", { name: /Utazás szerkesztése/ })).toHaveCount(0);
    await expect(card.getByRole("button", { name: /Útitársak kezelése/ })).toHaveCount(0);
    await expect(card).toContainText("1 program");
    await expect(card.getByRole("link", { name: cover.author })).toBeVisible();
    expect((await (await page.request.get("/api/trips")).json())[0]).toMatchObject({ companionCount: 1 });
    await card.getByRole("link", { name: "Megnyitás" }).click();
    await expect(friend.getByRole("heading", { name: "Pécsi hétvége" })).toBeVisible();
    await expect(friend.getByRole("region", { name: "A nap programja" })).toContainText(stop.label);
    await expect(friend.getByRole("region", { name: "Érkezés", exact: true })).toContainText("Repülő · 17:00");
    await expect(friend.getByRole("region", { name: "Távozás", exact: true })).toContainText("Vonat · 20:30");
    await expect(friend.getByRole("button", { name: /^Érkezés módja/ })).toHaveCount(0);
    await expect(friend.getByRole("region", { name: "Interaktív térkép" })).toBeVisible();
    await expect(friend.getByRole("region", { name: "Szállás", exact: true })).toBeVisible();
    await expect(friend.getByRole("region", { name: "Szállás", exact: true })).toContainText("15:00");
    await expect(friend.getByRole("region", { name: "A nap programja" })).toContainText("eddig 10:00");
    await expect(friend.getByLabel("Elfoglalható ettől")).toHaveCount(0);
    await friend.getByRole("button", { name: stop.label, exact: true }).click();
    await expect(friend.getByRole("button", { name: stop.label, exact: true })).toHaveAttribute("aria-expanded", "true");
    await expect(friend.getByRole("button", { name: `${stop.label} törlése` })).toHaveCount(0);
    await expect(friend.getByRole("button", { name: "Terv mentése" })).toHaveCount(0);
    expect((await friend.request.put(tripPath, { headers, data: { name: trip.name, version: trip.version, plan: trip.plan } })).status()).toBe(404);

    await page.reload();
    await expect(manage).toHaveAttribute("title", "1 útitárs");
    await manage.click();
    await dialog.getByRole("button", { name: "Hozzáférés visszavonása: Nóra" }).click();
    await expect(dialog.getByRole("region", { name: "Elküldött meghívások" })).toContainText("még nincs meghívás");
    await expect(companionField).toBeEnabled();
    await dialog.getByRole("button", { name: "Bezárás" }).click();
    await expect(manage).toHaveAttribute("title", "0 útitárs");
    expect((await friend.request.get(inboxPath)).status()).toBe(404);
    expect((await friend.request.get(`${inboxPath}/cover`)).status()).toBe(404);
    expect((await (await page.request.get("/api/trips")).json())[0]).toMatchObject({ companionCount: 0 });
  } finally {
    await Promise.allSettled([friendContext.close(), outsiderContext.close()]);
  }
});
