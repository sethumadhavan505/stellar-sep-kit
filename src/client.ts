import { fetchStellarToml, validateStellarToml } from "./sep1/toml.js";
import { Sep10Client } from "./sep10/auth.js";
import { Sep24Client } from "./sep24/interactive.js";
import { Sep38Client } from "./sep38/quotes.js";
import { ClientTransportOptions, SepKitError, StellarToml } from "./types.js";

/**
 * Unified Anchor client auto-configured from a domain's SEP-1 `stellar.toml`.
 */
export class StellarAnchorClient {
  public readonly sep10: Sep10Client | null;
  public readonly sep24: Sep24Client | null;
  public readonly sep38: Sep38Client | null;

  constructor(
    public readonly homeDomain: string,
    public readonly toml: StellarToml,
    options: ClientTransportOptions = {}
  ) {
    this.sep10 = toml.WEB_AUTH_ENDPOINT
      ? new Sep10Client(toml.WEB_AUTH_ENDPOINT, options)
      : null;
    this.sep24 = toml.TRANSFER_SERVER_SEP0024
      ? new Sep24Client(toml.TRANSFER_SERVER_SEP0024, options)
      : null;
    this.sep38 = toml.ANCHOR_QUOTE_SERVER
      ? new Sep38Client(toml.ANCHOR_QUOTE_SERVER, options)
      : null;
  }

  static async fromDomain(
    homeDomain: string,
    options: ClientTransportOptions = {}
  ): Promise<StellarAnchorClient> {
    const toml = await fetchStellarToml(homeDomain, options);
    const validation = validateStellarToml(toml, options.allowHttp ?? false);
    if (!validation.valid) {
      throw new SepKitError(
        "VALIDATION_ERROR",
        `Invalid stellar.toml for ${homeDomain}: ${validation.errors.join("; ")}`
      );
    }
    return new StellarAnchorClient(homeDomain, toml, options);
  }

  requireSep10(): Sep10Client {
    if (!this.sep10) {
      throw new SepKitError(
        "SEP10_ERROR",
        `Anchor "${this.homeDomain}" does not advertise WEB_AUTH_ENDPOINT in stellar.toml`
      );
    }
    return this.sep10;
  }

  requireSep24(): Sep24Client {
    if (!this.sep24) {
      throw new SepKitError(
        "SEP24_ERROR",
        `Anchor "${this.homeDomain}" does not advertise TRANSFER_SERVER_SEP0024 in stellar.toml`
      );
    }
    return this.sep24;
  }

  requireSep38(): Sep38Client {
    if (!this.sep38) {
      throw new SepKitError(
        "SEP38_ERROR",
        `Anchor "${this.homeDomain}" does not advertise ANCHOR_QUOTE_SERVER in stellar.toml`
      );
    }
    return this.sep38;
  }
}
