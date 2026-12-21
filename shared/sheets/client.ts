/**
 * Minimal Google Sheets access. The interface is what features use; the Google
 * implementation signs in with a service account using WebCrypto, so it runs in
 * Node and in Cloudflare Workers with no extra libraries.
 */
export interface SheetsClient {
  /** Rows of a range, e.g. "Inbox!A1:O". Missing trailing cells come back short. */
  getValues(range: string): Promise<string[][]>;
  /** Overwrite a range starting at its top-left cell. */
  updateValues(range: string, rows: (string | number | boolean)[][]): Promise<void>;
  /** Add rows after the last row with data. */
  appendValues(range: string, rows: (string | number | boolean)[][]): Promise<void>;
  /** Clear a range's values. */
  clear(range: string): Promise<void>;
  /** Delete whole rows. 0-based, end exclusive (row 2 in the sheet is index 1). */
  deleteRows(tab: string, startIndex: number, endIndex: number): Promise<void>;
}

export interface ServiceAccount {
  client_email: string;
  private_key: string; // PEM
}

const API = "https://sheets.googleapis.com/v4/spreadsheets";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";

function b64url(data: ArrayBuffer | string): string {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function importKey(pem: string): Promise<CryptoKey> {
  const body = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
}

export class GoogleSheetsClient implements SheetsClient {
  private token: { value: string; expires: number } | null = null;
  private sheetIds = new Map<string, number>();

  constructor(
    private readonly spreadsheetId: string,
    private readonly account: ServiceAccount,
  ) {}

  private async accessToken(): Promise<string> {
    if (this.token && Date.now() < this.token.expires - 60_000) return this.token.value;
    const now = Math.floor(Date.now() / 1000);
    const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claims = b64url(
      JSON.stringify({ iss: this.account.client_email, scope: SCOPE, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
    );
    const key = await importKey(this.account.private_key);
    const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`));
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: `${header}.${claims}.${b64url(sig)}`,
      }),
    });
    if (!res.ok) throw new Error(`Google sign-in failed: ${res.status} ${await res.text()}`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: json.access_token, expires: Date.now() + json.expires_in * 1000 };
    return this.token.value;
  }

  private async call(path: string, init: RequestInit = {}): Promise<unknown> {
    const res = await fetch(`${API}/${this.spreadsheetId}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json", ...init.headers },
    });
    if (!res.ok) throw new Error(`Sheets API ${res.status}: ${await res.text()}`);
    return res.json();
  }

  async getValues(range: string): Promise<string[][]> {
    const json = (await this.call(`/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`)) as { values?: string[][] };
    return json.values ?? [];
  }

  async updateValues(range: string, rows: (string | number | boolean)[][]): Promise<void> {
    await this.call(`/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ range, values: rows }),
    });
  }

  async appendValues(range: string, rows: (string | number | boolean)[][]): Promise<void> {
    if (rows.length === 0) return;
    await this.call(`/values/${encodeURIComponent(range)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: "POST",
      body: JSON.stringify({ values: rows }),
    });
  }

  async clear(range: string): Promise<void> {
    await this.call(`/values/${encodeURIComponent(range)}:clear`, { method: "POST", body: "{}" });
  }

  private async sheetId(tab: string): Promise<number> {
    if (!this.sheetIds.size) {
      const json = (await this.call(`?fields=sheets.properties(sheetId,title)`)) as {
        sheets: { properties: { sheetId: number; title: string } }[];
      };
      for (const s of json.sheets) this.sheetIds.set(s.properties.title, s.properties.sheetId);
    }
    const id = this.sheetIds.get(tab);
    if (id === undefined) throw new Error(`No tab named ${tab}`);
    return id;
  }

  async deleteRows(tab: string, startIndex: number, endIndex: number): Promise<void> {
    if (endIndex <= startIndex) return;
    const sheetId = await this.sheetId(tab);
    await this.call(`:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({
        requests: [{ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex, endIndex } } }],
      }),
    });
  }
}
