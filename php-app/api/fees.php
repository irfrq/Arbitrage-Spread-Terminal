<?php
/**
 * api/fees.php
 * Zero-dependency PHP 8.0+ endpoint returning structured exchange fee schedules,
 * supported currencies, withdrawal fees, and optional cached live public tickers.
 */

declare(strict_types=1);

if (!defined('ARB_BOOTSTRAP_ONLY')) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('X-Content-Type-Options: nosniff');
}

const CACHE_DIR = __DIR__ . '/../cache';
const CACHE_FILE = CACHE_DIR . '/fees_cache.json';
const CACHE_TTL_SECONDS = 60;

/**
 * Returns the canonical fee schedule matrix for all supported exchanges and currencies.
 */
function getBaseFeeConfiguration(): array
{
    return [
        'exchanges' => ['OKX', 'Gate', 'Binance', 'HTX'],
        'currencies' => ['USDT', 'PYUSD', 'USDC'],
        'withdrawal_networks' => [
            ['id' => 'Solana', 'label' => 'Solana', 'fee' => 0.5000],
            ['id' => 'XPL Plasma', 'label' => 'XPL Plasma', 'fee' => 0.0500],
            ['id' => 'Aptos', 'label' => 'Aptos', 'fee' => 0.0500],
            ['id' => 'CELO', 'label' => 'CELO', 'fee' => 0.0500],
            ['id' => 'Polygon', 'label' => 'Polygon', 'fee' => 0.0500],
            ['id' => 'AVAX-C', 'label' => 'AVAX-C', 'fee' => 0.0500],
        ],
        'defaults' => [
            'currency' => 'USDT',
            'buy_exchange' => 'OKX',
            'sell_exchange' => 'Binance',
            'withdrawal_network' => 'Solana',
            'invested_amount' => '1000.0000',
            'buy_price' => '1.0000',
            'sell_price' => '1.0025',
        ],
        'fee_schedule' => [
            'OKX' => [
                'USDT' => [
                    'buy_maker_fee_pct' => 0.08,
                    'sell_fee_pct' => 0.08,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
                'PYUSD' => [
                    'buy_maker_fee_pct' => 0.00,
                    'sell_fee_pct' => 0.00,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Zero-fee stablecoin pair',
                ],
                'USDC' => [
                    'buy_maker_fee_pct' => 0.00,
                    'sell_fee_pct' => 0.00,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Zero-fee stablecoin pair',
                ],
            ],
            'Gate' => [
                'USDT' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
                'PYUSD' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
                'USDC' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
            ],
            'Binance' => [
                'USDT' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
                'PYUSD' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
                'USDC' => [
                    'buy_maker_fee_pct' => 0.00,
                    'sell_fee_pct' => 0.00,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Zero-fee USDC promo',
                ],
            ],
            'HTX' => [
                'USDT' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
                'PYUSD' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
                'USDC' => [
                    'buy_maker_fee_pct' => 0.10,
                    'sell_fee_pct' => 0.10,
                    'withdrawal_fee' => 1.0000,
                    'note' => 'Standard spot tier',
                ],
            ],
        ],
    ];
}

/**
 * Performs a fast, non-blocking HTTP GET using cURL or stream fallback.
 */
function fetchPublicJson(string $url, int $timeoutSeconds = 3): ?array
{
    $raw = null;

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        if ($ch !== false) {
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => $timeoutSeconds,
                CURLOPT_CONNECTTIMEOUT => 2,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_USERAGENT => 'ArbitrageTerminalPHP/1.0',
                CURLOPT_SSL_VERIFYPEER => true,
            ]);
            $response = curl_exec($ch);
            $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if (is_string($response) && $httpCode >= 200 && $httpCode < 300) {
                $raw = $response;
            }
        }
    } elseif (ini_get('allow_url_fopen')) {
        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => $timeoutSeconds,
                'header' => "User-Agent: ArbitrageTerminalPHP/1.0\r\n",
            ],
        ]);
        $response = @file_get_contents($url, false, $context);
        if (is_string($response)) {
            $raw = $response;
        }
    }

    if ($raw === null) {
        return null;
    }

    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}

/**
 * Fetches optional live reference prices for USDC/USDT across exchanges
 * with local JSON file caching (cache/fees_cache.json) to prevent rate limits.
 */
function getCachedLiveTickers(bool $forceRefresh = false): array
{
    if (!$forceRefresh && is_file(CACHE_FILE)) {
        $age = time() - (int) @filemtime(CACHE_FILE);
        if ($age >= 0 && $age < CACHE_TTL_SECONDS) {
            $cachedRaw = @file_get_contents(CACHE_FILE);
            if (is_string($cachedRaw)) {
                $cached = json_decode($cachedRaw, true);
                if (is_array($cached) && isset($cached['tickers'])) {
                    $cached['cache_hit'] = true;
                    $cached['cache_age_seconds'] = $age;
                    return $cached;
                }
            }
        }
    }

    $tickers = [
        'OKX' => null,
        'Gate' => null,
        'Binance' => null,
        'HTX' => null,
    ];

    $okx = fetchPublicJson('https://www.okx.com/api/v5/market/ticker?instId=USDC-USDT');
    if (isset($okx['data'][0]['last'])) {
        $tickers['OKX'] = number_format((float) $okx['data'][0]['last'], 4, '.', '');
    }

    $gate = fetchPublicJson('https://api.gateio.ws/api/v4/spot/tickers?currency_pair=USDC_USDT');
    if (isset($gate[0]['last'])) {
        $tickers['Gate'] = number_format((float) $gate[0]['last'], 4, '.', '');
    }

    $binance = fetchPublicJson('https://api.binance.com/api/v3/ticker/price?symbol=USDCUSDT');
    if (isset($binance['price'])) {
        $tickers['Binance'] = number_format((float) $binance['price'], 4, '.', '');
    }

    $htx = fetchPublicJson('https://api.huobi.pro/market/detail/merged?symbol=usdcusdt');
    if (isset($htx['tick']['close'])) {
        $tickers['HTX'] = number_format((float) $htx['tick']['close'], 4, '.', '');
    }

    $payload = [
        'pair' => 'USDC/USDT',
        'fetched_at' => gmdate('c'),
        'cache_ttl_seconds' => CACHE_TTL_SECONDS,
        'cache_hit' => false,
        'cache_age_seconds' => 0,
        'tickers' => $tickers,
    ];

    if (!is_dir(CACHE_DIR)) {
        @mkdir(CACHE_DIR, 0755, true);
    }

    if (is_dir(CACHE_DIR) && is_writable(CACHE_DIR)) {
        @file_put_contents(
            CACHE_FILE,
            json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
            LOCK_EX
        );
    }

    return $payload;
}

if (!defined('ARB_BOOTSTRAP_ONLY')) {
    $config = getBaseFeeConfiguration();
    $includeLive = isset($_GET['live']) && $_GET['live'] === '1';
    $forceRefresh = isset($_GET['refresh']) && $_GET['refresh'] === '1';

    $response = [
        'status' => 'ok',
        'generated_at' => gmdate('c'),
        'exchanges' => $config['exchanges'],
        'currencies' => $config['currencies'],
        'withdrawal_networks' => $config['withdrawal_networks'],
        'defaults' => $config['defaults'],
        'fee_schedule' => $config['fee_schedule'],
    ];

    if ($includeLive) {
        $response['live_reference'] = getCachedLiveTickers($forceRefresh);
    }

    echo json_encode($response, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
}
