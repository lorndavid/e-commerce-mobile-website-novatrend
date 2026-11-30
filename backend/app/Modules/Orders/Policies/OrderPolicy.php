<?php

namespace App\Modules\Orders\Policies;

use App\Models\User;
use App\Modules\Orders\Models\Order;

class OrderPolicy
{
    public function view(User $user, Order $order): bool
    {
        if ($user->hasPermission('orders.view') || $user->hasPermission('orders.manage')) {
            return true;
        }

        return $order->user_id !== null && (int) $order->user_id === (int) $user->id;
    }

    public function update(User $user, Order $order): bool
    {
        return $user->hasPermission('orders.manage');
    }
}
