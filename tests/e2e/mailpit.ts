import { expect, type APIRequestContext } from "@playwright/test";

export async function readMail(request: APIRequestContext, email: string, subject: string) {
  const inbox = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";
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
