<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private function cleanLabel(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return $value;
        }

        $cleaned = preg_replace(
            '/\s*[\[(]\s*(?:dev\s*(?:seed|sample|customer)|development\s*seed(?:\s*data)?|dev)\s*[\])]\s*/i',
            ' ',
            $value
        );
        $cleaned = preg_replace('/\s{2,}/', ' ', (string) $cleaned);

        return trim((string) $cleaned);
    }

    private function cleanTableColumns(string $table, array $columns): void
    {
        if (! Schema::hasTable($table)) {
            return;
        }

        $existing = array_values(array_filter($columns, fn (string $col) => Schema::hasColumn($table, $col)));
        if ($existing === []) {
            return;
        }

        DB::table($table)
            ->select(array_merge(['id'], $existing))
            ->orderBy('id')
            ->chunkById(200, function ($rows) use ($table, $existing) {
                foreach ($rows as $row) {
                    $updates = [];
                    foreach ($existing as $col) {
                        $orig = $row->{$col};
                        if (! is_string($orig) || $orig === '') {
                            continue;
                        }
                        $clean = $this->cleanLabel($orig);
                        if ($clean !== $orig) {
                            $updates[$col] = $clean;
                        }
                    }
                    if ($updates !== []) {
                        DB::table($table)->where('id', $row->id)->update($updates);
                    }
                }
            });
    }

    public function up(): void
    {
        $this->cleanTableColumns('brands', ['name', 'description']);
        $this->cleanTableColumns('categories', ['name', 'description']);
        $this->cleanTableColumns('products', ['name', 'short_description', 'description']);
        $this->cleanTableColumns('product_images', ['alt_text']);
        $this->cleanTableColumns('product_variants', ['variant_name']);
        $this->cleanTableColumns('suppliers', ['name']);
        $this->cleanTableColumns('settings', ['value']);
        $this->cleanTableColumns('users', ['name']);
        $this->cleanTableColumns('order_items', ['product_name_snapshot', 'variant_name_snapshot']);
        $this->cleanTableColumns('orders', ['customer_name']);

        if (Schema::hasTable('purchase_receipts') && Schema::hasColumn('purchase_receipts', 'notes')) {
            DB::table('purchase_receipts')
                ->where('notes', 'Initial development seed inventory receipt')
                ->update(['notes' => 'Initial catalog opening inventory receipt']);
        }
    }

    public function down(): void
    {
        // Intentionally irreversible label cleanup migration.
    }
};
