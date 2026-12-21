import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseStellarToml, validateStellarToml } from "../src/sep1/toml.js";

const SAMPLE_TOML = `
# Stellar Anchor TOML
VERSION = "2.0.0"
NETWORK_PASSPHRASE = "Test SDF Network ; September 2015"
SIGNING_KEY = "GCAUUSJ7YGPLYGB3OW7INK5PM4LESPKUZL6OISODVCX6N6P2AIWECCVO"
WEB_AUTH_ENDPOINT = "https://anchor.example.com/auth"
TRANSFER_SERVER_SEP0024 = "https://anchor.example.com/sep24"
ANCHOR_QUOTE_SERVER = "https://anchor.example.com/sep38"

ACCOUNTS = [
  "GCAUUSJ7YGPLYGB3OW7INK5PM4LESPKUZL6OISODVCX6N6P2AIWECCVO",
]

[DOCUMENTATION]
ORG_NAME = "Example Anchor"
ORG_URL = "https://anchor.example.com"

[[CURRENCIES]]
code = "USDC"
issuer = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
display_decimals = 2
is_asset_anchored = true

[[CURRENCIES]]
code = "EURC"
issuer = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
display_decimals = 2
is_asset_anchored = true
`;

describe("SEP-1 stellar.toml parser & validator", () => {
  it("parses root fields, multiline arrays, tables, and [[CURRENCIES]]", () => {
    const toml = parseStellarToml(SAMPLE_TOML);

    assert.equal(toml.VERSION, "2.0.0");
    assert.equal(toml.WEB_AUTH_ENDPOINT, "https://anchor.example.com/auth");
    assert.equal(toml.ACCOUNTS?.length, 1);
    assert.equal(toml.DOCUMENTATION?.ORG_NAME, "Example Anchor");
    assert.equal(toml.CURRENCIES?.length, 2);
    assert.equal(toml.CURRENCIES?.[0]?.code, "USDC");
    assert.equal(toml.CURRENCIES?.[0]?.display_decimals, 2);
    assert.equal(toml.CURRENCIES?.[0]?.is_asset_anchored, true);
    assert.equal(toml.CURRENCIES?.[1]?.code, "EURC");

    const validation = validateStellarToml(toml);
    assert.equal(validation.valid, true);
    assert.equal(validation.errors.length, 0);
  });

  it("flags invalid SIGNING_KEY and non-HTTPS endpoints", () => {
    const bad = parseStellarToml(`
      SIGNING_KEY = "NOT_A_VALID_KEY"
      WEB_AUTH_ENDPOINT = "http://insecure.example.com/auth"
    `);

    const validation = validateStellarToml(bad, false);
    assert.equal(validation.valid, false);
    assert.equal(validation.errors.length, 2);
  });

  it("throws structured TOML_PARSE_ERROR on malformed lines", () => {
    assert.throws(() => parseStellarToml("broken_line_without_equals"), /TOML_PARSE_ERROR|Expected key/);
  });
});
