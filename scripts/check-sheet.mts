/** CI check that the Google key works: reads the Inbox row count (no contents in the log). */
import { GoogleSheetsClient } from "../shared/sheets/client";
const client = new GoogleSheetsClient("1l8eQrPz8uFbjohj4YFgYOtNmFtaiBwJCirjyiBfPDYc", JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT!));
const rows = await client.getValues("Inbox!A2:A1000");
console.log(`Google key works: the robot can read the Sheet (Inbox has ${rows.filter((r) => r[0]).length} rows).`);
