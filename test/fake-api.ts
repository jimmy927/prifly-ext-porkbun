/**
 * A fake of prifly's `api`, for this extension's own tests: the tools it
 * registers, the vault, every confirm card and status line it is given, and
 * every log line are kept to look at. Only the parts the extension uses are
 * there, so the object is cast to `ExtensionApi` once, here.
 */

import type {
  ConfirmSpec,
  ExtensionApi,
  ExtensionTool,
  ExtensionToolContext,
} from "@prifly/extension-api";

export type FakeApi = {
  api: ExtensionApi;
  tools: () => ExtensionTool[];
  /** Calls one registered tool the way a session would. */
  callTool: (name: string, args: Record<string, unknown>) => Promise<string>;
  /** Every confirm card asked for, in order. */
  confirms: ConfirmSpec[];
  statuses: string[];
  logs: { event: string; fields: Record<string, unknown> | undefined }[];
  /** The extension's secrets store as it stands now. */
  secrets: Map<string, string>;
  /** Every vault entry name read, in order. */
  vaultReads: string[];
};

export function fakeApi(
  options: {
    /** The token of the vault entry `porkbun`; null is no entry. */
    vault?: string | null;
    /** The extension's secrets at the start (`apiKey`, `secretApiKey`); none when left out. */
    secrets?: Record<string, string>;
    /** What the reader answers on a confirm card; null leaves `api.confirm` out (an older prifly). */
    confirm?: boolean | null;
    scratchpad?: string;
    /** Extra `api.features` (e.g. "confirm-allow"), on top of the ones every test has. */
    features?: string[];
  } = {},
): FakeApi {
  let tools: ExtensionTool[] = [];
  const confirms: ConfirmSpec[] = [];
  const statuses: string[] = [];
  const logs: FakeApi["logs"] = [];
  const answer = options.confirm === undefined ? true : options.confirm;
  const vault = options.vault === undefined ? null : options.vault;
  const secrets = new Map(Object.entries(options.secrets ?? {}));
  const vaultReads: string[] = [];
  const api = {
    features: ["confirm", "status", "secrets", "setting-secret", ...(options.features ?? [])],
    secrets: {
      get: async (key: string) => secrets.get(key) ?? null,
      set: async (key: string, value: string | null) => {
        if (value === null) secrets.delete(key);
        else secrets.set(key, value);
      },
      keys: async () => [...secrets.keys()].sort(),
    },
    tools: {
      register: (given: ExtensionTool[]) => {
        tools = given;
      },
    },
    vault: {
      read: async (name: string) => {
        vaultReads.push(name);
        return name === "porkbun" ? vault : null;
      },
    },
    log: (event: string, fields?: Record<string, unknown>) => void logs.push({ event, fields }),
    status: (text: string) => void statuses.push(text),
    folder: process.cwd(),
    ...(answer === null
      ? {}
      : {
          confirm: async (spec: ConfirmSpec) => {
            confirms.push(spec);
            return answer;
          },
        }),
  } as unknown as ExtensionApi;
  const callTool: FakeApi["callTool"] = (name, args) => {
    const tool = tools.find((each) => each.name === name);
    if (tool === undefined) throw new Error(`No tool ${name} registered`);
    const ctx = {
      session: "fake-session",
      pick: async () => null,
      signal: new AbortController().signal,
      ...(options.scratchpad === undefined ? {} : { scratchpad: options.scratchpad }),
    };
    return tool.call(args, ctx as unknown as ExtensionToolContext);
  };
  return { api, tools: () => tools, callTool, confirms, statuses, logs, secrets, vaultReads };
}
