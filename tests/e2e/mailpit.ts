import { expect, type APIRequestContext } from "@playwright/test";

export async function readMail(request: APIRequestContext, email: string, subject: string) {
  const inbox = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";
  const probe = process.env.MAILPIT_URL ? undefined : await request.get(inbox + "/email");
  if (probe?.ok() && probe.headers()["content-type"]?.includes("application/json")) {
    type Mail = { subject: string; to: { address: string }[]; html?: string; text?: string };
    let match: Mail | undefined;
    await expect.poll(async () => {
      const messages: Mail[] = await (await request.get(inbox + "/email")).json();
      match = messages.find(item => item.subject?.includes(subject) && item.to?.some(to => to.address === email));
      return !!match;
    }, { timeout: 15000 }).toBe(true);
    return { HTML: match?.html || "", Text: match?.text || "" };
  }
  let messageId = "";
  await expect.poll(async () => {
    const result = await request.get(`${inbox}/api/v1/messages`);
    const data = await result.json();
    const message = data.messages.find((item: { ID: string; Subject: string; To: { Address: string }[] }) =>
      item.Subject.includes(subject) && item.To.some((to) => to.Address === email));
    messageId = message?.ID ?? "";
    return !!messageId;
  }, { timeout: 15000 }).toBe(true);
  const response = await request.get(`${inbox}/api/v1/message/${messageId}`);
  return response.json() as Promise<{ HTML: string; Text: string }>;
}
