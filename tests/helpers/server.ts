// A Stellar RPC server on this computer, with data in memory
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { onTestFinished } from "vitest";
import { FakeLedger, type Params } from "../../../readback-core/tests/helpers/fake-ledger.ts";

export async function serve(ledger = new FakeLedger()): Promise<{ ledger: FakeLedger; url: string }> {
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (data: Buffer) => { body += data.toString(); });
    request.on("end", () => {
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(ledger.reply(JSON.parse(body) as { id: unknown; method: string; params: Params })));
    });
  });
  await new Promise<void>((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  onTestFinished(() => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => { resolve(); }); }));
  return { ledger, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
