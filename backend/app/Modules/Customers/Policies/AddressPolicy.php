<?php

namespace App\Modules\Customers\Policies;

use App\Models\User;
use App\Modules\Customers\Models\Address;

class AddressPolicy
{
    public function view(User $user, Address $address): bool
    {
        return (int) $user->id === (int) $address->user_id;
    }

    public function update(User $user, Address $address): bool
    {
        return (int) $user->id === (int) $address->user_id;
    }

    public function delete(User $user, Address $address): bool
    {
        return (int) $user->id === (int) $address->user_id;
    }
}
