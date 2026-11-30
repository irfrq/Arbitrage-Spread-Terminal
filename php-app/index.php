<?php
/**
 * index.php
 * Arbitrage Spread Terminal — Main UI & Backend Configuration Bootstrap
 * Zero-dependency PHP 8.0+ application for standard Apache hosting.
 */

declare(strict_types=1);

define('ARB_BOOTSTRAP_ONLY', true);
require_once __DIR__ . '/api/fees.php';

$config = getBaseFeeConfiguration();
$exchanges = $config['exchanges'];
$currencies = $config['currencies'];
$defaults = $config['defaults'];
$feeSchedule = $config['fee_schedule'];

$initialCurrency = $defaults['currency'];
$initialBuyExchange = $defaults['buy_exchange'];
$initialSellExchange = $defaults['sell_exchange'];

$initialBuyFee = $feeSchedule[$initialBuyExchange][$initialCurrency]['buy_maker_fee_pct'] ?? 0.10;
$initialSellFee = $feeSchedule[$initialSellExchange][$initialCurrency]['sell_fee_pct'] ?? 0.10;
$initialWithdrawalFee = ($initialBuyExchange === $initialSellExchange)
    ? 0.0000
    : ($feeSchedule[$initialBuyExchange][$initialCurrency]['withdrawal_fee'] ?? 1.0000);

$bootstrapJson = json_encode(
    $config,
    JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES
);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Arbitrage Spread Terminal — Cross-Exchange Spot Calculator</title>
    <meta name="description" content="Real-time cross-exchange stablecoin and spot arbitrage calculator with 4-decimal precision, auto fee schedules, and break-even analysis.">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
    <div class="app-shell">
        <!-- Clean Three-Zone Top Bar -->
        <header class="top-bar">
            <a href="index.php" class="brand-wordmark">Arbitrage Spread Terminal</a>

            <nav class="top-nav" aria-label="Primary Navigation">
                <a href="#trade-setup" class="nav-link">Trade Setup</a>
                <a href="#execution-sides" class="nav-link">Execution</a>
                <a href="#profit-summary" class="nav-link">Net P&amp;L</a>
                <button type="button" id="toggle-fee-drawer-nav" class="nav-link nav-link-btn" aria-expanded="false" aria-controls="fee-drawer">
                    Fee Schedule
                </button>
            </nav>

            <div class="top-actions">
                <button type="button" id="reset-all-btn" class="btn-secondary">Reset All</button>
            </div>
        </header>

        <main class="main-container">
            <!-- Global Trade Setup Bar -->
            <section id="trade-setup" class="panel setup-panel" aria-labelledby="setup-heading">
                <div class="panel-header">
                    <div>
                        <h1 id="setup-heading" class="panel-title">Global Trade Setup</h1>
                        <p class="panel-subtitle">Configure settlement asset, capital allocation, and 4-decimal execution prices.</p>
                    </div>
                    <div class="preset-group" aria-label="Quick Capital Presets">
                        <span class="preset-label">Capital Presets</span>
                        <button type="button" class="preset-btn" data-amount="100.0000">100</button>
                        <button type="button" class="preset-btn" data-amount="1000.0000">1,000</button>
                        <button type="button" class="preset-btn" data-amount="5000.0000">5,000</button>
                        <button type="button" class="preset-btn" data-amount="10000.0000">10,000</button>
                    </div>
                </div>

                <div class="setup-grid">
                    <!-- Currency Dropdown -->
                    <div class="field-group">
                        <label for="currency" class="field-label">Currency</label>
                        <select id="currency" name="currency" class="field-select">
                            <?php foreach ($currencies as $curr): ?>
                                <option value="<?= htmlspecialchars($curr, ENT_QUOTES, 'UTF-8') ?>"<?= $curr === $initialCurrency ? ' selected' : '' ?>>
                                    <?= htmlspecialchars($curr, ENT_QUOTES, 'UTF-8') ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>

                    <!-- Invested Amount -->
                    <div class="field-group">
                        <label for="invested-amount" class="field-label">
                            Invested Amount (<span class="unit-label"><?= htmlspecialchars($initialCurrency, ENT_QUOTES, 'UTF-8') ?></span>)
                        </label>
                        <input
                            type="number"
                            id="invested-amount"
                            name="invested_amount"
                            class="field-input mono"
                            value="<?= htmlspecialchars($defaults['invested_amount'], ENT_QUOTES, 'UTF-8') ?>"
                            min="0"
                            step="0.0001"
                            inputmode="decimal"
                        >
                    </div>

                    <!-- Buy Price with 0.0001 Micro-Steppers -->
                    <div class="field-group">
                        <label for="buy-price" class="field-label">Buy Price</label>
                        <div class="stepper-control">
                            <button
                                type="button"
                                class="stepper-btn"
                                data-target="buy-price"
                                data-delta="-1"
                                aria-label="Decrease Buy Price by 0.0001"
                                title="-0.0001"
                            >−</button>
                            <input
                                type="number"
                                id="buy-price"
                                name="buy_price"
                                class="field-input mono stepper-input"
                                value="<?= htmlspecialchars($defaults['buy_price'], ENT_QUOTES, 'UTF-8') ?>"
                                min="0.0001"
                                step="0.0001"
                                inputmode="decimal"
                            >
                            <button
                                type="button"
                                class="stepper-btn"
                                data-target="buy-price"
                                data-delta="1"
                                aria-label="Increase Buy Price by 0.0001"
                                title="+0.0001"
                            >+</button>
                        </div>
                    </div>

                    <!-- Sell Price with 0.0001 Micro-Steppers -->
                    <div class="field-group">
                        <label for="sell-price" class="field-label">Sell Price</label>
                        <div class="stepper-control">
                            <button
                                type="button"
                                class="stepper-btn"
                                data-target="sell-price"
                                data-delta="-1"
                                aria-label="Decrease Sell Price by 0.0001"
                                title="-0.0001"
                            >−</button>
                            <input
                                type="number"
                                id="sell-price"
                                name="sell_price"
                                class="field-input mono stepper-input"
                                value="<?= htmlspecialchars($defaults['sell_price'], ENT_QUOTES, 'UTF-8') ?>"
                                min="0"
                                step="0.0001"
                                inputmode="decimal"
                            >
                            <button
                                type="button"
                                class="stepper-btn"
                                data-target="sell-price"
                                data-delta="1"
                                aria-label="Increase Sell Price by 0.0001"
                                title="+0.0001"
                            >+</button>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Prominent Net Profit & ROI Summary Strip -->
            <section id="profit-summary" class="summary-strip" aria-label="Arbitrage Profit Summary">
                <div class="summary-card summary-primary" id="net-profit-card">
                    <div class="summary-meta">
                        <span class="summary-label">Net Profit</span>
                        <span class="summary-state" id="profit-state-label">Profitable</span>
                    </div>
                    <div class="summary-value mono" id="out-net-profit">+0.0000</div>
                    <div class="summary-footnote">
                        Settled in <span class="unit-label"><?= htmlspecialchars($initialCurrency, ENT_QUOTES, 'UTF-8') ?></span>
                    </div>
                </div>

                <div class="summary-card">
                    <div class="summary-meta">
                        <span class="summary-label">Net ROI</span>
                    </div>
                    <div class="summary-value mono" id="out-net-roi">+0.0000%</div>
                    <div class="summary-footnote">Return on invested capital</div>
                </div>

                <div class="summary-card">
                    <div class="summary-meta">
                        <span class="summary-label">Break-Even Sell Price</span>
                    </div>
                    <div class="summary-value mono" id="out-breakeven-price">0.0000</div>
                    <div class="summary-footnote">Minimum price for 0.0000 profit</div>
                </div>

                <div class="summary-card">
                    <div class="summary-meta">
                        <span class="summary-label">Quoted Spread</span>
                    </div>
                    <div class="summary-value mono" id="out-price-spread">+0.0000</div>
                    <div class="summary-footnote" id="out-spread-bps">0.00 bps gross spread</div>
                </div>
            </section>

            <!-- Two-Column Trading Terminal (Buy Side vs. Sell Side) -->
            <section id="execution-sides" class="terminal-columns" aria-label="Buy and Sell Exchange Execution">
                <!-- Buy Side Column -->
                <div class="panel side-panel">
                    <div class="side-header">
                        <div>
                            <h2 class="side-title">Buy Side</h2>
                            <p class="side-subtitle">Entry leg, maker fee, and network withdrawal</p>
                        </div>
                        <span class="side-role">Entry Leg</span>
                    </div>

                    <div class="side-controls">
                        <div class="field-group">
                            <label for="buy-exchange" class="field-label">Buying Exchange</label>
                            <select id="buy-exchange" name="buy_exchange" class="field-select">
                                <?php foreach ($exchanges as $ex): ?>
                                    <option value="<?= htmlspecialchars($ex, ENT_QUOTES, 'UTF-8') ?>"<?= $ex === $initialBuyExchange ? ' selected' : '' ?>>
                                        <?= htmlspecialchars($ex, ENT_QUOTES, 'UTF-8') ?>
                                    </option>
                                <?php endforeach; ?>
                            </select>
                        </div>

                        <div class="field-group">
                            <div class="label-row">
                                <label for="buy-fee" class="field-label">Buying Maker Fee (%)</label>
                                <button type="button" id="reset-buy-fee" class="reset-inline-btn hidden">Reset to Default</button>
                            </div>
                            <input
                                type="number"
                                id="buy-fee"
                                name="buy_fee"
                                class="field-input mono"
                                value="<?= number_format((float) $initialBuyFee, 4, '.', '') ?>"
                                min="0"
                                max="100"
                                step="0.01"
                                inputmode="decimal"
                            >
                            <div class="field-hint" id="buy-fee-hint">Auto schedule: <?= number_format((float) $initialBuyFee, 2) ?>%</div>
                        </div>

                        <div class="field-group">
                            <div class="label-row">
                                <label for="withdrawal-fee" class="field-label">
                                    Withdrawal Fee (<span class="unit-label"><?= htmlspecialchars($initialCurrency, ENT_QUOTES, 'UTF-8') ?></span>)
                                </label>
                                <button type="button" id="reset-withdrawal-fee" class="reset-inline-btn hidden">Reset to Default</button>
                            </div>
                            <div class="stepper-control">
                                <button
                                    type="button"
                                    class="stepper-btn"
                                    data-target="withdrawal-fee"
                                    data-delta="-1"
                                    aria-label="Decrease Withdrawal Fee by 0.0001"
                                    title="-0.0001"
                                >−</button>
                                <input
                                    type="number"
                                    id="withdrawal-fee"
                                    name="withdrawal_fee"
                                    class="field-input mono stepper-input"
                                    value="<?= number_format((float) $initialWithdrawalFee, 4, '.', '') ?>"
                                    min="0"
                                    step="0.0001"
                                    inputmode="decimal"
                                >
                                <button
                                    type="button"
                                    class="stepper-btn"
                                    data-target="withdrawal-fee"
                                    data-delta="1"
                                    aria-label="Increase Withdrawal Fee by 0.0001"
                                    title="+0.0001"
                                >+</button>
                            </div>
                            <div class="field-hint" id="withdrawal-fee-hint">Standard network transfer</div>
                        </div>
                    </div>

                    <div class="ledger-block">
                        <h3 class="ledger-heading">Buying Expense Breakdown</h3>
                        <dl class="ledger-list">
                            <div class="ledger-row">
                                <dt>Gross Units Bought</dt>
                                <dd class="mono" id="out-gross-units">0.0000</dd>
                            </div>
                            <div class="ledger-row">
                                <dt>Buying Fee (<span class="unit-label"><?= htmlspecialchars($initialCurrency, ENT_QUOTES, 'UTF-8') ?></span>)</dt>
                                <dd class="mono" id="out-buy-fee-currency">0.0000</dd>
                            </div>
                            <div class="ledger-row">
                                <dt>Total Buying Expense</dt>
                                <dd class="mono" id="out-total-buy-expense">0.0000</dd>
                            </div>
                            <div class="ledger-row ledger-row-emphasis">
                                <dt>Effective Net Units Received</dt>
                                <dd class="mono" id="out-net-units">0.0000</dd>
                            </div>
                        </dl>
                    </div>
                </div>

                <!-- Center Swap Control -->
                <div class="swap-column">
                    <button
                        type="button"
                        id="swap-exchanges-btn"
                        class="swap-btn"
                        aria-label="Swap Buying and Selling Exchanges"
                        title="Swap Buying & Selling Exchanges"
                    >
                        <span class="swap-icon" aria-hidden="true">⇄</span>
                        <span class="swap-text">Swap</span>
                    </button>
                </div>

                <!-- Sell Side Column -->
                <div class="panel side-panel">
                    <div class="side-header">
                        <div>
                            <h2 class="side-title">Sell Side</h2>
                            <p class="side-subtitle">Exit leg, selling fee, and net settlement</p>
                        </div>
                        <span class="side-role">Exit Leg</span>
                    </div>

                    <div class="side-controls">
                        <div class="field-group">
                            <label for="sell-exchange" class="field-label">Selling Exchange</label>
                            <select id="sell-exchange" name="sell_exchange" class="field-select">
                                <?php foreach ($exchanges as $ex): ?>
                                    <option value="<?= htmlspecialchars($ex, ENT_QUOTES, 'UTF-8') ?>"<?= $ex === $initialSellExchange ? ' selected' : '' ?>>
                                        <?= htmlspecialchars($ex, ENT_QUOTES, 'UTF-8') ?>
                                    </option>
                                <?php endforeach; ?>
                            </select>
                        </div>

                        <div class="field-group">
                            <div class="label-row">
                                <label for="sell-fee" class="field-label">Selling Fee (%)</label>
                                <button type="button" id="reset-sell-fee" class="reset-inline-btn hidden">Reset to Default</button>
                            </div>
                            <input
                                type="number"
                                id="sell-fee"
                                name="sell_fee"
                                class="field-input mono"
                                value="<?= number_format((float) $initialSellFee, 4, '.', '') ?>"
                                min="0"
                                max="100"
                                step="0.01"
                                inputmode="decimal"
                            >
                            <div class="field-hint" id="sell-fee-hint">Auto schedule: <?= number_format((float) $initialSellFee, 2) ?>%</div>
                        </div>

                        <div class="field-group same-exchange-spacer">
                            <div class="field-label">Transfer Route</div>
                            <div class="route-readout" id="route-readout">
                                <span id="route-pair-label"><?= htmlspecialchars($initialBuyExchange, ENT_QUOTES, 'UTF-8') ?> → <?= htmlspecialchars($initialSellExchange, ENT_QUOTES, 'UTF-8') ?></span>
                                <span class="route-sep" aria-hidden="true">·</span>
                                <span id="route-type-label">Cross-Exchange Withdrawal</span>
                            </div>
                            <div class="field-hint" id="route-hint">Withdrawal fee deducted from bought units</div>
                        </div>
                    </div>

                    <div class="ledger-block">
                        <h3 class="ledger-heading">Selling Amount Breakdown</h3>
                        <dl class="ledger-list">
                            <div class="ledger-row">
                                <dt>Net Units Sold</dt>
                                <dd class="mono" id="out-sold-units">0.0000</dd>
                            </div>
                            <div class="ledger-row">
                                <dt>Gross Selling Value</dt>
                                <dd class="mono" id="out-gross-sell-value">0.0000</dd>
                            </div>
                            <div class="ledger-row">
                                <dt>Selling Fee (<span class="unit-label"><?= htmlspecialchars($initialCurrency, ENT_QUOTES, 'UTF-8') ?></span>)</dt>
                                <dd class="mono" id="out-sell-fee-currency">0.0000</dd>
                            </div>
                            <div class="ledger-row ledger-row-emphasis">
                                <dt>Net Selling Amount</dt>
                                <dd class="mono" id="out-net-sell-amount">0.0000</dd>
                            </div>
                        </dl>
                    </div>
                </div>
            </section>

            <!-- Collapsible Fee Schedule Reference Drawer -->
            <section class="panel drawer-panel" aria-labelledby="drawer-heading">
                <div class="drawer-header">
                    <button
                        type="button"
                        id="toggle-fee-drawer"
                        class="drawer-toggle"
                        aria-expanded="false"
                        aria-controls="fee-drawer"
                    >
                        <span id="drawer-heading" class="drawer-title">Fee Schedule Reference &amp; Live Public Ticker Check</span>
                        <span class="drawer-chevron" id="drawer-chevron" aria-hidden="true">Expand</span>
                    </button>
                </div>

                <div id="fee-drawer" class="drawer-content hidden">
                    <div class="drawer-toolbar">
                        <p class="drawer-description">
                            Default spot fee matrix loaded from <code>api/fees.php</code>. Zero-fee pairs automatically populate as <code>0.0000%</code>.
                        </p>
                        <button type="button" id="fetch-live-tickers-btn" class="btn-secondary">
                            Fetch Live USDC/USDT Reference
                        </button>
                    </div>

                    <div id="live-ticker-bar" class="live-ticker-bar hidden" aria-live="polite"></div>

                    <div class="table-wrap">
                        <table class="fee-table">
                            <thead>
                                <tr>
                                    <th>Exchange</th>
                                    <th>Currency</th>
                                    <th class="num-col">Buy Maker Fee</th>
                                    <th class="num-col">Sell Fee</th>
                                    <th class="num-col">Withdrawal Fee</th>
                                    <th>Schedule Note</th>
                                </tr>
                            </thead>
                            <tbody id="fee-schedule-tbody">
                                <?php foreach ($exchanges as $ex): ?>
                                    <?php foreach ($currencies as $curr): ?>
                                        <?php $row = $feeSchedule[$ex][$curr]; ?>
                                        <tr>
                                            <td class="font-semibold"><?= htmlspecialchars($ex, ENT_QUOTES, 'UTF-8') ?></td>
                                            <td class="mono"><?= htmlspecialchars($curr, ENT_QUOTES, 'UTF-8') ?></td>
                                            <td class="num-col mono <?= $row['buy_maker_fee_pct'] == 0 ? 'zero-fee-cell' : '' ?>">
                                                <?= number_format((float) $row['buy_maker_fee_pct'], 4) ?>%
                                            </td>
                                            <td class="num-col mono <?= $row['sell_fee_pct'] == 0 ? 'zero-fee-cell' : '' ?>">
                                                <?= number_format((float) $row['sell_fee_pct'], 4) ?>%
                                            </td>
                                            <td class="num-col mono">
                                                <?= number_format((float) $row['withdrawal_fee'], 4) ?> <?= htmlspecialchars($curr, ENT_QUOTES, 'UTF-8') ?>
                                            </td>
                                            <td class="muted-cell"><?= htmlspecialchars($row['note'], ENT_QUOTES, 'UTF-8') ?></td>
                                        </tr>
                                    <?php endforeach; ?>
                                <?php endforeach; ?>
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>
        </main>
    </div>

    <script>
        window.ARBITRAGE_BOOTSTRAP = <?= $bootstrapJson ?: '{}' ?>;
    </script>
    <script src="assets/js/calculator.js" defer></script>
</body>
</html>
