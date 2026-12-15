<?php

namespace Database\Seeders;

use App\Modules\Authentication\Models\Permission;
use App\Modules\Authentication\Models\Role;
use Illuminate\Database\Seeder;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        $permissions = [
            // Dashboard & Reports
            ['name' => 'View Dashboard', 'slug' => 'dashboard.view', 'group' => 'dashboard'],
            ['name' => 'View Reports', 'slug' => 'reports.view', 'group' => 'reports'],

            // Catalog
            ['name' => 'View Products', 'slug' => 'products.view', 'group' => 'catalog'],
            ['name' => 'Manage Products', 'slug' => 'products.manage', 'group' => 'catalog'],
            ['name' => 'Manage Categories', 'slug' => 'categories.manage', 'group' => 'catalog'],
            ['name' => 'Manage Brands', 'slug' => 'brands.manage', 'group' => 'catalog'],
            ['name' => 'Manage Banners', 'slug' => 'banners.manage', 'group' => 'catalog'],

            // Inventory & Suppliers
            ['name' => 'View Inventory', 'slug' => 'inventory.view', 'group' => 'inventory'],
            ['name' => 'Adjust Inventory', 'slug' => 'inventory.adjust', 'group' => 'inventory'],
            ['name' => 'Manage Purchase Receipts', 'slug' => 'purchase_receipts.manage', 'group' => 'inventory'],
            ['name' => 'Confirm Purchase Receipts', 'slug' => 'purchase_receipts.confirm', 'group' => 'inventory'],
            ['name' => 'Manage Suppliers', 'slug' => 'suppliers.manage', 'group' => 'inventory'],

            // Orders, Payments & Delivery
            ['name' => 'View Orders', 'slug' => 'orders.view', 'group' => 'orders'],
            ['name' => 'Manage Orders', 'slug' => 'orders.manage', 'group' => 'orders'],
            ['name' => 'View Payments', 'slug' => 'payments.view', 'group' => 'payments'],
            ['name' => 'Verify Payments', 'slug' => 'payments.verify', 'group' => 'payments'],
            ['name' => 'Manage Shipments', 'slug' => 'shipments.manage', 'group' => 'delivery'],
            ['name' => 'Manage Delivery Providers', 'slug' => 'delivery_providers.manage', 'group' => 'delivery'],

            // Customers & Promotions
            ['name' => 'View Customers', 'slug' => 'customers.view', 'group' => 'customers'],
            ['name' => 'Manage Customers', 'slug' => 'customers.manage', 'group' => 'customers'],
            ['name' => 'Manage Coupons', 'slug' => 'coupons.manage', 'group' => 'promotions'],

            // Settings & Staff
            ['name' => 'Manage Settings', 'slug' => 'settings.manage', 'group' => 'settings'],
            ['name' => 'Manage Staff & Permissions', 'slug' => 'staff.manage', 'group' => 'settings'],
        ];

        $permissionMap = [];
        foreach ($permissions as $perm) {
            $model = Permission::updateOrCreate(
                ['slug' => $perm['slug']],
                $perm
            );
            $permissionMap[$perm['slug']] = $model->id;
        }

        $roles = [
            [
                'name' => 'Super Admin',
                'slug' => 'super-admin',
                'description' => 'Full administrative access to all NovaTrend modules.',
                'is_staff_role' => true,
                'permissions' => array_keys($permissionMap),
            ],
            [
                'name' => 'Manager',
                'slug' => 'manager',
                'description' => 'Manages products, inventory, orders, customers, promotions, and reports.',
                'is_staff_role' => true,
                'permissions' => [
                    'dashboard.view',
                    'reports.view',
                    'products.view',
                    'products.manage',
                    'categories.manage',
                    'brands.manage',
                    'banners.manage',
                    'inventory.view',
                    'inventory.adjust',
                    'purchase_receipts.manage',
                    'purchase_receipts.confirm',
                    'suppliers.manage',
                    'orders.view',
                    'orders.manage',
                    'payments.view',
                    'payments.verify',
                    'shipments.manage',
                    'delivery_providers.manage',
                    'customers.view',
                    'customers.manage',
                    'coupons.manage',
                ],
            ],
            [
                'name' => 'Order Staff',
                'slug' => 'order-staff',
                'description' => 'Manages customer orders, payment verification review, and shipments.',
                'is_staff_role' => true,
                'permissions' => [
                    'dashboard.view',
                    'orders.view',
                    'orders.manage',
                    'payments.view',
                    'payments.verify',
                    'shipments.manage',
                    'customers.view',
                ],
            ],
            [
                'name' => 'Inventory Staff',
                'slug' => 'inventory-staff',
                'description' => 'Manages suppliers, stock purchase receipts, batches, and inventory adjustments.',
                'is_staff_role' => true,
                'permissions' => [
                    'dashboard.view',
                    'products.view',
                    'inventory.view',
                    'inventory.adjust',
                    'purchase_receipts.manage',
                    'purchase_receipts.confirm',
                    'suppliers.manage',
                ],
            ],
            [
                'name' => 'Customer',
                'slug' => 'customer',
                'description' => 'Registered retail customer account.',
                'is_staff_role' => false,
                'permissions' => [],
            ],
        ];

        foreach ($roles as $roleData) {
            $permSlugs = $roleData['permissions'];
            unset($roleData['permissions']);

            $role = Role::updateOrCreate(
                ['slug' => $roleData['slug']],
                $roleData
            );

            $permIds = array_values(array_intersect_key($permissionMap, array_flip($permSlugs)));
            $role->permissions()->sync($permIds);
        }
    }
}
