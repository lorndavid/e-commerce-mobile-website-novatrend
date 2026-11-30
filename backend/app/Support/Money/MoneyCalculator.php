<?php

namespace App\Support\Money;

use InvalidArgumentException;

class MoneyCalculator
{
    public const SCALE = 2;
    public const RATE_SCALE = 4;

    public static function normalize(string|int|float $amount, int $scale = self::SCALE): string
    {
        if (! is_numeric($amount)) {
            throw new InvalidArgumentException("Invalid monetary amount: {$amount}");
        }

        return bcadd((string) $amount, '0', $scale);
    }

    public static function add(string|int|float $left, string|int|float $right, int $scale = self::SCALE): string
    {
        return bcadd(self::normalize($left, $scale), self::normalize($right, $scale), $scale);
    }

    public static function sub(string|int|float $left, string|int|float $right, int $scale = self::SCALE): string
    {
        return bcsub(self::normalize($left, $scale), self::normalize($right, $scale), $scale);
    }

    public static function mul(string|int|float $left, string|int|float $right, int $scale = self::SCALE): string
    {
        $raw = bcmul(self::normalize($left, 6), self::normalize($right, 6), 6);

        return self::roundDecimal($raw, $scale);
    }

    public static function div(string|int|float $left, string|int|float $right, int $scale = self::SCALE): string
    {
        $normalizedRight = self::normalize($right, 6);
        if (bccomp($normalizedRight, '0.000000', 6) === 0) {
            throw new InvalidArgumentException('Division by zero in financial calculation.');
        }

        $raw = bcdiv(self::normalize($left, 6), $normalizedRight, 6);

        return self::roundDecimal($raw, $scale);
    }

    public static function percentage(string|int|float $amount, string|int|float $percentage, int $scale = self::SCALE): string
    {
        $product = bcmul(self::normalize($amount, 6), self::normalize($percentage, 6), 6);
        $raw = bcdiv($product, '100.000000', 6);

        return self::roundDecimal($raw, $scale);
    }

    public static function compare(string|int|float $left, string|int|float $right, int $scale = self::SCALE): int
    {
        return bccomp(self::normalize($left, $scale), self::normalize($right, $scale), $scale);
    }

    public static function maxZero(string|int|float $amount, int $scale = self::SCALE): string
    {
        $normalized = self::normalize($amount, $scale);

        return bccomp($normalized, '0', $scale) < 0 ? self::normalize('0', $scale) : $normalized;
    }

    /**
     * Converts USD amount to KHR using exact configurable exchange rate, rounded to nearest 100 KHR or whole Riel.
     */
    public static function usdToKhr(string|int|float $usdAmount, string|int|float $exchangeRate): string
    {
        $raw = bcmul(self::normalize($usdAmount, 4), self::normalize($exchangeRate, self::RATE_SCALE), 4);

        return self::roundDecimal($raw, 0);
    }

    public static function formatPair(string|int|float $usdAmount, string|int|float $exchangeRate = '4100.0000'): array
    {
        $usd = self::normalize($usdAmount, self::SCALE);
        $khr = self::usdToKhr($usd, $exchangeRate);

        return [
            'usd' => $usd,
            'khr' => $khr,
            'formatted_usd' => '$' . $usd,
            'formatted_khr' => number_format((int) $khr) . ' ៛',
            'exchange_rate' => self::normalize($exchangeRate, self::RATE_SCALE),
        ];
    }

    private static function roundDecimal(string $number, int $scale): string
    {
        $isNegative = str_starts_with($number, '-');
        $abs = ltrim($number, '-');
        $offset = '0.' . str_repeat('0', $scale) . '5';
        $rounded = bcadd($abs, $offset, $scale);

        if ($isNegative && bccomp($rounded, '0', $scale) !== 0) {
            return '-' . $rounded;
        }

        return $rounded;
    }
}
