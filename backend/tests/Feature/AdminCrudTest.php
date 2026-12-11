<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Catalog\Models\Product;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminCrudTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_admin_can_update_product_images_list_purchase_receipts_and_reset_staff_password(): void
    {
        $admin = User::where('email', 'admin@novatrend.local')->firstOrFail();
        $product = Product::firstOrFail();

        $updateProduct = $this->actingAs($admin)->patchJson("/api/v1/admin/products/{$product->id}", [
            'name' => $product->name,
            'replace_images' => true,
            'images' => [
                [
                    'path' => 'https://cdn.example.com/updated-serum.jpg',
                    'alt_text' => 'Updated Serum Photo',
                    'is_primary' => true,
                ],
            ],
        ]);

        $updateProduct->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.images.0.url', 'https://cdn.example.com/updated-serum.jpg');

        $receiptsIndex = $this->actingAs($admin)->getJson('/api/v1/admin/purchase-receipts');
        $receiptsIndex->assertStatus(200)
            ->assertJsonPath('success', true);

        $staffCreate = $this->actingAs($admin)->postJson('/api/v1/admin/customers', [
            'name' => 'Order Operator',
            'email' => 'operator@novatrend.local',
            'password' => 'InitialPass123!',
            'user_type' => 'staff',
            'status' => 'active',
            'roles' => ['order-staff'],
        ]);

        $staffCreate->assertStatus(201);
        $staffId = $staffCreate->json('data.id');

        $staffUpdate = $this->actingAs($admin)->patchJson("/api/v1/admin/customers/{$staffId}", [
            'name' => 'Order Operator Updated',
            'password' => 'UpdatedPass456!',
            'roles' => ['manager'],
        ]);

        $staffUpdate->assertStatus(200)
            ->assertJsonPath('data.name', 'Order Operator Updated')
            ->assertJsonPath('data.roles.0', 'manager');

        $this->actingAs($admin)
            ->deleteJson("/api/v1/admin/customers/{$staffId}")
            ->assertStatus(200)
            ->assertJsonPath('success', true);
    }
}
