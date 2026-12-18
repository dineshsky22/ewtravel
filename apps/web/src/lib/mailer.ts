import "server-only";

export type Mail = { to: string; subject: string; text: string };

/**
 * Sends an email. No email service is connected yet (it is on the client's account list),
 * so for now the message is printed in the server log. Swap the body of this function when the service is ready.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_CONSOLE_MAIL) {
    throw new Error("No email service is configured.");
  }
  console.info(`\n[mail] To: ${mail.to}\n[mail] Subject: ${mail.subject}\n${mail.text}\n`);
}

/** The public address of the site, used in email links. */
export function siteUrl(): string {
  return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
