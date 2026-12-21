/**
 * For scripts: storage from the real Sheet (SHEET_ID + GOOGLE_SERVICE_ACCOUNT) or from a JSON dump
 * of the tabs (--from-json dump.json), which runs entirely in memory.
 */
import { readFileSync } from "node:fs";
import { GoogleSheetsClient } from "../sheets/client";
import { FakeSheets } from "../sheets/fake";
import type { Storage } from "./ports";
import { sheetStorage } from "./sheets";

export function storageFromArgs(argv: string[]): { storage: Storage; inMemory: boolean } {
  const i = argv.indexOf("--from-json");
  if (i > 0 && argv[i + 1]) return { storage: sheetStorage(new FakeSheets(JSON.parse(readFileSync(argv[i + 1]!, "utf8")))), inMemory: true };
  const { SHEET_ID, GOOGLE_SERVICE_ACCOUNT } = process.env;
  if (!SHEET_ID || !GOOGLE_SERVICE_ACCOUNT) {
    console.error("Use --from-json dump.json, or set SHEET_ID and GOOGLE_SERVICE_ACCOUNT (the service account key: a file path, or the JSON itself).");
    process.exit(1);
  }
  return { storage: sheetStorage(new GoogleSheetsClient(SHEET_ID, JSON.parse(GOOGLE_SERVICE_ACCOUNT.trim().startsWith("{") ? GOOGLE_SERVICE_ACCOUNT : readFileSync(GOOGLE_SERVICE_ACCOUNT, "utf8")))), inMemory: false };
}

export const argValue = (argv: string[], name: string, fallback = "") => {
  const i = argv.indexOf(`--${name}`);
  return i > 0 ? (argv[i + 1] ?? fallback) : fallback;
};
