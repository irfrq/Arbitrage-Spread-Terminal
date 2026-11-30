import { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp, Copy, Check, RotateCcw } from 'lucide-react';
import {
  CURRENCIES,
  CurrencyName,
  DEFAULTS,
  EXCHANGES,
  ExchangeName,
  FEE_SCHEDULE,
  WITHDRAWAL_NETWORKS,
  WithdrawalNetworkId,
  format4,
  formatSigned4,
  parseNum,
  round4,
  step0001,
} from './feeConfig';

import indexPhpRaw from '../php-app/index.php?raw';
import apiFeesPhpRaw from '../php-app/api/fees.php?raw';
import styleCssRaw from '../php-app/assets/css/style.css?raw';
import calculatorJsRaw from '../php-app/assets/js/calculator.js?raw';
import htaccessRaw from '../php-app/.htaccess?raw';

interface SourceFile {
  path: string;
  label: string;
  content: string;
}

const DEPLOY_FILES: SourceFile[] = [
  { path: 'index.php', label: 'index.php', content: indexPhpRaw },
  { path: 'api/fees.php', label: 'api/fees.php', content: apiFeesPhpRaw },
  { path: 'assets/css/style.css', label: 'assets/css/style.css', content: styleCssRaw },
  { path: 'assets/js/calculator.js', label: 'assets/js/calculator.js', content: calculatorJsRaw },
  { path: '.htaccess', label: '.htaccess', content: htaccessRaw },
];

export default function App() {
  const [currency, setCurrency] = useState<CurrencyName>(DEFAULTS.currency);
  const [investedAmount, setInvestedAmount] = useState<string>(DEFAULTS.investedAmount);
  const [buyPrice, setBuyPrice] = useState<string>(DEFAULTS.buyPrice);
  const [sellPrice, setSellPrice] = useState<string>(DEFAULTS.sellPrice);

  const [buyExchange, setBuyExchange] = useState<ExchangeName>(DEFAULTS.buyExchange);
  const [sellExchange, setSellExchange] = useState<ExchangeName>(DEFAULTS.sellExchange);
  const [withdrawalNetwork, setWithdrawalNetwork] = useState<WithdrawalNetworkId>(
    DEFAULTS.withdrawalNetwork
  );

  const [buyFeeOverride, setBuyFeeOverride] = useState<string | null>(null);
  const [withdrawalFeeOverride, setWithdrawalFeeOverride] = useState<string | null>(null);
  const [sellFeeOverride, setSellFeeOverride] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [sourceModalOpen, setSourceModalOpen] = useState<boolean>(false);
  const [activeSourceFile, setActiveSourceFile] = useState<string>('index.php');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const isSameExchange = buyExchange === sellExchange;
  const buySchedule = FEE_SCHEDULE[buyExchange][currency];
  const sellSchedule = FEE_SCHEDULE[sellExchange][currency];
  const selectedNetwork =
    WITHDRAWAL_NETWORKS.find((n) => n.id === withdrawalNetwork) ?? WITHDRAWAL_NETWORKS[0];

  const defaultBuyFee = buySchedule.buyMakerFeePct;
  const defaultWithdrawalFee = isSameExchange ? 0 : selectedNetwork.fee;
  const defaultSellFee = sellSchedule.sellFeePct;

  const buyFeeInput = buyFeeOverride !== null ? buyFeeOverride : format4(defaultBuyFee);
  const withdrawalFeeInput =
    withdrawalFeeOverride !== null ? withdrawalFeeOverride : format4(defaultWithdrawalFee);
  const sellFeeInput = sellFeeOverride !== null ? sellFeeOverride : format4(defaultSellFee);

  const metrics = useMemo(() => {
    const invested = Math.max(0, parseNum(investedAmount, 0));
    const pBuy = parseNum(buyPrice, 0);
    const pSell = Math.max(0, parseNum(sellPrice, 0));
    const fBuyPct = Math.max(0, parseNum(buyFeeInput, 0));
    const wFee = Math.max(0, parseNum(withdrawalFeeInput, 0));
    const fSellPct = Math.max(0, parseNum(sellFeeInput, 0));

    const grossUnits = pBuy > 0 ? invested / pBuy : 0;
    const buyFeeCurrency = invested * (fBuyPct / 100);
    const totalBuyingExpense = invested + buyFeeCurrency;
    const netUnits = pBuy > 0 ? (invested / pBuy) * (1 - fBuyPct / 100) - wFee : 0;

    const effectiveUnitsSold = Math.max(0, netUnits);
    const grossSellingValue = effectiveUnitsSold * pSell;
    const sellFeeCurrency = grossSellingValue * (fSellPct / 100);
    const netSellingAmount = grossSellingValue - sellFeeCurrency;

    const netProfit = netSellingAmount - invested;
    const netRoiPct = invested > 0 ? (netProfit / invested) * 100 : 0;

    const sellMultiplier = 1 - fSellPct / 100;
    const breakEvenSellPrice =
      invested > 0 && effectiveUnitsSold > 0 && sellMultiplier > 0
        ? invested / (effectiveUnitsSold * sellMultiplier)
        : null;

    const priceSpread = pSell - pBuy;
    const spreadBps = pBuy > 0 ? (priceSpread / pBuy) * 10000 : 0;

    return {
      grossUnits,
      buyFeeCurrency,
      totalBuyingExpense,
      netUnits,
      effectiveUnitsSold,
      grossSellingValue,
      sellFeeCurrency,
      netSellingAmount,
      netProfit,
      roundedProfit: round4(netProfit),
      netRoiPct,
      breakEvenSellPrice,
      priceSpread,
      spreadBps,
    };
  }, [investedAmount, buyPrice, sellPrice, buyFeeInput, withdrawalFeeInput, sellFeeInput]);

  function handleSwapExchanges() {
    setBuyExchange(sellExchange);
    setSellExchange(buyExchange);
  }

  function handleResetAll() {
    setCurrency(DEFAULTS.currency);
    setInvestedAmount(DEFAULTS.investedAmount);
    setBuyPrice(DEFAULTS.buyPrice);
    setSellPrice(DEFAULTS.sellPrice);
    setBuyExchange(DEFAULTS.buyExchange);
    setSellExchange(DEFAULTS.sellExchange);
    setWithdrawalNetwork(DEFAULTS.withdrawalNetwork);
    setBuyFeeOverride(null);
    setWithdrawalFeeOverride(null);
    setSellFeeOverride(null);
  }

  async function handleCopyFile(file: SourceFile) {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  const activeFileObj = DEPLOY_FILES.find((f) => f.path === activeSourceFile) ?? DEPLOY_FILES[0];

  const profitTone =
    metrics.roundedProfit > 0
      ? {
          card: 'bg-emerald-500/8 border-emerald-500/35',
          text: 'text-emerald-400',
          label: 'Profitable',
        }
      : metrics.roundedProfit < 0
      ? {
          card: 'bg-red-500/8 border-red-500/35',
          text: 'text-red-400',
          label: 'Net Loss',
        }
      : {
          card: 'bg-[#111827] border-slate-700/50',
          text: 'text-slate-200',
          label: 'Break-Even',
        };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b111e] text-[#f1f5f9]">
      {/* Clean Three-Zone Top Bar */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 bg-[#111827] border-b border-slate-400/15">
        <a
          href="#trade-setup"
          className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          Arbitrage Spread Terminal
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          <a
            href="#trade-setup"
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Trade Setup
          </a>
          <a
            href="#execution-sides"
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Execution
          </a>
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Fee Schedule
          </button>
          <button
            type="button"
            onClick={() => setSourceModalOpen(true)}
            className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Apache PHP Files
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-4 py-2 text-xs font-semibold text-slate-100 bg-[#162032] border border-slate-400/25 rounded-lg hover:bg-slate-800 hover:border-slate-400/45 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset All</span>
          </button>
        </div>
      </header>

      <main className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        {/* Global Trade Setup Bar */}
        <section
          id="trade-setup"
          className="bg-[#111827] border border-slate-400/15 rounded-xl p-5 sm:p-6"
          aria-labelledby="setup-heading"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 mb-5 border-b border-slate-400/15">
            <div>
              <h1 id="setup-heading" className="text-xl font-bold tracking-tight text-slate-100">
                Global Trade Setup
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Configure settlement asset, capital allocation, and 4-decimal execution prices.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2" aria-label="Capital Presets">
              <span className="text-xs text-slate-500 mr-1">Capital Presets</span>
              {['100.0000', '1000.0000', '5000.0000', '10000.0000'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setInvestedAmount(preset)}
                  className="px-2.5 py-1.5 text-xs font-mono font-medium text-slate-300 bg-[#0d1526] border border-slate-400/15 rounded-md hover:text-slate-100 hover:border-blue-500 transition-colors cursor-pointer"
                >
                  {Number(preset).toLocaleString('en-US')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Currency */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="currency-select" className="text-[13px] font-semibold text-slate-400">
                Currency
              </label>
              <select
                id="currency-select"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyName)}
                className="h-11 px-3.5 bg-[#0d1526] text-slate-100 border border-slate-400/25 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Invested Amount */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="invested-amount" className="text-[13px] font-semibold text-slate-400">
                Invested Amount ({currency})
              </label>
              <input
                id="invested-amount"
                type="number"
                min="0"
                step="0.0001"
                inputMode="decimal"
                value={investedAmount}
                onChange={(e) => setInvestedAmount(e.target.value)}
                onBlur={() => setInvestedAmount(format4(Math.max(0, parseNum(investedAmount, 0))))}
                className="h-11 px-3.5 bg-[#0d1526] text-slate-100 border border-slate-400/25 rounded-lg text-sm font-mono tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Buy Price with 0.0001 Steppers */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="buy-price" className="text-[13px] font-semibold text-slate-400">
                Buy Price
              </label>
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => setBuyPrice(step0001(buyPrice, -1, 0.0001))}
                  aria-label="Decrease Buy Price by 0.0001"
                  title="-0.0001"
                  className="w-11 h-11 shrink-0 flex items-center justify-center bg-[#162032] text-slate-100 border border-slate-400/25 rounded-l-lg font-mono text-base font-semibold hover:bg-slate-800 hover:border-blue-500 active:bg-blue-600 transition-colors cursor-pointer"
                >
                  −
                </button>
                <input
                  id="buy-price"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  inputMode="decimal"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  onBlur={() => setBuyPrice(format4(Math.max(0.0001, parseNum(buyPrice, 0.0001))))}
                  className="no-spin w-full min-w-0 h-11 px-2 text-center bg-[#0d1526] text-slate-100 border-y border-slate-400/25 text-sm font-mono tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setBuyPrice(step0001(buyPrice, 1, 0.0001))}
                  aria-label="Increase Buy Price by 0.0001"
                  title="+0.0001"
                  className="w-11 h-11 shrink-0 flex items-center justify-center bg-[#162032] text-slate-100 border border-slate-400/25 rounded-r-lg font-mono text-base font-semibold hover:bg-slate-800 hover:border-blue-500 active:bg-blue-600 transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Sell Price with 0.0001 Steppers */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sell-price" className="text-[13px] font-semibold text-slate-400">
                Sell Price
              </label>
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => setSellPrice(step0001(sellPrice, -1, 0))}
                  aria-label="Decrease Sell Price by 0.0001"
                  title="-0.0001"
                  className="w-11 h-11 shrink-0 flex items-center justify-center bg-[#162032] text-slate-100 border border-slate-400/25 rounded-l-lg font-mono text-base font-semibold hover:bg-slate-800 hover:border-blue-500 active:bg-blue-600 transition-colors cursor-pointer"
                >
                  −
                </button>
                <input
                  id="sell-price"
                  type="number"
                  min="0"
                  step="0.0001"
                  inputMode="decimal"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  onBlur={() => setSellPrice(format4(Math.max(0, parseNum(sellPrice, 0))))}
                  className="no-spin w-full min-w-0 h-11 px-2 text-center bg-[#0d1526] text-slate-100 border-y border-slate-400/25 text-sm font-mono tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setSellPrice(step0001(sellPrice, 1, 0))}
                  aria-label="Increase Sell Price by 0.0001"
                  title="+0.0001"
                  className="w-11 h-11 shrink-0 flex items-center justify-center bg-[#162032] text-slate-100 border border-slate-400/25 rounded-r-lg font-mono text-base font-semibold hover:bg-slate-800 hover:border-blue-500 active:bg-blue-600 transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Prominent Net Profit & ROI Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Profit Summary">
          <div className={`border rounded-xl p-5 flex flex-col gap-1.5 ${profitTone.card}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-slate-300">Net Profit</span>
              <span className={`text-xs font-bold ${profitTone.text}`}>{profitTone.label}</span>
            </div>
            <div className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${profitTone.text}`}>
              {formatSigned4(metrics.netProfit)} {currency}
            </div>
            <div className="text-xs text-slate-500">Settled in {currency}</div>
          </div>

          <div className="bg-[#111827] border border-slate-400/15 rounded-xl p-5 flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-slate-400">Net ROI</span>
            <div className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${profitTone.text}`}>
              {formatSigned4(metrics.netRoiPct)}%
            </div>
            <div className="text-xs text-slate-500">Return on invested capital</div>
          </div>

          <div className="bg-[#111827] border border-slate-400/15 rounded-xl p-5 flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-slate-400">Break-Even Sell Price</span>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-100">
              {metrics.breakEvenSellPrice !== null ? format4(metrics.breakEvenSellPrice) : 'N/A'}
            </div>
            <div className="text-xs text-slate-500">Minimum price for 0.0000 profit</div>
          </div>

          <div className="bg-[#111827] border border-slate-400/15 rounded-xl p-5 flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-slate-400">Quoted Spread</span>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-100">
              {formatSigned4(metrics.priceSpread)}
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {metrics.spreadBps >= 0 ? '+' : ''}
              {metrics.spreadBps.toFixed(2)} bps gross spread
            </div>
          </div>
        </section>

        {/* Two-Column Trading Terminal Layout (Buy Side vs. Sell Side) */}
        <section
          id="execution-sides"
          className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-4 items-stretch"
          aria-label="Buy and Sell Exchange Execution"
        >
          {/* Buy Side */}
          <div className="bg-[#111827] border border-slate-400/15 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-slate-400/15">
                <div>
                  <h2 className="text-[17px] leading-[1.4] font-bold text-slate-100">Buy Side</h2>
                  <p className="text-[13px] leading-[1.4] text-slate-400 mt-0.5">
                    Entry leg, maker fee, and network withdrawal
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Entry Leg</span>
              </div>

              {/* Buying Exchange */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <label
                  htmlFor="buy-exchange"
                  className="text-[13px] leading-5 min-h-[20px] flex items-center font-semibold text-slate-400"
                >
                  Buying Exchange
                </label>
                <select
                  id="buy-exchange"
                  value={buyExchange}
                  onChange={(e) => setBuyExchange(e.target.value as ExchangeName)}
                  className="h-11 px-3.5 bg-[#0d1526] text-slate-100 border border-slate-400/25 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {EXCHANGES.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
              </div>

              {/* Buying Maker Fee (%) */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2 min-h-[20px]">
                  <label htmlFor="buy-fee" className="text-[13px] leading-5 font-semibold text-slate-400">
                    Buying Maker Fee (%)
                  </label>
                  {buyFeeOverride !== null && (
                    <button
                      type="button"
                      onClick={() => setBuyFeeOverride(null)}
                      className="text-xs leading-5 font-semibold text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Reset to Default
                    </button>
                  )}
                </div>
                <input
                  id="buy-fee"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  inputMode="decimal"
                  value={buyFeeInput}
                  onChange={(e) => setBuyFeeOverride(e.target.value)}
                  onBlur={() => {
                    if (buyFeeOverride !== null) {
                      setBuyFeeOverride(format4(Math.max(0, parseNum(buyFeeOverride, 0))));
                    }
                  }}
                  className={`h-11 px-3.5 bg-[#0d1526] text-slate-100 border rounded-lg text-sm font-mono tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    buyFeeOverride !== null ? 'border-amber-500/60' : 'border-slate-400/25'
                  }`}
                />
                <div
                  className={`text-xs leading-[18px] min-h-[18px] truncate ${
                    buyFeeOverride !== null ? 'text-amber-400' : 'text-slate-500'
                  }`}
                >
                  {buyFeeOverride !== null
                    ? `Manual override (default: ${format4(defaultBuyFee)}%)`
                    : `Auto schedule: ${format4(defaultBuyFee)}% (${buySchedule.note})`}
                </div>
              </div>

              {/* Withdrawal Network + Withdrawal Fee (Aligned Dual Row) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-h-[20px]">
                    <label
                      htmlFor="withdrawal-network"
                      className="text-[13px] leading-5 font-semibold text-slate-400"
                    >
                      Withdrawal Network
                    </label>
                  </div>
                  <select
                    id="withdrawal-network"
                    value={withdrawalNetwork}
                    onChange={(e) => {
                      setWithdrawalNetwork(e.target.value as WithdrawalNetworkId);
                      setWithdrawalFeeOverride(null);
                    }}
                    className="h-11 px-2.5 bg-[#0d1526] text-slate-100 border border-slate-400/25 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {WITHDRAWAL_NETWORKS.map((net) => (
                      <option key={net.id} value={net.id}>
                        {net.label} ({net.fee.toFixed(2)} {currency})
                      </option>
                    ))}
                  </select>
                  <div className="text-xs leading-[18px] min-h-[18px] text-slate-500 truncate">
                    Chain for cross-exchange leg
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-h-[20px]">
                    <label
                      htmlFor="withdrawal-fee"
                      className="text-[13px] leading-5 font-semibold text-slate-400 truncate"
                    >
                      Withdrawal Fee ({currency})
                    </label>
                    {withdrawalFeeOverride !== null && (
                      <button
                        type="button"
                        onClick={() => setWithdrawalFeeOverride(null)}
                        className="text-xs leading-5 font-semibold text-blue-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Reset to Default
                      </button>
                    )}
                  </div>
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => setWithdrawalFeeOverride(step0001(withdrawalFeeInput, -1, 0))}
                      aria-label="Decrease Withdrawal Fee by 0.0001"
                      title="-0.0001"
                      className="w-9 h-11 shrink-0 flex items-center justify-center bg-[#162032] text-slate-100 border border-slate-400/25 rounded-l-lg font-mono text-base font-semibold hover:bg-slate-800 hover:border-blue-500 active:bg-blue-600 transition-colors cursor-pointer"
                    >
                      −
                    </button>
                    <input
                      id="withdrawal-fee"
                      type="number"
                      min="0"
                      step="0.0001"
                      inputMode="decimal"
                      value={withdrawalFeeInput}
                      onChange={(e) => setWithdrawalFeeOverride(e.target.value)}
                      onBlur={() => {
                        if (withdrawalFeeOverride !== null) {
                          setWithdrawalFeeOverride(
                            format4(Math.max(0, parseNum(withdrawalFeeOverride, 0)))
                          );
                        }
                      }}
                      className={`no-spin w-full min-w-0 h-11 px-1.5 text-center bg-[#0d1526] text-slate-100 border-y text-sm font-mono tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        withdrawalFeeOverride !== null ? 'border-amber-500/60' : 'border-slate-400/25'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setWithdrawalFeeOverride(step0001(withdrawalFeeInput, 1, 0))}
                      aria-label="Increase Withdrawal Fee by 0.0001"
                      title="+0.0001"
                      className="w-9 h-11 shrink-0 flex items-center justify-center bg-[#162032] text-slate-100 border border-slate-400/25 rounded-r-lg font-mono text-base font-semibold hover:bg-slate-800 hover:border-blue-500 active:bg-blue-600 transition-colors cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <div
                    className={`text-xs leading-[18px] min-h-[18px] truncate ${
                      withdrawalFeeOverride !== null
                        ? 'text-amber-400'
                        : isSameExchange
                        ? 'text-emerald-400 font-medium'
                        : 'text-slate-500'
                    }`}
                  >
                    {withdrawalFeeOverride !== null
                      ? isSameExchange
                        ? 'Manual override (Same Exchange: 0.0000)'
                        : `Manual override (${selectedNetwork.label}: ${format4(defaultWithdrawalFee)} ${currency})`
                      : isSameExchange
                      ? 'Internal / Same Exchange (0 Fee)'
                      : `Network: ${selectedNetwork.label} (${format4(defaultWithdrawalFee)} ${currency})`}
                  </div>
                </div>
              </div>
            </div>

            {/* Buying Expense Breakdown */}
            <div className="pt-4 border-t border-slate-400/15">
              <h3 className="text-[13px] leading-[1.4] font-bold text-slate-400 mb-3">
                Buying Expense Breakdown
              </h3>
              <dl className="flex flex-col gap-2 text-sm leading-[1.4]">
                <div className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-slate-400">Gross Units Bought</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                    {format4(metrics.grossUnits)} {currency}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-slate-400">Buying Fee ({currency})</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                    {format4(metrics.buyFeeCurrency)} {currency}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-slate-400">Total Buying Expense</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                    {format4(metrics.totalBuyingExpense)} {currency}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 pt-2.5 mt-1 border-t border-dashed border-slate-400/25">
                  <dt className="text-slate-100 font-semibold">Effective Net Units Received</dt>
                  <dd className="font-mono tabular-nums font-bold text-slate-100 whitespace-nowrap">
                    {format4(metrics.netUnits)} {currency}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Center Swap Exchanges Control */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={handleSwapExchanges}
              aria-label="Swap Buying and Selling Exchanges"
              title="Swap Buying & Selling Exchanges"
              className="w-full lg:w-14 min-h-11 lg:min-h-[76px] px-4 lg:px-0 flex lg:flex-col items-center justify-center gap-1.5 bg-[#162032] text-slate-100 border border-slate-400/25 rounded-lg hover:bg-slate-800 hover:border-blue-500 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
              <span className="text-[11px] font-semibold text-slate-300">Swap</span>
            </button>
          </div>

          {/* Sell Side */}
          <div className="bg-[#111827] border border-slate-400/15 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-slate-400/15">
                <div>
                  <h2 className="text-[17px] leading-[1.4] font-bold text-slate-100">Sell Side</h2>
                  <p className="text-[13px] leading-[1.4] text-slate-400 mt-0.5">
                    Exit leg, selling fee, and net settlement
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Exit Leg</span>
              </div>

              {/* Selling Exchange */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <label
                  htmlFor="sell-exchange"
                  className="text-[13px] leading-5 min-h-[20px] flex items-center font-semibold text-slate-400"
                >
                  Selling Exchange
                </label>
                <select
                  id="sell-exchange"
                  value={sellExchange}
                  onChange={(e) => setSellExchange(e.target.value as ExchangeName)}
                  className="h-11 px-3.5 bg-[#0d1526] text-slate-100 border border-slate-400/25 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {EXCHANGES.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
              </div>

              {/* Selling Fee (%) */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2 min-h-[20px]">
                  <label htmlFor="sell-fee" className="text-[13px] leading-5 font-semibold text-slate-400">
                    Selling Fee (%)
                  </label>
                  {sellFeeOverride !== null && (
                    <button
                      type="button"
                      onClick={() => setSellFeeOverride(null)}
                      className="text-xs leading-5 font-semibold text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Reset to Default
                    </button>
                  )}
                </div>
                <input
                  id="sell-fee"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  inputMode="decimal"
                  value={sellFeeInput}
                  onChange={(e) => setSellFeeOverride(e.target.value)}
                  onBlur={() => {
                    if (sellFeeOverride !== null) {
                      setSellFeeOverride(format4(Math.max(0, parseNum(sellFeeOverride, 0))));
                    }
                  }}
                  className={`h-11 px-3.5 bg-[#0d1526] text-slate-100 border rounded-lg text-sm font-mono tabular-nums font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    sellFeeOverride !== null ? 'border-amber-500/60' : 'border-slate-400/25'
                  }`}
                />
                <div
                  className={`text-xs leading-[18px] min-h-[18px] truncate ${
                    sellFeeOverride !== null ? 'text-amber-400' : 'text-slate-500'
                  }`}
                >
                  {sellFeeOverride !== null
                    ? `Manual override (default: ${format4(defaultSellFee)}%)`
                    : `Auto schedule: ${format4(defaultSellFee)}% (${sellSchedule.note})`}
                </div>
              </div>

              {/* Transfer Route Readout */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2 min-h-[20px]">
                  <span className="text-[13px] leading-5 font-semibold text-slate-400">Transfer Route</span>
                </div>
                <div className="h-11 px-3.5 bg-[#0d1526] border border-slate-400/15 rounded-lg flex items-center gap-2 text-sm font-medium overflow-hidden whitespace-nowrap">
                  <span className="text-slate-100">
                    {buyExchange} → {sellExchange}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className={isSameExchange ? 'text-emerald-400' : 'text-slate-300'}>
                    {isSameExchange ? 'Internal / Same Exchange (0 Fee)' : 'Cross-Exchange Withdrawal'}
                  </span>
                </div>
                <div className="text-xs leading-[18px] min-h-[18px] text-slate-500 truncate">
                  {isSameExchange
                    ? 'No on-chain withdrawal required between identical venues'
                    : 'Withdrawal fee deducted from effective units received'}
                </div>
              </div>
            </div>

            {/* Selling Amount Breakdown */}
            <div className="pt-4 border-t border-slate-400/15">
              <h3 className="text-[13px] leading-[1.4] font-bold text-slate-400 mb-3">
                Selling Amount Breakdown
              </h3>
              <dl className="flex flex-col gap-2 text-sm leading-[1.4]">
                <div className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-slate-400">Net Units Sold</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                    {format4(metrics.effectiveUnitsSold)} {currency}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-slate-400">Gross Selling Value</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                    {format4(metrics.grossSellingValue)} {currency}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-slate-400">Selling Fee ({currency})</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                    {format4(metrics.sellFeeCurrency)} {currency}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 pt-2.5 mt-1 border-t border-dashed border-slate-400/25">
                  <dt className="text-slate-100 font-semibold">Net Selling Amount</dt>
                  <dd className="font-mono tabular-nums font-bold text-slate-100 whitespace-nowrap">
                    {format4(metrics.netSellingAmount)} {currency}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Collapsible Fee Schedule Reference Drawer */}
        <section className="bg-[#111827] border border-slate-400/15 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <span className="text-[15px] font-bold text-slate-100">
              Fee Schedule Reference Matrix
            </span>
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-blue-400">
              <span>{drawerOpen ? 'Collapse' : 'Expand'}</span>
              {drawerOpen ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
          </button>

          {drawerOpen && (
            <div className="px-6 pb-6 pt-3 border-t border-slate-400/15">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <p className="text-[13px] text-slate-400">
                  Canonical fee matrix synchronized with <code className="font-mono text-slate-200">api/fees.php</code>. Zero-fee pairs automatically populate as <code className="font-mono text-slate-200">0.0000%</code>.
                </p>
                <button
                  type="button"
                  onClick={() => setSourceModalOpen(true)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-100 bg-[#162032] border border-slate-400/25 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Inspect Apache PHP Source
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#0d1526] text-slate-400">
                      <th className="py-2.5 px-3 text-left font-semibold border-b border-slate-400/15">
                        Exchange
                      </th>
                      <th className="py-2.5 px-3 text-left font-semibold border-b border-slate-400/15">
                        Currency
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold border-b border-slate-400/15">
                        Buy Maker Fee
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold border-b border-slate-400/15">
                        Sell Fee
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold border-b border-slate-400/15">
                        Withdrawal Fee
                      </th>
                      <th className="py-2.5 px-3 text-left font-semibold border-b border-slate-400/15">
                        Schedule Note
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {EXCHANGES.flatMap((ex) =>
                      CURRENCIES.map((curr) => {
                        const row = FEE_SCHEDULE[ex][curr];
                        return (
                          <tr
                            key={`${ex}-${curr}`}
                            className="border-b border-slate-400/10 hover:bg-white/[0.02]"
                          >
                            <td className="py-2.5 px-3 font-semibold text-slate-100">{ex}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-200">{curr}</td>
                            <td
                              className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                                row.buyMakerFeePct === 0
                                  ? 'text-emerald-400 font-bold'
                                  : 'text-slate-200'
                              }`}
                            >
                              {format4(row.buyMakerFeePct)}%
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                                row.sellFeePct === 0
                                  ? 'text-emerald-400 font-bold'
                                  : 'text-slate-200'
                              }`}
                            >
                              {format4(row.sellFeePct)}%
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                              {format4(row.withdrawalFee)} {curr}
                            </td>
                            <td className="py-2.5 px-3 text-slate-400">{row.note}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Static Hosting Source Viewer Modal */}
      {sourceModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="source-modal-title"
        >
          <div className="w-full max-w-4xl max-h-[88vh] bg-[#111827] border border-slate-400/25 rounded-xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-400/15 flex items-center justify-between gap-4">
              <div>
                <h2 id="source-modal-title" className="text-base font-bold text-slate-100">
                  Apache &amp; WAMP PHP Source Bundle
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Zero-dependency PHP 8.0+ files ready for WAMP localhost and Apache public_html hosting.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSourceModalOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#162032] border border-slate-400/25 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="px-5 py-2.5 bg-[#0d1526] border-b border-slate-400/15 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {DEPLOY_FILES.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setActiveSourceFile(f.path)}
                    className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                      activeSourceFile === f.path
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => handleCopyFile(activeFileObj)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-100 bg-[#162032] border border-slate-400/25 rounded-md hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedPath === activeFileObj.path ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy {activeFileObj.label}</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex-1 overflow-auto p-5 bg-[#0b111e]">
              <pre className="text-xs font-mono text-slate-200 leading-relaxed whitespace-pre">
                <code>{activeFileObj.content}</code>
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
