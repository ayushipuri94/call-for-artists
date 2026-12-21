import { AwsClient } from "aws4fetch";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

export interface Mailer {
  send(email: OutgoingEmail): Promise<{ messageId: string }>;
}

/** Amazon SES v2 over plain HTTPS (works in Cloudflare Workers). */
export class SesMailer implements Mailer {
  private readonly aws: AwsClient;
  constructor(
    private readonly cfg: { accessKeyId: string; secretAccessKey: string; region: string; from: string; configurationSet?: string },
  ) {
    this.aws = new AwsClient({ accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, region: cfg.region, service: "ses" });
  }

  async send(e: OutgoingEmail): Promise<{ messageId: string }> {
    const res = await this.aws.fetch(`https://email.${this.cfg.region}.amazonaws.com/v2/email/outbound-emails`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        FromEmailAddress: this.cfg.from,
        Destination: { ToAddresses: [e.to] },
        ...(this.cfg.configurationSet ? { ConfigurationSetName: this.cfg.configurationSet } : {}),
        Content: {
          Simple: {
            Subject: { Data: e.subject, Charset: "UTF-8" },
            Body: { Html: { Data: e.html, Charset: "UTF-8" }, Text: { Data: e.text, Charset: "UTF-8" } },
            Headers: Object.entries(e.headers ?? {}).map(([Name, Value]) => ({ Name, Value })),
          },
        },
      }),
    });
    if (!res.ok) throw new Error(`SES ${res.status}: ${await res.text()}`);
    return { messageId: ((await res.json()) as { MessageId: string }).MessageId };
  }
}

/** Collects emails instead of sending. For tests and dry runs. */
export class MemoryMailer implements Mailer {
  sent: OutgoingEmail[] = [];
  failFor = new Set<string>();
  async send(e: OutgoingEmail) {
    if (this.failFor.has(e.to)) throw new Error("simulated failure");
    this.sent.push(e);
    return { messageId: `m${this.sent.length}` };
  }
}
