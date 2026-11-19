/**
 * The reader's Porkbun API keys. Porkbun signs every call with two keys (the
 * API key `pk1_…` and the secret API key `sk1_…`). The reader enters them as
 * two masked key boxes in Settings → Extensions → Porkbun (the manifest's
 * `apiKey` and `secretApiKey` settings of type "secret"); the values live in
 * this extension's own secrets, read with `api.secrets.get` at each call.
 *
 * Migration only: a reader who stored the keys in prifly's vault entry
 * `porkbun` (one JSON text `{"apikey": "pk1_…", "secretapikey": "sk1_…"}`, or
 * `pk1_…:sk1_…`) keeps working: when the secrets are not both set, the entry
 * is read once and copied into them. The keys are never written to a file and
 * never in a log line, a card or a tool's answer (`scrub`).
 */

import type { ExtensionApi } from "@prifly/extension-api";

/**
 * MIGRATION ONLY: the old vault entry's name. The manifest's `vault` list still
 * names it so the entry stays readable for the copy; remove both in a later
 * release.
 */
export const VAULT_ENTRY = "porkbun";

/** The ids of the two secret settings in the manifest. */
export const API_KEY_ID = "apiKey";
export const SECRET_KEY_ID = "secretApiKey";

export type Creds = { apikey: string; secretapikey: string };

export const NOT_SET_UP =
  "Porkbun is not set up: create API keys at porkbun.com/account/api (with Opt In All Domains on there, or API access per domain) and enter them in Settings → Extensions → Porkbun.";

export const COPIED_LOG = "copied porkbun from the vault into this extension's secrets";

/** The two keys in a vault token, or null when it is neither the JSON nor `key:secret`. */
export function parseCreds(token: string): Creds | null {
  const text = token.trim();
  if (text.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (typeof parsed !== "object" || parsed === null) return null;
      const record = parsed as Record<string, unknown>;
      return credsOf(record["apikey"], record["secretapikey"]);
    } catch {
      return null;
    }
  }
  const [apikey, secretapikey, ...rest] = text.split(":");
  return rest.length === 0 ? credsOf(apikey, secretapikey) : null;
}

function credsOf(apikey: unknown, secretapikey: unknown): Creds | null {
  if (typeof apikey !== "string" || typeof secretapikey !== "string") return null;
  const pair = { apikey: apikey.trim(), secretapikey: secretapikey.trim() };
  return pair.apikey === "" || pair.secretapikey === "" ? null : pair;
}

const copiedApis = new WeakSet<object>();

/** True once the keys were copied from the vault by this run, by any tool or the status line. */
export const wasCopied = (api: object): boolean => copiedApis.has(api);

async function secretOf(api: Pick<ExtensionApi, "secrets">, id: string): Promise<string> {
  try {
    return ((await api.secrets?.get(id)) ?? "").trim();
  } catch {
    return "";
  }
}

/**
 * The keys from this extension's secrets, or the one sentence that says why
 * there are none. Only when both secrets are empty is the old vault entry
 * read and copied in (`wasCopied` then answers true). With any secret set the
 * vault is not read.
 */
export async function readCreds(
  api: Pick<ExtensionApi, "vault" | "secrets" | "log">,
): Promise<{ creds: Creds } | { refusal: string }> {
  const apikey = await secretOf(api, API_KEY_ID);
  const secretapikey = await secretOf(api, SECRET_KEY_ID);
  if (apikey !== "" && secretapikey !== "") return { creds: { apikey, secretapikey } };
  // One box filled (a rotation under way): never overwrite it from the vault.
  if (apikey !== "" || secretapikey !== "") return { refusal: NOT_SET_UP };

  let token: string | null | undefined;
  try {
    token = await api.vault?.read(VAULT_ENTRY);
  } catch (caught) {
    api.log("vault_read_failed", { message: caught instanceof Error ? caught.message : "failed" });
    return { refusal: NOT_SET_UP };
  }
  const creds = typeof token === "string" ? parseCreds(token) : null;
  if (creds === null) return { refusal: NOT_SET_UP };
  if (api.secrets === undefined) return { creds };
  try {
    await api.secrets.set(API_KEY_ID, creds.apikey);
    await api.secrets.set(SECRET_KEY_ID, creds.secretapikey);
  } catch (caught) {
    api.log("secrets_copy_failed", {
      message: caught instanceof Error ? caught.message : "failed",
    });
    return { creds };
  }
  api.log(COPIED_LOG);
  copiedApis.add(api);
  return { creds };
}

/** `text` with both keys replaced by `[redacted]`, for anything shown or returned. */
export function scrub(text: string, creds: Creds): string {
  let out = text;
  for (const secret of [creds.apikey, creds.secretapikey]) {
    if (secret.length >= 8) out = out.split(secret).join("[redacted]");
  }
  return out;
}
