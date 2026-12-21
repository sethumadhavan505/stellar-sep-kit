import { buildQueryString, joinEndpoint, requestJson } from "../http.js";
import {
  assertSecureUrl,
  ClientTransportOptions,
  Sep38InfoResponse,
  Sep38PriceParams,
  Sep38PriceResponse,
  Sep38PricesParams,
  Sep38PricesResponse,
  Sep38QuoteRequest,
  Sep38QuoteResponse,
  SepKitError,
} from "../types.js";

function assertExclusiveAmounts(sellAmount?: string, buyAmount?: string): void {
  const hasSell = Boolean(sellAmount && sellAmount.trim().length > 0);
  const hasBuy = Boolean(buyAmount && buyAmount.trim().length > 0);
  if (hasSell === hasBuy) {
    throw new SepKitError(
      "VALIDATION_ERROR",
      "SEP-38 requires exactly one of `sell_amount` or `buy_amount` (mutually exclusive)"
    );
  }
}

export class Sep38Client {
  public readonly quoteServer: string;

  constructor(
    quoteServer: string,
    private readonly options: ClientTransportOptions = {}
  ) {
    assertSecureUrl(quoteServer, options.allowHttp ?? false);
    this.quoteServer = quoteServer.replace(/\/+$/, "");
  }

  async getInfo(jwt?: string): Promise<Sep38InfoResponse> {
    return requestJson<Sep38InfoResponse>(joinEndpoint(this.quoteServer, "/info"), {
      ...this.options,
      method: "GET",
      jwt,
      errorCode: "SEP38_ERROR",
    });
  }

  async getPrices(params: Sep38PricesParams, jwt?: string): Promise<Sep38PricesResponse> {
    const hasSell = Boolean(params.sell_asset);
    const hasBuy = Boolean(params.buy_asset);
    if (hasSell === hasBuy) {
      throw new SepKitError(
        "VALIDATION_ERROR",
        "SEP-38 getPrices requires exactly one of `sell_asset` or `buy_asset`"
      );
    }

    const qs = buildQueryString({
      sell_asset: params.sell_asset,
      buy_asset: params.buy_asset,
      sell_amount: params.sell_amount,
      buy_amount: params.buy_amount,
      sell_delivery_method: params.sell_delivery_method,
      buy_delivery_method: params.buy_delivery_method,
      country_code: params.country_code,
    });

    return requestJson<Sep38PricesResponse>(
      `${joinEndpoint(this.quoteServer, "/prices")}${qs}`,
      {
        ...this.options,
        method: "GET",
        jwt,
        errorCode: "SEP38_ERROR",
      }
    );
  }

  async getPrice(params: Sep38PriceParams, jwt?: string): Promise<Sep38PriceResponse> {
    assertExclusiveAmounts(params.sell_amount, params.buy_amount);

    const qs = buildQueryString({
      sell_asset: params.sell_asset,
      buy_asset: params.buy_asset,
      sell_amount: params.sell_amount,
      buy_amount: params.buy_amount,
      sell_delivery_method: params.sell_delivery_method,
      buy_delivery_method: params.buy_delivery_method,
      country_code: params.country_code,
      context: params.context,
    });

    return requestJson<Sep38PriceResponse>(
      `${joinEndpoint(this.quoteServer, "/price")}${qs}`,
      {
        ...this.options,
        method: "GET",
        jwt,
        errorCode: "SEP38_ERROR",
      }
    );
  }

  async createQuote(jwt: string, req: Sep38QuoteRequest): Promise<Sep38QuoteResponse> {
    assertExclusiveAmounts(req.sell_amount, req.buy_amount);

    const res = await requestJson<Sep38QuoteResponse>(
      joinEndpoint(this.quoteServer, "/quote"),
      {
        ...this.options,
        method: "POST",
        jwt,
        body: req,
        errorCode: "SEP38_ERROR",
      }
    );

    if (!res.id || !res.expires_at) {
      throw new SepKitError(
        "SEP38_ERROR",
        "SEP-38 /quote response missing id or expires_at"
      );
    }
    return res;
  }

  async getQuote(jwt: string, quoteId: string): Promise<Sep38QuoteResponse> {
    if (!quoteId || quoteId.trim().length === 0) {
      throw new SepKitError("VALIDATION_ERROR", "quoteId must be non-empty");
    }

    return requestJson<Sep38QuoteResponse>(
      joinEndpoint(this.quoteServer, `/quote/${encodeURIComponent(quoteId)}`),
      {
        ...this.options,
        method: "GET",
        jwt,
        errorCode: "SEP38_ERROR",
      }
    );
  }
}
