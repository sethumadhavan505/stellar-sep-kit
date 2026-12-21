import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Sep38Client } from "../src/sep38/quotes.js";

describe("SEP-38 validation guards", () => {
  it("enforces mutually exclusive sell_amount and buy_amount on getPrice and createQuote", async () => {
    const client = new Sep38Client("https://anchor.example.com/sep38");

    await assert.rejects(
      () =>
        client.getPrice({
          context: "sep24",
          sell_asset: "iso4217:USD",
          buy_asset: "stellar:USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
          sell_amount: "100",
          buy_amount: "100",
        }),
      /mutually exclusive/
    );

    await assert.rejects(
      () =>
        client.createQuote("jwt", {
          context: "sep24",
          sell_asset: "iso4217:USD",
          buy_asset: "stellar:USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
        }),
      /mutually exclusive/
    );
  });
});
