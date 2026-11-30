<?php

namespace App\Modules\Catalog\Policies;

use App\Models\User;
use App\Modules\Catalog\Models\Product;

class ProductPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasPermission('products.view') || $user->hasPermission('products.manage');
    }

    public function view(?User $user, Product $product): bool
    {
        if ($product->status === 'active') {
            return true;
        }

        return $user !== null && ($user->hasPermission('products.view') || $user->hasPermission('products.manage'));
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('products.manage');
    }

    public function update(User $user, Product $product): bool
    {
        return $user->hasPermission('products.manage');
    }

    public function delete(User $user, Product $product): bool
    {
        return $user->hasPermission('products.manage');
    }
}
