<?php

namespace App\Policies;

use App\Models\Store;
use Illuminate\Auth\GenericUser;

class StorePolicy
{
    public function viewAny(GenericUser $user): bool
    {
        return true;
    }

    public function view(GenericUser $user, Store $store): bool
    {
        return true;
    }

    public function create(GenericUser $user): bool
    {
        return in_array('store-manager', $user->roles ?? []);
    }

    public function update(GenericUser $user, Store $store): bool
    {
        return in_array('store-manager', $user->roles ?? []);
    }

    public function delete(GenericUser $user, Store $store): bool
    {
        return in_array('store-manager', $user->roles ?? []);
    }
}
