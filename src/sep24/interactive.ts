import { buildQueryString, joinEndpoint, requestJson } from "../http.js";
import {
  assertSecureUrl,
  ClientTransportOptions,
  SEP24_TERMINAL_STATUSES,
  Sep24InfoResponse,
  Sep24InteractiveRequest,
  Sep24InteractiveResponse,
  Sep24ListTransactionsParams,
  Sep24PollOptions,
  Sep24Transaction,
  Sep24TransactionQuery,
  SepKitError,
} from "../types.js";

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new SepKitError("POLL_TIMEOUT", "SEP-24 transaction polling aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(new SepKitError("POLL_TIMEOUT", "SEP-24 transaction polling aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export class Sep24Client {
  public readonly transferServer: string;

  constructor(
    transferServer: string,
    private readonly options: ClientTransportOptions = {}
  ) {
    assertSecureUrl(transferServer, options.allowHttp ?? false);
    this.transferServer = transferServer.replace(/\/+$/, "");
  }

  async getInfo(lang?: string): Promise<Sep24InfoResponse> {
    const qs = buildQueryString({ lang });
    return requestJson<Sep24InfoResponse>(
      `${joinEndpoint(this.transferServer, "/info")}${qs}`,
      {
        ...this.options,
        method: "GET",
        errorCode: "SEP24_ERROR",
      }
    );
  }

  async initiateDeposit(
    jwt: string,
    req: Sep24InteractiveRequest
  ): Promise<Sep24InteractiveResponse> {
    return this.initiateInteractive("deposit", jwt, req);
  }

  async initiateWithdrawal(
    jwt: string,
    req: Sep24InteractiveRequest
  ): Promise<Sep24InteractiveResponse> {
    return this.initiateInteractive("withdraw", jwt, req);
  }

  private async initiateInteractive(
    kind: "deposit" | "withdraw",
    jwt: string,
    req: Sep24InteractiveRequest
  ): Promise<Sep24InteractiveResponse> {
    if (!req.asset_code || req.asset_code.trim().length === 0) {
      throw new SepKitError("VALIDATION_ERROR", "SEP-24 requires a non-empty asset_code");
    }

    const res = await requestJson<Sep24InteractiveResponse>(
      joinEndpoint(this.transferServer, `/transactions/${kind}/interactive`),
      {
        ...this.options,
        method: "POST",
        jwt,
        body: req,
        errorCode: "SEP24_ERROR",
      }
    );

    if (!res.url || !res.id) {
      throw new SepKitError(
        "SEP24_ERROR",
        `SEP-24 ${kind} interactive response missing url or id`
      );
    }

    assertSecureUrl(res.url, this.options.allowHttp ?? false);
    return res;
  }

  async getTransaction(
    jwt: string,
    query: Sep24TransactionQuery
  ): Promise<Sep24Transaction> {
    if (!query.id && !query.stellar_transaction_id && !query.external_transaction_id) {
      throw new SepKitError(
        "VALIDATION_ERROR",
        "SEP-24 getTransaction requires id, stellar_transaction_id, or external_transaction_id"
      );
    }

    const qs = buildQueryString({
      id: query.id,
      stellar_transaction_id: query.stellar_transaction_id,
      external_transaction_id: query.external_transaction_id,
      lang: query.lang,
    });

    const res = await requestJson<{ transaction: Sep24Transaction }>(
      `${joinEndpoint(this.transferServer, "/transaction")}${qs}`,
      {
        ...this.options,
        method: "GET",
        jwt,
        errorCode: "SEP24_ERROR",
      }
    );

    if (!res.transaction) {
      throw new SepKitError("SEP24_ERROR", "SEP-24 /transaction response missing transaction");
    }
    return res.transaction;
  }

  async listTransactions(
    jwt: string,
    params: Sep24ListTransactionsParams
  ): Promise<Sep24Transaction[]> {
    if (!params.asset_code) {
      throw new SepKitError("VALIDATION_ERROR", "SEP-24 listTransactions requires asset_code");
    }

    const qs = buildQueryString({
      asset_code: params.asset_code,
      no_older_than: params.no_older_than,
      limit: params.limit,
      kind: params.kind,
      paging_id: params.paging_id,
      lang: params.lang,
    });

    const res = await requestJson<{ transactions: Sep24Transaction[] }>(
      `${joinEndpoint(this.transferServer, "/transactions")}${qs}`,
      {
        ...this.options,
        method: "GET",
        jwt,
        errorCode: "SEP24_ERROR",
      }
    );

    return Array.isArray(res.transactions) ? res.transactions : [];
  }

  /**
   * Polls a SEP-24 transaction until it reaches a terminal status or times out.
   */
  async pollTransaction(
    jwt: string,
    query: Sep24TransactionQuery,
    pollOptions: Sep24PollOptions = {}
  ): Promise<Sep24Transaction> {
    const intervalMs = pollOptions.intervalMs ?? 2_000;
    const timeoutMs = pollOptions.timeoutMs ?? 60_000;
    const deadline = Date.now() + timeoutMs;

    while (true) {
      const tx = await this.getTransaction(jwt, query);
      pollOptions.onStatus?.(tx);
      if (SEP24_TERMINAL_STATUSES.has(tx.status)) {
        return tx;
      }
      if (Date.now() >= deadline) {
        throw new SepKitError(
          "POLL_TIMEOUT",
          `SEP-24 transaction ${tx.id} did not reach terminal status within ${timeoutMs}ms (last status: ${tx.status})`
        );
      }
      await sleep(intervalMs, pollOptions.signal);
    }
  }
}
