/**
 * assets/js/calculator.js
 * Real-time reactive arbitrage calculation engine (vanilla ES6+).
 * Uses integer-scaled arithmetic for 0.0001 stepping and strict 4-decimal formatting.
 */

(function () {
    'use strict';

    const bootstrap = window.ARBITRAGE_BOOTSTRAP || {};
    const feeSchedule = bootstrap.fee_schedule || {};
    const withdrawalNetworks = bootstrap.withdrawal_networks || [
        { id: 'Solana', label: 'Solana', fee: 0.5000 },
        { id: 'XPL Plasma', label: 'XPL Plasma', fee: 0.0500 },
        { id: 'Aptos', label: 'Aptos', fee: 0.0500 },
        { id: 'CELO', label: 'CELO', fee: 0.0500 },
        { id: 'Polygon', label: 'Polygon', fee: 0.0500 },
        { id: 'AVAX-C', label: 'AVAX-C', fee: 0.0500 }
    ];
    const defaults = bootstrap.defaults || {
        currency: 'USDT',
        buy_exchange: 'OKX',
        sell_exchange: 'Binance',
        withdrawal_network: 'Solana',
        invested_amount: '1000.0000',
        buy_price: '1.0000',
        sell_price: '1.0025'
    };

    const PRECISION_FACTOR = 10000;

    function round4(value) {
        if (!Number.isFinite(value)) return 0;
        return Math.round((value + Number.EPSILON) * PRECISION_FACTOR) / PRECISION_FACTOR;
    }

    function format4(value) {
        return round4(value).toFixed(4);
    }

    function formatSigned4(value) {
        const rounded = round4(value);
        const absFormatted = Math.abs(rounded).toFixed(4);
        if (rounded > 0) return `+${absFormatted}`;
        if (rounded < 0) return `-${absFormatted}`;
        return '0.0000';
    }

    function parseNum(raw, fallback = 0) {
        const num = Number.parseFloat(String(raw).trim());
        return Number.isFinite(num) ? num : fallback;
    }

    const overrides = {
        buyFee: false,
        withdrawalFee: false,
        sellFee: false
    };

    const el = {
        currency: document.getElementById('currency'),
        investedAmount: document.getElementById('invested-amount'),
        buyPrice: document.getElementById('buy-price'),
        sellPrice: document.getElementById('sell-price'),
        buyExchange: document.getElementById('buy-exchange'),
        sellExchange: document.getElementById('sell-exchange'),
        withdrawalNetwork: document.getElementById('withdrawal-network'),
        buyFee: document.getElementById('buy-fee'),
        withdrawalFee: document.getElementById('withdrawal-fee'),
        sellFee: document.getElementById('sell-fee'),

        resetBuyFee: document.getElementById('reset-buy-fee'),
        resetWithdrawalFee: document.getElementById('reset-withdrawal-fee'),
        resetSellFee: document.getElementById('reset-sell-fee'),

        buyFeeHint: document.getElementById('buy-fee-hint'),
        withdrawalFeeHint: document.getElementById('withdrawal-fee-hint'),
        sellFeeHint: document.getElementById('sell-fee-hint'),

        routePairLabel: document.getElementById('route-pair-label'),
        routeTypeLabel: document.getElementById('route-type-label'),
        routeHint: document.getElementById('route-hint'),

        swapBtn: document.getElementById('swap-exchanges-btn'),
        resetAllBtn: document.getElementById('reset-all-btn'),

        outGrossUnits: document.getElementById('out-gross-units'),
        outBuyFeeCurrency: document.getElementById('out-buy-fee-currency'),
        outTotalBuyExpense: document.getElementById('out-total-buy-expense'),
        outNetUnits: document.getElementById('out-net-units'),

        outSoldUnits: document.getElementById('out-sold-units'),
        outGrossSellValue: document.getElementById('out-gross-sell-value'),
        outSellFeeCurrency: document.getElementById('out-sell-fee-currency'),
        outNetSellAmount: document.getElementById('out-net-sell-amount'),

        netProfitCard: document.getElementById('net-profit-card'),
        profitStateLabel: document.getElementById('profit-state-label'),
        outNetProfit: document.getElementById('out-net-profit'),
        outNetRoi: document.getElementById('out-net-roi'),
        outBreakevenPrice: document.getElementById('out-breakeven-price'),
        outPriceSpread: document.getElementById('out-price-spread'),
        outSpreadBps: document.getElementById('out-spread-bps'),

        toggleDrawerBtn: document.getElementById('toggle-fee-drawer'),
        toggleDrawerNavBtn: document.getElementById('toggle-fee-drawer-nav'),
        feeDrawer: document.getElementById('fee-drawer'),
        drawerChevron: document.getElementById('drawer-chevron'),
        fetchLiveBtn: document.getElementById('fetch-live-tickers-btn'),
        liveTickerBar: document.getElementById('live-ticker-bar')
    };

    function getScheduleEntry(exchange, currency) {
        if (feeSchedule[exchange] && feeSchedule[exchange][currency]) {
            return feeSchedule[exchange][currency];
        }
        return {
            buy_maker_fee_pct: 0.10,
            sell_fee_pct: 0.10,
            withdrawal_fee: 1.0000,
            note: 'Standard tier'
        };
    }

    function updateUnitLabels(currency) {
        document.querySelectorAll('.unit-label').forEach((node) => {
            node.textContent = currency;
        });
    }

    function getSelectedNetwork() {
        const netId = el.withdrawalNetwork ? el.withdrawalNetwork.value : 'Solana';
        return (
            withdrawalNetworks.find((item) => item.id === netId) || {
                id: 'Solana',
                label: 'Solana',
                fee: 0.5000
            }
        );
    }

    function updateNetworkOptionLabels(currency) {
        if (!el.withdrawalNetwork) return;
        Array.from(el.withdrawalNetwork.options).forEach((option) => {
            const net = withdrawalNetworks.find((item) => item.id === option.value);
            if (net) {
                option.textContent = `${net.label} (${Number(net.fee).toFixed(2)} ${currency})`;
            }
        });
    }

    function applyAutoFees() {
        const currency = el.currency.value;
        const buyEx = el.buyExchange.value;
        const sellEx = el.sellExchange.value;
        const isSameExchange = buyEx === sellEx;

        const buyEntry = getScheduleEntry(buyEx, currency);
        const sellEntry = getScheduleEntry(sellEx, currency);
        const selectedNet = getSelectedNetwork();

        const defaultBuyFee = Number(buyEntry.buy_maker_fee_pct || 0);
        const defaultSellFee = Number(sellEntry.sell_fee_pct || 0);
        const defaultWithdrawalFee = isSameExchange ? 0 : Number(selectedNet.fee || 0);

        if (!overrides.buyFee) {
            el.buyFee.value = format4(defaultBuyFee);
            el.buyFee.classList.remove('is-overridden');
            el.resetBuyFee.classList.add('hidden');
            el.buyFeeHint.classList.remove('is-overridden');
            el.buyFeeHint.textContent = `Auto schedule: ${format4(defaultBuyFee)}% (${buyEntry.note})`;
        } else {
            el.buyFee.classList.add('is-overridden');
            el.resetBuyFee.classList.remove('hidden');
            el.buyFeeHint.classList.add('is-overridden');
            el.buyFeeHint.textContent = `Manual override (default: ${format4(defaultBuyFee)}%)`;
        }

        if (!overrides.withdrawalFee) {
            el.withdrawalFee.value = format4(defaultWithdrawalFee);
            el.withdrawalFee.classList.remove('is-overridden');
            el.resetWithdrawalFee.classList.add('hidden');
            el.withdrawalFeeHint.classList.remove('is-overridden');

            if (isSameExchange) {
                el.withdrawalFeeHint.classList.add('is-same-exchange');
                el.withdrawalFeeHint.textContent = 'Internal / Same Exchange (0 Fee)';
            } else {
                el.withdrawalFeeHint.classList.remove('is-same-exchange');
                el.withdrawalFeeHint.textContent = `Network: ${selectedNet.label} (${format4(defaultWithdrawalFee)} ${currency})`;
            }
        } else {
            el.withdrawalFee.classList.add('is-overridden');
            el.resetWithdrawalFee.classList.remove('hidden');
            el.withdrawalFeeHint.classList.remove('is-same-exchange');
            el.withdrawalFeeHint.classList.add('is-overridden');
            el.withdrawalFeeHint.textContent = isSameExchange
                ? 'Manual override (Same Exchange default: 0.0000)'
                : `Manual override (${selectedNet.label} default: ${format4(defaultWithdrawalFee)} ${currency})`;
        }

        if (!overrides.sellFee) {
            el.sellFee.value = format4(defaultSellFee);
            el.sellFee.classList.remove('is-overridden');
            el.resetSellFee.classList.add('hidden');
            el.sellFeeHint.classList.remove('is-overridden');
            el.sellFeeHint.textContent = `Auto schedule: ${format4(defaultSellFee)}% (${sellEntry.note})`;
        } else {
            el.sellFee.classList.add('is-overridden');
            el.resetSellFee.classList.remove('hidden');
            el.sellFeeHint.classList.add('is-overridden');
            el.sellFeeHint.textContent = `Manual override (default: ${format4(defaultSellFee)}%)`;
        }

        el.routePairLabel.textContent = `${buyEx} → ${sellEx}`;
        if (isSameExchange) {
            el.routeTypeLabel.textContent = 'Internal / Same Exchange (0 Fee)';
            el.routeTypeLabel.className = 'text-profit';
            el.routeHint.textContent = 'No on-chain withdrawal required between identical venues';
        } else {
            el.routeTypeLabel.textContent = 'Cross-Exchange Withdrawal';
            el.routeTypeLabel.className = '';
            el.routeHint.textContent = 'Withdrawal fee deducted from effective units received';
        }
    }

    function calculate() {
        const currency = el.currency.value;
        const invested = Math.max(0, parseNum(el.investedAmount.value, 0));
        const buyPrice = parseNum(el.buyPrice.value, 0);
        const sellPrice = Math.max(0, parseNum(el.sellPrice.value, 0));
        const buyFeePct = Math.max(0, parseNum(el.buyFee.value, 0));
        const withdrawalFee = Math.max(0, parseNum(el.withdrawalFee.value, 0));
        const sellFeePct = Math.max(0, parseNum(el.sellFee.value, 0));

        const grossUnits = buyPrice > 0 ? invested / buyPrice : 0;
        const buyFeeCurrency = invested * (buyFeePct / 100);
        const totalBuyingExpense = invested + buyFeeCurrency;
        const netUnits = buyPrice > 0
            ? (invested / buyPrice) * (1 - buyFeePct / 100) - withdrawalFee
            : 0;

        const effectiveUnitsForSale = Math.max(0, netUnits);
        const grossSellingValue = effectiveUnitsForSale * sellPrice;
        const sellFeeCurrency = grossSellingValue * (sellFeePct / 100);
        const netSellingAmount = grossSellingValue - sellFeeCurrency;

        const netProfit = netSellingAmount - invested;
        const netRoiPct = invested > 0 ? (netProfit / invested) * 100 : 0;

        const sellMultiplier = 1 - sellFeePct / 100;
        const breakEvenSellPrice =
            invested > 0 && effectiveUnitsForSale > 0 && sellMultiplier > 0
                ? invested / (effectiveUnitsForSale * sellMultiplier)
                : null;

        const priceSpread = sellPrice - buyPrice;
        const spreadBps = buyPrice > 0 ? (priceSpread / buyPrice) * 10000 : 0;

        el.outGrossUnits.textContent = `${format4(grossUnits)} ${currency}`;
        el.outBuyFeeCurrency.textContent = `${format4(buyFeeCurrency)} ${currency}`;
        el.outTotalBuyExpense.textContent = `${format4(totalBuyingExpense)} ${currency}`;
        el.outNetUnits.textContent = `${format4(netUnits)} ${currency}`;

        el.outSoldUnits.textContent = `${format4(effectiveUnitsForSale)} ${currency}`;
        el.outGrossSellValue.textContent = `${format4(grossSellingValue)} ${currency}`;
        el.outSellFeeCurrency.textContent = `${format4(sellFeeCurrency)} ${currency}`;
        el.outNetSellAmount.textContent = `${format4(netSellingAmount)} ${currency}`;

        const roundedProfit = round4(netProfit);
        el.outNetProfit.textContent = `${formatSigned4(netProfit)} ${currency}`;
        el.outNetRoi.textContent = `${formatSigned4(netRoiPct)}%`;

        el.netProfitCard.classList.remove('is-profit', 'is-loss');
        el.outNetRoi.classList.remove('text-profit', 'text-loss');

        if (roundedProfit > 0) {
            el.netProfitCard.classList.add('is-profit');
            el.outNetRoi.classList.add('text-profit');
            el.profitStateLabel.textContent = 'Profitable';
        } else if (roundedProfit < 0) {
            el.netProfitCard.classList.add('is-loss');
            el.outNetRoi.classList.add('text-loss');
            el.profitStateLabel.textContent = 'Net Loss';
        } else {
            el.profitStateLabel.textContent = 'Break-Even';
        }

        el.outBreakevenPrice.textContent = breakEvenSellPrice !== null
            ? format4(breakEvenSellPrice)
            : 'N/A';

        el.outPriceSpread.textContent = formatSigned4(priceSpread);
        el.outSpreadBps.textContent = `${spreadBps >= 0 ? '+' : ''}${spreadBps.toFixed(2)} bps gross spread`;
    }

    function stepInputBy0001(inputEl, deltaUnits) {
        const current = parseNum(inputEl.value, 0);
        const minAttr = inputEl.getAttribute('min');
        const minVal = minAttr !== null ? parseNum(minAttr, 0) : 0;

        const currentMicro = Math.round((current + Number.EPSILON) * PRECISION_FACTOR);
        const minMicro = Math.round((minVal + Number.EPSILON) * PRECISION_FACTOR);
        const nextMicro = Math.max(minMicro, currentMicro + deltaUnits);

        inputEl.value = (nextMicro / PRECISION_FACTOR).toFixed(4);

        if (inputEl === el.withdrawalFee) {
            overrides.withdrawalFee = true;
            applyAutoFees();
        }
        calculate();
    }

    function formatInputOnBlur(inputEl, minVal = 0) {
        const val = Math.max(minVal, parseNum(inputEl.value, minVal));
        inputEl.value = format4(val);
        calculate();
    }

    function setDrawerOpen(open) {
        el.feeDrawer.classList.toggle('hidden', !open);
        el.toggleDrawerBtn.setAttribute('aria-expanded', String(open));
        el.toggleDrawerNavBtn.setAttribute('aria-expanded', String(open));
        el.drawerChevron.textContent = open ? 'Collapse' : 'Expand';
    }

    async function fetchLiveTickers() {
        el.fetchLiveBtn.disabled = true;
        el.fetchLiveBtn.textContent = 'Loading Tickers...';
        el.liveTickerBar.classList.remove('hidden');
        el.liveTickerBar.textContent = 'Fetching cached public USDC/USDT reference prices from api/fees.php...';

        try {
            const res = await fetch('api/fees.php?live=1', { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const live = data.live_reference || {};
            const tickers = live.tickers || {};

            const parts = Object.entries(tickers).map(([exchange, price]) => {
                const display = price !== null ? price : 'Unavailable';
                return `<span><strong>${exchange}:</strong> <span class="mono">${display}</span></span>`;
            });
            const cacheNote = live.cache_hit
                ? `Cached (${live.cache_age_seconds}s ago)`
                : 'Fresh fetch (cached 60s)';

            el.liveTickerBar.innerHTML = `<span><strong>USDC/USDT Ref</strong> · ${cacheNote}</span>` + parts.join('');
        } catch (err) {
            el.liveTickerBar.textContent = 'Unable to reach live exchange APIs (offline or outbound cURL disabled). Offline default fee matrix remains active.';
        } finally {
            el.fetchLiveBtn.disabled = false;
            el.fetchLiveBtn.textContent = 'Fetch Live USDC/USDT Reference';
        }
    }

    el.currency.addEventListener('change', () => {
        updateUnitLabels(el.currency.value);
        updateNetworkOptionLabels(el.currency.value);
        applyAutoFees();
        calculate();
    });

    el.buyExchange.addEventListener('change', () => {
        applyAutoFees();
        calculate();
    });

    el.sellExchange.addEventListener('change', () => {
        applyAutoFees();
        calculate();
    });

    if (el.withdrawalNetwork) {
        el.withdrawalNetwork.addEventListener('change', () => {
            overrides.withdrawalFee = false;
            applyAutoFees();
            calculate();
        });
    }

    [el.investedAmount, el.buyPrice, el.sellPrice].forEach((input) => {
        input.addEventListener('input', calculate);
    });

    el.investedAmount.addEventListener('blur', () => formatInputOnBlur(el.investedAmount, 0));
    el.buyPrice.addEventListener('blur', () => formatInputOnBlur(el.buyPrice, 0.0001));
    el.sellPrice.addEventListener('blur', () => formatInputOnBlur(el.sellPrice, 0));

    el.buyFee.addEventListener('input', () => {
        overrides.buyFee = true;
        applyAutoFees();
        calculate();
    });
    el.buyFee.addEventListener('blur', () => formatInputOnBlur(el.buyFee, 0));

    el.withdrawalFee.addEventListener('input', () => {
        overrides.withdrawalFee = true;
        applyAutoFees();
        calculate();
    });
    el.withdrawalFee.addEventListener('blur', () => formatInputOnBlur(el.withdrawalFee, 0));

    el.sellFee.addEventListener('input', () => {
        overrides.sellFee = true;
        applyAutoFees();
        calculate();
    });
    el.sellFee.addEventListener('blur', () => formatInputOnBlur(el.sellFee, 0));

    el.resetBuyFee.addEventListener('click', () => {
        overrides.buyFee = false;
        applyAutoFees();
        calculate();
    });

    el.resetWithdrawalFee.addEventListener('click', () => {
        overrides.withdrawalFee = false;
        applyAutoFees();
        calculate();
    });

    el.resetSellFee.addEventListener('click', () => {
        overrides.sellFee = false;
        applyAutoFees();
        calculate();
    });

    document.querySelectorAll('.stepper-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const delta = Number.parseInt(btn.getAttribute('data-delta') || '0', 10);
            const targetInput = document.getElementById(targetId);
            if (targetInput && delta !== 0) {
                stepInputBy0001(targetInput, delta);
            }
        });
    });

    document.querySelectorAll('.preset-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const amount = btn.getAttribute('data-amount') || '1000.0000';
            el.investedAmount.value = amount;
            calculate();
        });
    });

    el.swapBtn.addEventListener('click', () => {
        const prevBuy = el.buyExchange.value;
        el.buyExchange.value = el.sellExchange.value;
        el.sellExchange.value = prevBuy;
        applyAutoFees();
        calculate();
    });

    el.resetAllBtn.addEventListener('click', () => {
        overrides.buyFee = false;
        overrides.withdrawalFee = false;
        overrides.sellFee = false;

        el.currency.value = defaults.currency;
        el.investedAmount.value = defaults.invested_amount;
        el.buyPrice.value = defaults.buy_price;
        el.sellPrice.value = defaults.sell_price;
        el.buyExchange.value = defaults.buy_exchange;
        el.sellExchange.value = defaults.sell_exchange;
        if (el.withdrawalNetwork) {
            el.withdrawalNetwork.value = defaults.withdrawal_network || 'Solana';
        }

        updateUnitLabels(el.currency.value);
        updateNetworkOptionLabels(el.currency.value);
        applyAutoFees();
        calculate();
    });

    el.toggleDrawerBtn.addEventListener('click', () => {
        const isCurrentlyOpen = el.toggleDrawerBtn.getAttribute('aria-expanded') === 'true';
        setDrawerOpen(!isCurrentlyOpen);
    });

    el.toggleDrawerNavBtn.addEventListener('click', () => {
        const isCurrentlyOpen = el.toggleDrawerBtn.getAttribute('aria-expanded') === 'true';
        setDrawerOpen(!isCurrentlyOpen);
        if (!isCurrentlyOpen) {
            el.toggleDrawerBtn.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    el.fetchLiveBtn.addEventListener('click', fetchLiveTickers);

    updateUnitLabels(el.currency.value);
    updateNetworkOptionLabels(el.currency.value);
    applyAutoFees();
    calculate();
})();
