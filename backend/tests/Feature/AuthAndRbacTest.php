<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Authentication\Models\Role;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthAndRbacTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_customer_can_register_with_email_or_phone_and_login_and_logout(): void
    {
        $registerResponse = $this->postJson('/api/v1/auth/register', [
            'name' => 'Dara Sok',
            'phone' => '+85512999888',
            'password' => 'SecurePass123!',
            'password_confirmation' => 'SecurePass123!',
        ]);

        $registerResponse->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.phone', '+85512999888')
            ->assertJsonPath('data.user.user_type', 'customer');

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'phone' => '+85512999888',
            'password' => 'SecurePass123!',
        ]);

        $loginResponse->assertStatus(200)
            ->assertJsonPath('success', true);

        $token = $loginResponse->json('data.access_token');
        $this->assertNotEmpty($token);

        $meResponse = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/auth/me');

        $meResponse->assertStatus(200)
            ->assertJsonPath('data.name', 'Dara Sok');

        $logoutResponse = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/auth/logout');

        $logoutResponse->assertStatus(200)
            ->assertJsonPath('success', true);
    }

    public function test_registration_requires_at_least_email_or_phone(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'No Contact User',
            'password' => 'SecurePass123!',
            'password_confirmation' => 'SecurePass123!',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_customer_cannot_access_admin_endpoints(): void
    {
        $customer = User::create([
            'name' => 'Retail Customer',
            'email' => 'retail@novatrend.local',
            'password' => 'Pass12345!',
            'user_type' => 'customer',
            'status' => 'active',
        ]);
        $customer->roles()->sync(Role::where('slug', 'customer')->pluck('id'));

        $response = $this->actingAs($customer, 'sanctum')
            ->getJson('/api/v1/admin/dashboard');

        $response->assertStatus(403)
            ->assertJsonPath('success', false);
    }

    public function test_staff_cannot_perform_unauthorized_actions_outside_their_role(): void
    {
        // Order Staff has orders.manage & payments.verify, but NOT products.manage or inventory.adjust
        $orderStaff = User::create([
            'name' => 'Order Staff Member',
            'email' => 'orderstaff@novatrend.local',
            'password' => 'Pass12345!',
            'user_type' => 'staff',
            'status' => 'active',
        ]);
        $orderStaff->roles()->sync(Role::where('slug', 'order-staff')->pluck('id'));

        // Order staff can view orders
        $this->actingAs($orderStaff, 'sanctum')
            ->getJson('/api/v1/admin/orders')
            ->assertStatus(200);

        // Order staff CANNOT create products or adjust inventory
        $this->actingAs($orderStaff, 'sanctum')
            ->postJson('/api/v1/admin/products', [])
            ->assertStatus(403);

        $this->actingAs($orderStaff, 'sanctum')
            ->postJson('/api/v1/admin/inventory/adjustments', [])
            ->assertStatus(403);

        // Inventory Staff has inventory.adjust, but CANNOT verify payments
        $inventoryStaff = User::create([
            'name' => 'Inventory Staff Member',
            'email' => 'invstaff@novatrend.local',
            'password' => 'Pass12345!',
            'user_type' => 'staff',
            'status' => 'active',
        ]);
        $inventoryStaff->roles()->sync(Role::where('slug', 'inventory-staff')->pluck('id'));

        $this->actingAs($inventoryStaff, 'sanctum')
            ->getJson('/api/v1/admin/payments')
            ->assertStatus(403);
    }
}
