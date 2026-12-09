/**
 * The tools registered on a fake api over a fake Porkbun. The keys are in the
 * extension's secrets, unless `secrets` or `vault` is given. Call
 * `restoreFetch` from `afterEach`.
 */

import { porkbunTools } from "../tools";
import { type FakeApi, fakeApi } from "./fake-api";
import { type Call, installFetch, KEY, type Route, SECRET } from "./porkbun-fake";

export function setup(
  routes: Route[],
  options: {
    vault?: string | null;
    secrets?: Record<string, string>;
    confirm?: boolean | null;
    scratchpad?: string;
    features?: string[];
  } = {},
): { fake: FakeApi; calls: Call[] } {
  const calls = installFetch(routes);
  const seeded = options.secrets ?? (options.vault === undefined ? ENTERED : {});
  const fake = fakeApi({
    secrets: seeded,
    ...(options.vault === undefined ? {} : { vault: options.vault }),
    ...(options.confirm === undefined ? {} : { confirm: options.confirm }),
    ...(options.scratchpad === undefined ? {} : { scratchpad: options.scratchpad }),
    ...(options.features === undefined ? {} : { features: options.features }),
  });
  fake.api.tools?.register(porkbunTools(() => fake.api));
  return { fake, calls };
}

/** The two keys as the reader enters them in Settings → Extensions → Porkbun. */
export const ENTERED = { apiKey: KEY, secretApiKey: SECRET };
