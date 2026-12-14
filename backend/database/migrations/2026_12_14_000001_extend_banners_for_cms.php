<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('banners', function (Blueprint $table) {
            $table->string('title', 180)->nullable()->change();
            $table->string('badge_text', 120)->nullable()->after('title');
            $table->string('highlight_text', 180)->nullable()->after('subtitle');
            $table->string('cta_label', 80)->nullable()->after('link_url');
            $table->string('secondary_cta_label', 80)->nullable()->after('cta_label');
            $table->string('secondary_cta_url', 255)->nullable()->after('secondary_cta_label');
            $table->string('text_alignment', 24)->default('left')->after('secondary_cta_url');
            $table->boolean('show_text_overlay')->default(true)->after('text_alignment');
            $table->unsignedTinyInteger('overlay_opacity')->default(45)->after('show_text_overlay');
        });
    }

    public function down(): void
    {
        Schema::table('banners', function (Blueprint $table) {
            $table->dropColumn([
                'badge_text',
                'highlight_text',
                'cta_label',
                'secondary_cta_label',
                'secondary_cta_url',
                'text_alignment',
                'show_text_overlay',
                'overlay_opacity',
            ]);
        });
    }
};

