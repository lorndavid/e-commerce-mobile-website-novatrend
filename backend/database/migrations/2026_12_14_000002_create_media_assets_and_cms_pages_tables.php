<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media_assets', function (Blueprint $table) {
            $table->id();
            $table->string('filename', 180);
            $table->string('disk', 40)->default('public');
            $table->string('path', 255)->unique();
            $table->string('mime_type', 80)->default('image/jpeg');
            $table->unsignedBigInteger('size_bytes')->default(0);
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->string('folder', 60)->default('general')->index();
            $table->string('alt_text', 255)->nullable();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::table('pages', function (Blueprint $table) {
            $table->string('title_km', 180)->nullable()->after('title');
            $table->string('eyebrow', 120)->nullable()->after('slug');
            $table->string('meta_description', 255)->nullable()->after('eyebrow');
            $table->longText('content_km')->nullable()->after('content');
        });
    }

    public function down(): void
    {
        Schema::table('pages', function (Blueprint $table) {
            $table->dropColumn(['title_km', 'eyebrow', 'meta_description', 'content_km']);
        });

        Schema::dropIfExists('media_assets');
    }
};
