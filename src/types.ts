export type FetchLike = typeof fetch;

export type SepKitErrorCode =
  | "TOML_NOT_FOUND"
  | "TOML_PARSE_ERROR"
  | "INSECURE_URL"
  | "VALIDATION_ERROR"
  | "SEP10_ERROR"
  | "SEP24_ERROR"
  | "SEP38_ERROR"
  | "HTTP_ERROR"
  | "POLL_TIMEOUT";

export class SepKitError extends Error {
  constructor(
    public readonly code: SepKitErrorCode,
    message: string,
    public readonly status?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "SepKitError";
  }
}

export interface ClientTransportOptions {
  fetchImpl?: FetchLike;
  /** Allow plain `http://` endpoints (for localhost / mock anchor testing only). */
  allowHttp?: boolean;
  timeoutMs?: number;
}

// ---------- SEP-1 Types ----------

export interface CurrencyMetadata {
  code?: string;
  issuer?: string;
  name?: string;
  desc?: string;
  status?: string;
  display_decimals?: number;
  is_asset_anchored?: boolean;
  anchor_asset_type?: string;
  anchor_asset?: string;
  [key: string]: unknown;
}

export interface StellarToml {
  VERSION?: string;
  NETWORK_PASSPHRASE?: string;
  SIGNING_KEY?: string;
  WEB_AUTH_ENDPOINT?: string;
  TRANSFER_SERVER?: string;
  TRANSFER_SERVER_SEP0024?: string;
  KYC_SERVER?: string;
  DIRECT_PAYMENT_SERVER?: string;
  ANCHOR_QUOTE_SERVER?: string;
  HORIZON_URL?: string;
  ACCOUNTS?: string[];
  DOCUMENTATION?: Record<string, unknown>;
  CURRENCIES?: CurrencyMetadata[];
  PRINCIPALS?: Record<string, unknown>[];
  VALIDATORS?: Record<string, unknown>[];
  [key: string]: unknown;
}

// ---------- SEP-10 Types ----------

export interface Sep10ChallengeParams {
  account: string;
  memo?: string;
  homeDomain?: string;
  clientDomain?: string;
}

export interface Sep10ChallengeResponse {
  transaction: string;
  network_passphrase?: string;
}

export interface Sep10TokenResponse {
  token: string;
}

export interface Sep10JwtPayload {
  iss?: string;
  sub: string;
  iat: number;
  exp: number;
  client_domain?: string;
  home_domain?: string;
  [key: string]: unknown;
}

export type ChallengeSigner = (
  challengeXdr: string,
  networkPassphrase?: string
) => Promise<string> | string;

// ---------- SEP-24 Types ----------

export interface Sep24AssetInfo {
  enabled: boolean;
  min_amount?: number;
  max_amount?: number;
  fee_fixed?: number;
  fee_percent?: number;
  fee_minimum?: number;
}

export interface Sep24InfoResponse {
  deposit: Record<string, Sep24AssetInfo>;
  withdraw: Record<string, Sep24AssetInfo>;
  fee?: { enabled: boolean; authentication_required?: boolean };
  features?: { account_creation?: boolean; claimable_balances?: boolean };
}

export interface Sep24InteractiveRequest {
  asset_code: string;
  asset_issuer?: string;
  amount?: string;
  account?: string;
  lang?: string;
  quote_id?: string;
  source_asset?: string;
  destination_asset?: string;
  [key: string]: string | undefined;
}

export interface Sep24InteractiveResponse {
  type: "interactive_customer_info_needed";
  url: string;
  id: string;
}

export type Sep24TransactionStatus =
  | "incomplete"
  | "pending_user_transfer_start"
  | "pending_user_transfer_complete"
  | "pending_external"
  | "pending_anchor"
  | "pending_stellar"
  | "pending_trust"
  | "pending_user"
  | "completed"
  | "refunded"
  | "expired"
  | "no_market"
  | "too_small"
  | "too_large"
  | "error";

export const SEP24_TERMINAL_STATUSES: ReadonlySet<Sep24TransactionStatus> = new Set([
  "completed",
  "refunded",
  "expired",
  "no_market",
  "too_small",
  "too_large",
  "error",
]);

export interface Sep24Transaction {
  id: string;
  kind: "deposit" | "withdrawal";
  status: Sep24TransactionStatus;
  status_eta?: number;
  more_info_url?: string;
  amount_in?: string;
  amount_in_asset?: string;
  amount_out?: string;
  amount_out_asset?: string;
  amount_fee?: string;
  amount_fee_asset?: string;
  started_at?: string;
  completed_at?: string;
  stellar_transaction_id?: string;
  external_transaction_id?: string;
  message?: string;
  refunded?: boolean;
  quote_id?: string;
}

export interface Sep24TransactionQuery {
  id?: string;
  stellar_transaction_id?: string;
  external_transaction_id?: string;
  lang?: string;
}

export interface Sep24ListTransactionsParams {
  asset_code: string;
  no_older_than?: string;
  limit?: number;
  kind?: "deposit" | "withdrawal";
  paging_id?: string;
  lang?: string;
}

export interface Sep24PollOptions {
  intervalMs?: number;
  timeoutMs?: number;
  onStatus?: (tx: Sep24Transaction) => void;
  signal?: AbortSignal;
}

// ---------- SEP-38 Types ----------

export interface Sep38DeliveryMethod {
  name: string;
  description: string;
}

export interface Sep38Asset {
  asset: string;
  sell_delivery_methods?: Sep38DeliveryMethod[];
  buy_delivery_methods?: Sep38DeliveryMethod[];
  country_codes?: string[];
}

export interface Sep38InfoResponse {
  assets: Sep38Asset[];
}

export interface Sep38PricesParams {
  sell_asset?: string;
  buy_asset?: string;
  sell_amount?: string;
  buy_amount?: string;
  sell_delivery_method?: string;
  buy_delivery_method?: string;
  country_code?: string;
}

export interface Sep38PricesResponse {
  buy_assets?: Array<{ asset: string; price: string; decimals: number }>;
  sell_assets?: Array<{ asset: string; price: string; decimals: number }>;
}

export interface Sep38PriceParams {
  sell_asset: string;
  buy_asset: string;
  sell_amount?: string;
  buy_amount?: string;
  sell_delivery_method?: string;
  buy_delivery_method?: string;
  country_code?: string;
  context: "sep6" | "sep24" | "sep31";
}

export interface Sep38FeeDetail {
  name: string;
  description?: string;
  amount: string;
}

export interface Sep38PriceResponse {
  total_price: string;
  price: string;
  sell_amount: string;
  buy_amount: string;
  fee: {
    total: string;
    asset: string;
    details?: Sep38FeeDetail[];
  };
}

export interface Sep38QuoteRequest {
  context: "sep6" | "sep24" | "sep31";
  sell_asset: string;
  buy_asset: string;
  sell_amount?: string;
  buy_amount?: string;
  expire_after?: string;
  sell_delivery_method?: string;
  buy_delivery_method?: string;
  country_code?: string;
}

export interface Sep38QuoteResponse {
  id: string;
  expires_at: string;
  total_price: string;
  price: string;
  sell_asset: string;
  sell_amount: string;
  buy_asset: string;
  buy_amount: string;
  fee: {
    total: string;
    asset: string;
    details?: Sep38FeeDetail[];
  };
}

// ---------- Validation Helpers ----------

const STELLAR_PUBLIC_KEY_RE = /^G[A-Z2-7]{55}$/;
const STELLAR_MUXED_KEY_RE = /^M[A-Z2-7]{68}$/;
const STELLAR_CONTRACT_ID_RE = /^C[A-Z2-7]{55}$/;

export function isValidStellarPublicKey(value: string): boolean {
  return STELLAR_PUBLIC_KEY_RE.test(value);
}

export function isValidStellarAccount(value: string): boolean {
  return (
    STELLAR_PUBLIC_KEY_RE.test(value) ||
    STELLAR_MUXED_KEY_RE.test(value) ||
    STELLAR_CONTRACT_ID_RE.test(value)
  );
}

export function assertSecureUrl(rawUrl: string, allowHttp = false): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SepKitError("VALIDATION_ERROR", `Invalid URL: ${rawUrl}`);
  }
  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    throw new SepKitError(
      "INSECURE_URL",
      `Refusing non-HTTPS endpoint "${rawUrl}". Pass allowHttp: true for local development only.`
    );
  }
  return parsed;
}
