import { randomUUID } from "node:crypto";
import { expect, test } from "./fixtures";

test("V25: the protected planner uses a calendar range on desktop and mobile", async ({ page, baseURL }) => {
  await page.route("**/api/trips/*/cover", (route) => route.fulfill({ json: { cover: null } }));
  await page.route("https://*.geoapify.com/**", (route) => route.abort());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/utazasok");
  await expect(page).toHaveURL(/\/belepes$/);

  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: { name: "Kiránduló", email: `trip-${randomUUID()}@example.test`, password: randomUUID() },
  });
  expect(signup.ok()).toBe(true);
  await page.goto("/attekintes");
  await page.getByRole("link", { name: "Utazások", exact: true }).click();
  await expect(page).toHaveURL(/\/utazasok$/);
  await expect(page.getByRole("link", { name: "Utazások", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Még nincs mentett utazásod.")).toBeVisible();
  const created = await page.request.post("/api/trips", {
    headers: { origin: baseURL! },
    data: { id: randomUUID(), destination: { id: "pecs", label: "Pécs", coordinates: [18.23, 46.07] },
      start: "2026-11-18", end: "2026-11-18" },
  });
  expect(created.status()).toBe(201);
  await page.reload();
  await page.getByRole("link", { name: "Utazás szerkesztése: Pécs" }).click();
  await expect(page).toHaveURL(/\/utazasok\/pecs-2026-11\/szerkesztes$/);
  const start = page.getByLabel("Kezdő dátum");
  const end = page.getByLabel("Záró dátum");
  await expect(start).toHaveValue("2026-11-18");
  await expect(end).toHaveValue("2026-11-18");
  await end.fill("2026-11-25");
  await page.getByRole("button", { name: "Módosítások mentése" }).click();
  await expect(page).toHaveURL(/\/utazasok$/);
  await page.getByRole("list", { name: "Mentett utazások" }).getByRole("link", { name: /Pécs.*8 nap/ }).click();
  await expect(page).toHaveURL(/\/utazasok\/pecs-2026-11$/);

  const settings = page.getByRole("region", { name: "Szállás", exact: true });
  const agenda = page.getByRole("region", { name: "A nap programja" });
  const map = page.getByRole("region", { name: "Interaktív térkép" });
  const daySelector = page.getByRole("group", { name: "Napválasztó" });
  await expect(start).toHaveCount(0);
  await expect(end).toHaveCount(0);
  await expect(daySelector).toContainText("1. nap / 8");
  await expect(daySelector.getByRole("button")).toHaveCount(8);
  const arrival = agenda.getByRole("region", { name: "Érkezés", exact: true });
  const departure = agenda.getByRole("region", { name: "Távozás", exact: true });
  await expect(departure).toHaveCount(0);
  const arrivalMode = arrival.getByRole("button", { name: /^Érkezés módja/ });
  const departureMode = departure.getByRole("button", { name: /^Távozás módja/ });
  await arrivalMode.click();
  await page.keyboard.press("Escape");
  await expect(arrivalMode).toBeFocused();
  await expect(arrival.getByRole("button", { name: "Repülő", exact: true })).toBeHidden();
  await arrivalMode.click();
  await arrival.getByRole("button", { name: "Repülő", exact: true }).click();
  await arrival.getByLabel("Érkezés Ideje").fill("17:00");
  const lastDay = daySelector.getByRole("button", { name: /^8\. nap/ });
  await expect(lastDay).toBeInViewport({ ratio: 1 });
  await lastDay.click();
  await expect(lastDay).toHaveAttribute("aria-pressed", "true");
  await expect(arrival).toHaveCount(0);
  await departureMode.click();
  await departure.getByRole("button", { name: "Vonat", exact: true }).click();
  await departure.getByLabel("Távozás Ideje").fill("09:30");
  await expect(page.getByRole("button", { name: "Terv mentése" })).toHaveCount(0);
  await expect.poll(async () => (await (await page.request.get("/api/trips/pecs-2026-11")).json()).plan)
    .toMatchObject({ arrival: { mode: "plane", time: "17:00" }, departure: { mode: "train", time: "09:30" } });
  await daySelector.getByRole("button", { name: /^1\. nap/ }).click();
  expect((await agenda.boundingBox())!.x).toBe((await settings.boundingBox())!.x);
  expect((await map.boundingBox())!.x).toBeGreaterThanOrEqual((await settings.boundingBox())!.x + (await settings.boundingBox())!.width);

  await page.setViewportSize({ width: 390, height: 844 });
  expect((await map.boundingBox())!.y).toBeGreaterThan((await settings.boundingBox())!.y + (await settings.boundingBox())!.height);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const secondDay = daySelector.getByRole("button", { name: /^2\. nap/ });
  await expect(lastDay).toBeInViewport({ ratio: 1 });
  await secondDay.focus();
  await page.keyboard.press("Enter");
  await expect(daySelector).toContainText("2026. november 19.");
  await expect(arrival).toHaveCount(0);
  await expect(departure).toHaveCount(0);
  await page.reload();
  await expect(daySelector.getByRole("button")).toHaveCount(8);
  await expect(arrivalMode).toHaveAccessibleName("Érkezés módja: Repülő");
  await expect(arrival.getByLabel("Érkezés Ideje")).toHaveValue("17:00");
  await lastDay.click();
  await expect(departureMode).toHaveAccessibleName("Távozás módja: Vonat");
  await expect(departure.getByLabel("Távozás Ideje")).toHaveValue("09:30");
  await departureMode.click();
  await departure.getByRole("button", { name: "Nincs megadva", exact: true }).click();
  await departure.getByLabel("Távozás Ideje").fill("");
  await save.click();
  await expect(save).toBeDisabled();
  const saved = await (await page.request.get("/api/trips/pecs-2026-11")).json();
  expect(saved.plan).not.toHaveProperty("departure");
});

test("V26/V29: creates trips via the form, saves stops, and opens each card independently", async ({ page, baseURL, context }) => {
  const photo = {
    author: "Tesztfotós", license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Pecs.jpg",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/pecs.jpg",
  };
  await page.route("**/api/trips/*/cover", (route) => route.fulfill({
    json: { cover: new URL(route.request().url()).pathname.endsWith("/pecs-2026-11/cover") ? photo : null },
  }));
  await page.route(photo.imageUrl, (route) => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#243878"/></svg>',
  }));
  const dailyPlaces = [
    { id: "square", name: "Széchenyi tér", coordinates: [18.228, 46.076] },
    { id: "gallery", name: "Zsolnay Negyed", coordinates: [18.247, 46.077] },
  ];
  const hotel = { id: "hotel", name: "Pécsi Hotel", coordinates: [18.225, 46.074] };
  const guesthouse = { id: "guesthouse", name: "Pécsi Vendégház", coordinates: [18.222, 46.071] };
  const places = [{ id: "pecs", name: "Pécs", coordinates: [18.23, 46.07] }, ...dailyPlaces, hotel, guesthouse];
  await page.route("https://*.geoapify.com/**", (route) => route.abort());
  const categoryRequests: string[] = [];
  await page.route("**/api/maps/**", async (route) => {
    const url = new URL(route.request().url());
    if (/\/(category|categories)$/.test(url.pathname)) {
      categoryRequests.push(url.pathname);
      await route.abort();
      return;
    }
    const body = route.request().postDataJSON();
    if (url.pathname.endsWith("/suggest")) {
      const match = places.find(({ name }) => name === body.query);
      await route.fulfill({ json: { suggestions: match ? [{ place_id: match.id, name: match.name }] : [] } });
      return;
    }
    const match = places.find(({ id }) => id === body.id)!;
    await route.fulfill({ json: { features: [{
      geometry: { type: "Point", coordinates: match.coordinates },
      properties: { place_id: match.id, name: match.name, full_address: `${match.name}, Pécs`,
        context: { place: { name: "Pécs" } }, poi_category: [match.id === "gallery" ? "Múzeum" : "Látnivaló"],
        metadata: { rating: 4.5, price_level: "$$", phone: "+3672123456", website: "https://example.test",
          open_hours: { periods: [{ open: { day: 1, time: "0900" }, close: { day: 1, time: "1700" } }] } } },
    }] } });
  });
  const signup = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: { name: "Kiránduló", email: `trip-drag-${randomUUID()}@example.test`, password: randomUUID() },
  });
  expect(signup.ok()).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/utazasok");
  const createTrip = page.getByRole("button", { name: "Utazás létrehozása", exact: true });
  const newTrip = page.getByRole("dialog", { name: "Új utazás" });
  await createTrip.click();
  await expect(newTrip).toBeVisible();
  await expect(page).toHaveURL(/\/utazasok$/);

  async function selectSearchResult(label: string, name: string) {
    const input = page.getByRole("combobox", { name: label });
    await input.fill(name);
    await expect(page.getByRole("option", { name })).toBeVisible();
    await input.press("ArrowDown");
    await input.press("Enter");
  }

  await selectSearchResult("Település keresése", "Pécs");
  const destination = page.getByRole("button", { name: "Úti cél cseréje" });
  await expect(destination).toHaveText("Pécs");
  await expect(page.getByRole("combobox", { name: /Település/ })).toHaveCount(0);
  await destination.click();
  await expect(page.getByRole("combobox", { name: "Település módosítása" })).toBeFocused();
  await page.getByRole("button", { name: "Mégse", exact: true }).click();
  await expect(destination).toHaveText("Pécs");
  await page.getByLabel("Kezdő dátum").fill("2026-11-18");
  await page.getByLabel("Záró dátum").fill("2026-11-18");
  const lodgingSearch = page.getByRole("combobox", { name: "Szállás neve" });
  await expect(lodgingSearch).toHaveCount(0);
  await newTrip.getByRole("button", { name: "Utazás létrehozása", exact: true }).click();
  await expect(page).toHaveURL(/\/utazasok\/pecs-2026-11$/);
  await expect(lodgingSearch).toBeVisible();
  const lodging = page.getByRole("button", { name: "Szállás kiválasztása a térképen" });
  await expect(lodging).toBeVisible();
  await selectSearchResult("Szállás neve", hotel.name);
  const lodgingField = lodgingSearch;
  await expect(lodgingField).toHaveValue(hotel.name);
  const checkIn = page.getByLabel("Elfoglalható ettől");
  const checkOut = page.getByLabel("Elhagyandó eddig");
  const dayAgenda = page.getByRole("region", { name: "A nap programja" });
  await checkIn.fill("15:00");
  await checkOut.fill("10:00");
  await expect(dayAgenda.getByText("Szállás elfoglalása")).toBeVisible();
  await expect(dayAgenda.getByText("Szállás elhagyása")).toBeVisible();
  await expect(page.getByText(`${hotel.name}, Pécs`, { exact: true })).toBeVisible();
  const filters = page.getByRole("group", { name: "Térképes kategóriák" });
  await expect(filters.getByRole("button", { name: "Összes" })).toHaveAttribute("aria-pressed", "true");
  await filters.getByRole("button", { name: "Továbbiak" }).click();
  await page.getByRole("combobox", { name: "Kategória" }).selectOption("parking_lot");
  await expect(filters.getByRole("button", { name: "Parkolók" })).toBeVisible();
  await filters.getByRole("button", { name: "Összes" }).click();
  expect(categoryRequests).toEqual([]);
  const list = page.getByRole("list", { name: "1. nap helyszínei" });
  for (const [index, { name }] of dailyPlaces.entries()) {
    await selectSearchResult("Város, cím vagy látnivaló · legalább 3 karakter", name);
    await page.getByRole("button", { name: "Hozzáadás ehhez a naphoz" }).click();
    if (index === 0) {
      await expect(list.getByRole("listitem")).toHaveCount(1);
      await expect(list.getByRole("button", { name: /átrendezése$/ })).toHaveCount(0);
    }
  }
  await expect(page.getByRole("button", { name: "Program hozzáadása" })).toHaveCount(0);
  const workspace = page.getByRole("region", { name: "Helyek kiválasztása" });
  await expect(workspace.getByRole("button", { name: /^(Térkép|Lista nézet)$/ })).toHaveCount(0);
  const square = list.getByRole("button", { name: "Széchenyi tér", exact: true });
  await square.click();
  const preview = page.getByRole("region", { name: "Kiválasztott hely" });
  await expect(preview).toContainText("Széchenyi tér");
  await expect(preview).toContainText("Pécs · Látnivaló");
  await expect(preview).toContainText("4,5 / 5");
  await expect(preview).toContainText("+3672123456");
  const addressLabel = await preview.getByText("Cím", { exact: true }).boundingBox();
  const hoursLabel = await preview.getByText("Nyitvatartás", { exact: true }).boundingBox();
  const phoneNumber = await preview.getByText("+3672123456", { exact: true }).boundingBox();
  const website = preview.getByRole("link", { name: "Hivatalos weboldal" });
  expect(phoneNumber!.x).toBeGreaterThan(addressLabel!.x);
  expect(hoursLabel!.x).toBeGreaterThan(addressLabel!.x);
  expect(phoneNumber!.y).toBeGreaterThan(hoursLabel!.y);
  await expect(website).toHaveAttribute("href", "https://example.test");
  expect((await website.boundingBox())!.x).toBeLessThan(phoneNumber!.x);
  await square.click();
  await expect(page.getByRole("region", { name: "Interaktív térkép" })).toBeVisible();
  const rows = list.getByRole("listitem");
  const handle = list.getByRole("button", { name: "Zsolnay Negyed átrendezése" });
  await expect(handle).toHaveText("");
  await expect(handle.locator("svg")).toBeVisible();
  await list.scrollIntoViewIfNeeded();
  const from = (await handle.boundingBox())!;
  const above = (await rows.first().boundingBox())!;
  const x = from.x + from.width / 2;
  await page.mouse.move(x, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, above.y + 5, { steps: 8 });
  await page.mouse.up();
  await expect(rows.first()).toContainText("Zsolnay Negyed");

  await page.setViewportSize({ width: 390, height: 844 });
  await list.scrollIntoViewIfNeeded();
  const touchFrom = (await handle.boundingBox())!;
  const below = (await rows.last().boundingBox())!;
  const touchX = touchFrom.x + touchFrom.width / 2;
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: touchX, y: touchFrom.y + touchFrom.height / 2 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: touchX, y: below.y + below.height - 5 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(rows.last()).toContainText("Zsolnay Negyed");

  const place = list.getByRole("button", { name: "Zsolnay Negyed", exact: true });
  await place.click();
  const details = list.getByRole("region", { name: "Zsolnay Negyed adatai" });
  await expect(details).toContainText("Zsolnay Negyed, Pécs");
  await expect(details).toContainText("Nyitvatartás");
  await details.locator("summary").filter({ hasText: "Ma:" }).click();
  await expect(details.getByText("09:00–17:00")).toBeVisible();
  await place.click();
  await expect(details).toHaveCount(0);

  await expect(page.getByRole("button", { name: "Terv mentése", exact: true })).toHaveCount(0);
  const savedPlan = async () => (await (await page.request.get("/api/trips/pecs-2026-11")).json()).plan;
  await expect.poll(savedPlan).toMatchObject({ lodging: { label: hotel.name, checkInTime: "15:00", checkOutTime: "10:00" },
    days: [{ stops: [{ label: "Zsolnay Negyed" }, { label: "Széchenyi tér" }] }] });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Pécs", exact: true })).toBeVisible();
  await expect(lodgingField).toHaveValue(hotel.name);
  await expect(checkIn).toHaveValue("15:00");
  await expect(checkOut).toHaveValue("10:00");
  await lodging.click();
  await expect(workspace.getByRole("region", { name: "Interaktív térkép" })).toBeVisible();
  await expect(lodging).toHaveAttribute("aria-pressed", "true");
  await lodging.click();
  await expect(rows.first()).toContainText("Széchenyi tér");
  await expect(rows.last()).toContainText("Zsolnay Negyed");
  await expect(save).toBeDisabled();
  await selectSearchResult("Szállás neve", guesthouse.name);
  await expect(lodgingField).toHaveValue(guesthouse.name);
  await expect(checkIn).toHaveValue("");
  await expect(checkOut).toHaveValue("");
  await checkIn.fill("16:00");
  await checkOut.fill("11:00");
  await expect.poll(savedPlan).toMatchObject({ lodging: { checkInTime: "16:00", checkOutTime: "11:00" } });
  await page.getByRole("link", { name: "Vissza az utazásokhoz" }).click();
  await page.getByRole("link", { name: "Utazás szerkesztése: Pécs" }).click();
  await page.getByLabel("Utazás neve", { exact: true }).fill("Pécsi hétvége");
  await page.getByLabel("Záró dátum").fill("2026-11-20");
  await page.getByRole("button", { name: "Módosítások mentése" }).click();
  await expect(page).toHaveURL(/\/utazasok$/);
  const cards = page.getByRole("list", { name: "Mentett utazások" });
  const renamedTrip = cards.getByRole("link", { name: /Pécsi hétvége.*program/ });
  await expect(renamedTrip).toHaveAttribute("href", "/utazasok/pecs-2026-11");
  await expect(renamedTrip).toContainText("2 program");
  await expect(cards.locator("img")).toHaveAttribute("src", photo.imageUrl);
  await expect(cards.getByRole("link", { name: photo.author })).toHaveAttribute("href", photo.sourceUrl);
  await expect(cards.getByRole("link", { name: photo.license })).toHaveAttribute("href", photo.licenseUrl);
  await createTrip.press("Enter");
  await expect(newTrip).toBeVisible();
  await selectSearchResult("Település keresése", "Pécs");
  await expect(destination).toHaveText("Pécs");
  await page.getByLabel("Kezdő dátum").fill("2026-11-22");
  await page.getByLabel("Záró dátum").fill("2026-11-23");
  await newTrip.getByRole("button", { name: "Utazás létrehozása", exact: true }).click();
  await expect(page).toHaveURL(/\/utazasok\/pecs-2026-11-2$/);
  await expect(lodgingSearch).toBeVisible();
  await expect(page.getByText(/Ehhez a naphoz|Válassz egy helyet a térképen vagy a keresőből/)).toBeVisible();
  await page.getByRole("link", { name: "Vissza az utazásokhoz" }).click();
  await expect(cards.getByRole("link", { name: /program/ })).toHaveCount(2);
  await expect(cards.locator("img")).toHaveCount(1);
  await expect(cards.getByRole("link", { name: /0 program/ })).toHaveCount(1);
  const tripFilters = page.getByRole("group", { name: "Utazások szűrése" });
  const emptyFilter = tripFilters.getByRole("button", { name: / 0$/ }).first();
  await emptyFilter.click();
  await expect(emptyFilter).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Nincs ilyen állapotú utazás.")).toBeVisible();
  await tripFilters.getByRole("button", { name: "Összes utazás 2" }).click();
  await expect(cards.getByRole("link", { name: /program/ })).toHaveCount(2);
  await page.setViewportSize({ width: 1440, height: 900 });
  const firstCard = cards.getByRole("article").first();
  expect((await firstCard.boundingBox())?.width).toBeGreaterThanOrEqual(400);
  expect((await firstCard.locator(":scope > div").first().boundingBox())?.height).toBeGreaterThanOrEqual(250);
  await page.setViewportSize({ width: 390, height: 844 });
  await renamedTrip.click();
  await expect(rows.first()).toContainText("Széchenyi tér");
  await expect(lodgingField).toHaveValue(guesthouse.name);
  await expect(checkIn).toHaveValue("16:00");
  await expect(checkOut).toHaveValue("11:00");
  await expect(dayAgenda.getByText("Szállás elfoglalása")).toBeVisible();
  await expect(dayAgenda.getByText("Szállás elhagyása")).toHaveCount(0);
  await dayAgenda.getByRole("button", { name: /^3\. nap/ }).click();
  await expect(dayAgenda.getByText("Szállás elfoglalása")).toHaveCount(0);
  await expect(dayAgenda.getByText("Szállás elhagyása")).toBeVisible();
  await lodgingField.clear();
  await save.click();
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(lodgingSearch).toBeVisible();
  await expect(checkIn).toHaveCount(0);
  await expect(checkOut).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Kézi megadás" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Szállás keresése" })).toHaveCount(0);
});
