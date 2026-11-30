export type ExchangeName = 'OKX' | 'Gate' | 'Binance' | 'HTX';
export type CurrencyName = 'USDT' | 'PYUSD' | 'USDC';
export type WithdrawalNetworkId =
  | 'Solana'
  | 'XPL Plasma'
  | 'Aptos'
  | 'CELO'
  | 'Polygon'
  | 'AVAX-C';

export interface WithdrawalNetwork {
  id: WithdrawalNetworkId;
  label: string;
  fee: number;
}

export interface FeeRule {
  buyMakerFeePct: number;
  sellFeePct: number;
  withdrawalFee: number;
  note: string;
}

export const EXCHANGES: ExchangeName[] = ['OKX', 'Gate', 'Binance', 'HTX'];
export const CURRENCIES: CurrencyName[] = ['USDT', 'PYUSD', 'USDC'];

export const WITHDRAWAL_NETWORKS: WithdrawalNetwork[] = [
  { id: 'Solana', label: 'Solana', fee: 0.5 },
  { id: 'XPL Plasma', label: 'XPL Plasma', fee: 0.05 },
  { id: 'Aptos', label: 'Aptos', fee: 0.05 },
  { id: 'CELO', label: 'CELO', fee: 0.05 },
  { id: 'Polygon', label: 'Polygon', fee: 0.05 },
  { id: 'AVAX-C', label: 'AVAX-C', fee: 0.05 },
];

export const DEFAULTS = {
  currency: 'USDT' as CurrencyName,
  buyExchange: 'OKX' as ExchangeName,
  sellExchange: 'Binance' as ExchangeName,
  withdrawalNetwork: 'Solana' as WithdrawalNetworkId,
  investedAmount: '1000.0000',
  buyPrice: '1.0000',
  sellPrice: '1.0025',
};

export const FEE_SCHEDULE: Record<ExchangeName, Record<CurrencyName, FeeRule>> = {
  OKX: {
    USDT: {
      buyMakerFeePct: 0.08,
      sellFeePct: 0.08,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
    PYUSD: {
      buyMakerFeePct: 0.0,
      sellFeePct: 0.0,
      withdrawalFee: 1.0,
      note: 'Zero-fee stablecoin pair',
    },
    USDC: {
      buyMakerFeePct: 0.0,
      sellFeePct: 0.0,
      withdrawalFee: 1.0,
      note: 'Zero-fee stablecoin pair',
    },
  },
  Gate: {
    USDT: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
    PYUSD: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
    USDC: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
  },
  Binance: {
    USDT: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
    PYUSD: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
    USDC: {
      buyMakerFeePct: 0.0,
      sellFeePct: 0.0,
      withdrawalFee: 1.0,
      note: 'Zero-fee USDC promo',
    },
  },
  HTX: {
    USDT: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
    PYUSD: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
    USDC: {
      buyMakerFeePct: 0.1,
      sellFeePct: 0.1,
      withdrawalFee: 1.0,
      note: 'Standard spot tier',
    },
  },
};

export const PRECISION_FACTOR = 10000;

export function round4(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * PRECISION_FACTOR) / PRECISION_FACTOR;
}

export function format4(value: number): string {
  return round4(value).toFixed(4);
}

export function formatSigned4(value: number): string {
  const rounded = round4(value);
  const abs = Math.abs(rounded).toFixed(4);
  if (rounded > 0) return `+${abs}`;
  if (rounded < 0) return `-${abs}`;
  return '0.0000';
}

export function parseNum(raw: string, fallback = 0): number {
  const num = Number.parseFloat(raw.trim());
  return Number.isFinite(num) ? num : fallback;
}

export function step0001(raw: string, deltaUnits: number, minVal = 0): string {
  const current = parseNum(raw, minVal);
  const currentMicro = Math.round((current + Number.EPSILON) * PRECISION_FACTOR);
  const minMicro = Math.round((minVal + Number.EPSILON) * PRECISION_FACTOR);
  const nextMicro = Math.max(minMicro, currentMicro + deltaUnits);
  return (nextMicro / PRECISION_FACTOR).toFixed(4);
}
