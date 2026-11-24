import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { readMail } from "./mailpit";

test("registered accounts can receive email, reject, withdraw, accept and remove companion requests", async ({ page, browser, baseURL, request }) => {
  await page.goto("/utitarsak");
  await expect(page).toHaveURL(/\/belepes$/);
  const other = await browser.newContext({ baseURL });
  const friend = await other.newPage();
  const nora = `nora-${randomUUID()}@example.test`;
  const anna = `anna-${randomUUID()}@example.test`;
  const password = randomUUID();

  try {
    const accounts = [{ tab: page, name: "Anna", email: anna }, { tab: friend, name: "Nóra", email: nora }];
    const results = await Promise.all(accounts.map(({ tab, name, email }) =>
      tab.request.post("/api/auth/sign-up/email", {
        headers: { origin: baseURL! }, data: { name, email, password },
      }),
    ));
    for (const result of results) expect(result.ok()).toBe(true);
    const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMQ2NmIFTEMLQkAIGhSgejjfoMAAAAASUVORK5CYII=";
    expect((await friend.request.patch("/api/me/profile", { headers: { origin: baseURL! }, data: { image } })).ok()).toBe(true);
    await page.goto("/attekintes");
    await page.getByRole("link", { name: "Útitársak", exact: true }).click();
    await expect(page).toHaveURL(/\/utitarsak$/);
    await friend.goto("/utitarsak");

    const outgoing = page.getByRole("region", { name: "Elküldött jelölések" });
    const incoming = friend.getByRole("region", { name: "Beérkezett jelölések" });
    const accepted = (tab: typeof page) => tab.getByRole("region", { name: "Útitársak", exact: true });
    const add = page.getByRole("button", { name: "Útitárs hozzáadása" });
    const dialog = page.getByRole("dialog", { name: "Útitárs hozzáadása" });
    const email = dialog.getByRole("textbox", { name: /regisztrációs e-mail-címe/ });
    await expect(page.getByRole("textbox", { name: /regisztrációs e-mail-címe/ })).toBeHidden();
    await add.click();
    await expect(email).toBeFocused();
    await email.fill(`unknown-${randomUUID()}@example.test`);
    await dialog.getByRole("button", { name: "Jelölés küldése" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Ehhez az e-mail-címhez nem tartozik fiók.");
    await dialog.getByRole("button", { name: "Bezárás" }).click();
    await expect(add).toBeFocused();

    async function invite() {
      await add.click();
      await email.fill(nora);
      await dialog.getByRole("button", { name: "Jelölés küldése" }).click();
      await expect(dialog).toBeHidden();
      await expect(outgoing.getByRole("article").getByRole("heading", { name: "Nóra" })).toBeVisible();
    }

    await invite();
    const mail = await readMail(request, nora, "Útitársjelölés érkezett");
    const link = `${baseURL}/belepes?folytatas=utitarsak`;
    const logoUrl = `${baseURL}/images/csavargo-logo.png`;
    expect(mail.HTML).toContain("Jelölés megtekintése");
    expect(mail.HTML).toContain(`src="${logoUrl}"`);
    expect(mail.HTML).toContain('alt="Csavargó"');
    const artworkUrl = `${baseURL}/images/email-invite.jpg`;
    expect(mail.HTML).toContain(`background="${artworkUrl}"`);
    expect((await request.get(artworkUrl)).headers()["content-type"]).toMatch(/^image\/jpeg\b/);
    const logo = await request.get(logoUrl);
    expect(logo.ok()).toBe(true);
    expect(logo.headers()["content-type"]).toMatch(/^image\/png\b/);
    expect(mail.Text).toContain("Anna útitársnak jelölt");
    expect(mail.Text).toContain(link);
    await other.clearCookies();
    await friend.goto(link);
    await friend.getByLabel("E-mail-cím", { exact: true }).fill(nora);
    await friend.getByLabel("Jelszó", { exact: true }).fill(password);
    await friend.getByRole("button", { name: "Belépés", exact: true }).click();
    await expect(friend).toHaveURL(/\/utitarsak$/);
    for (const [section, name] of [[incoming, "Anna"], [outgoing, "Nóra"]] as const) {
      const requestCard = section.getByRole("article");
      const nameHeading = requestCard.getByRole("heading", { name });
      await expect(nameHeading).toBeVisible();
      const avatarBox = (await requestCard.locator("header > [aria-hidden='true']").boundingBox())!;
      const nameBox = (await nameHeading.boundingBox())!;
      expect(nameBox.x).toBeGreaterThanOrEqual(avatarBox.x + avatarBox.width);
      expect(nameBox.y).toBeLessThan(avatarBox.y + avatarBox.height);
    }
    await friend.goto(link);
    await expect(friend).toHaveURL(/\/utitarsak$/);
    await outgoing.getByRole("button", { name: "Visszavonás: Nóra" }).click();
    await expect(outgoing).not.toContainText("Nóra");
    await invite();
    await friend.reload();
    await incoming.getByRole("button", { name: "Elutasítás: Anna" }).click();
    await expect(incoming).not.toContainText("Anna");
    await page.reload();
    await expect(outgoing).not.toContainText("Nóra");

    await invite();
    await friend.reload();
    await incoming.getByRole("button", { name: "Elfogadás: Anna" }).click();
    await expect(accepted(friend)).toContainText("Anna");
    await expect(accepted(friend).getByRole("heading", { name: "Anna" })).toBeVisible();
    await page.reload();
    await expect(accepted(page)).toContainText("Nóra");
    const summary = page.getByLabel("Útitársak összesítője");
    await expect(summary.locator("dd")).toHaveText(["1", "0", "0", "0"]);
    await page.setViewportSize({ width: 1680, height: 941 });
    const summaryBox = (await summary.boundingBox())!;
    const main = page.getByRole("main");
    const mainBox = (await main.boundingBox())!;
    const title = page.getByRole("heading", { name: "Útitársak", level: 1 });
    await expect(title.locator("xpath=ancestor::header")).toHaveCSS("background-image", "none");
    const titleBox = (await title.boundingBox())!;
    expect(mainBox.width - summaryBox.width).toBeLessThanOrEqual(56);
    expect(summaryBox.y - titleBox.y - titleBox.height).toBeLessThanOrEqual(48);
    const card = accepted(page).getByRole("listitem").filter({ hasText: "Nóra" });
    await expect(card.getByRole("heading", { name: "Nóra" })).toBeVisible();
    await expect(card.locator("dt")).toHaveText(["utazás", "közös út", "útitárs"]);
    for (const label of await card.locator("dt").all()) await expect(label).toBeVisible();
    await expect(card.locator("dd")).toHaveText(["0", "0", "1"]);
    await expect(card.locator("dd svg")).toHaveCount(3);
    await expect(card.locator("img")).toHaveJSProperty("complete", true);
    await expect.poll(() => card.locator("img").evaluate((photo: HTMLImageElement) => photo.naturalWidth)).toBeGreaterThan(0);
    await page.setViewportSize({ width: 390, height: 844 });
    const cardBox = (await card.boundingBox())!;
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(390);
    const avatarBox = (await card.locator("img").boundingBox())!;
    const nameBox = (await card.getByRole("heading", { name: "Nóra" }).boundingBox())!;
    expect(nameBox.x).toBeGreaterThanOrEqual(avatarBox.x + avatarBox.width);
    expect(nameBox.y).toBeLessThan(avatarBox.y + avatarBox.height);
    expect(cardBox.height).toBeGreaterThanOrEqual(140);
    await expect(card.locator("header")).toHaveCSS("background-image", "none");
    await expect(card.getByRole("article")).toHaveCSS("background-image", "none");
    await expect(card.locator("dl")).toHaveCSS("background-image", "none");
    await expect(card.locator("h3 + div[aria-hidden='true']")).toHaveCount(0);
    await expect(card.getByRole("button", { name: /Eltávolítás/ })).toHaveCount(0);
    const openDetails = card.getByRole("button", { name: "Útitárs részletei: Nóra" });
    await expect(openDetails.locator("svg")).toHaveCount(0);
    const details = page.getByRole("dialog", { name: "Útitárs adatai" });
    await openDetails.focus();
    await page.keyboard.press("Enter");
    await expect(details.getByText("Nóra", { exact: true })).toBeVisible();
    await expect(details.getByText("Saját utazás", { exact: true })).toBeVisible();
    await expect(details.locator("dd")).toHaveText(["0", "0", "1"]);
    await details.getByRole("button", { name: "Bezárás" }).click();
    await expect(openDetails).toBeFocused();
    await openDetails.click();
    await details.getByRole("button", { name: "Eltávolítás", exact: true }).click();
    await expect(details).toBeHidden();
    await expect(accepted(page)).not.toContainText("Nóra");
    await friend.reload();
    await expect(accepted(friend)).not.toContainText("Anna");

    await page.setViewportSize({ width: 1920, height: 1080 });
    for (const path of ["/attekintes", "/profil", "/utazasok", "/utazasok/uj", "/terkep"]) {
      await page.goto(path);
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
      const bounds = (await main.boundingBox())!;
      const content = (await main.locator(":scope > div").first().boundingBox())!;
      expect(content.x - bounds.x, path).toBeLessThanOrEqual(28);
      expect(bounds.width - content.width, path).toBeLessThanOrEqual(56);
    }
  } finally {
    await other.close();
  }
});
