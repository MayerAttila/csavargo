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
    await page.goto("/attekintes");
    await page.getByRole("link", { name: "Útitársak", exact: true }).click();
    await expect(page).toHaveURL(/\/utitarsak$/);
    await friend.goto("/utitarsak");

    const outgoing = page.getByRole("region", { name: "Elküldött jelölések" });
    const incoming = friend.getByRole("region", { name: "Beérkezett jelölések" });
    const accepted = (tab: typeof page) => tab.getByRole("region", { name: "Útitársak", exact: true });
    async function invite() {
      await page.getByRole("textbox", { name: /regisztrációs e-mail-címe/ }).fill(nora);
      await page.getByRole("button", { name: "Jelölés küldése" }).click();
      await expect(outgoing).toContainText("Nóra");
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
    await expect(incoming).toContainText("Anna");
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
    await page.reload();
    await expect(accepted(page)).toContainText("Nóra");
    await accepted(page).getByRole("button", { name: "Eltávolítás: Nóra" }).click();
    await expect(accepted(page)).not.toContainText("Nóra");
    await friend.reload();
    await expect(accepted(friend)).not.toContainText("Anna");
  } finally {
    await other.close();
  }
});
