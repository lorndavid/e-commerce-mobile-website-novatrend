<?php

namespace App\Modules\Customers\Controllers;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Models\User;
use App\Modules\Authentication\Models\Role;
use App\Modules\Authentication\Resources\UserResource;
use App\Modules\Settings\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminCustomerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = User::query()->with('roles.permissions');

        if ($request->filled('user_type')) {
            $query->where('user_type', $request->string('user_type'));
        } else {
            $query->where('user_type', 'customer');
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('search')) {
            $search = '%'.$request->string('search')->toString().'%';
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', $search)
                    ->orWhere('email', 'like', $search)
                    ->orWhere('phone', 'like', $search);
            });
        }

        $customers = $query->latest('id')->paginate($request->integer('per_page', 15));

        return ApiResponse::success(
            UserResource::collection($customers),
            'Customers retrieved successfully'
        );
    }

    public function show(User $customer): JsonResponse
    {
        $customer->load(['roles.permissions', 'addresses']);

        return ApiResponse::success([
            'customer' => new UserResource($customer),
            'addresses' => $customer->addresses,
            'orders_count' => $customer->orders()->count(),
        ], 'Customer details retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['nullable', 'required_without:phone', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8'],
            'user_type' => ['nullable', 'string', 'in:customer,staff'],
            'status' => ['nullable', 'string', 'in:active,inactive,suspended'],
            'roles' => ['nullable', 'array'],
            'roles.*' => ['string', 'exists:roles,slug'],
        ]);

        if (($validated['user_type'] ?? 'customer') === 'staff' && ! $request->user()->hasPermission('staff.manage')) {
            return ApiResponse::error('Only staff managers or Super Admins can create staff accounts.', 403);
        }

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'password' => $validated['password'],
            'user_type' => $validated['user_type'] ?? 'customer',
            'status' => $validated['status'] ?? 'active',
        ]);

        $roleSlugs = $validated['roles'] ?? ['customer'];
        $roleIds = Role::whereIn('slug', $roleSlugs)->pluck('id')->all();
        $user->roles()->sync($roleIds);

        AuditLogger::log('user.created', "Created user account {$user->name} ({$user->user_type})", $user, null, $user->toArray());

        return ApiResponse::created(new UserResource($user->load('roles.permissions')), 'User created successfully');
    }

    public function update(Request $request, User $customer): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'email' => ['nullable', 'email', 'max:150', Rule::unique('users', 'email')->ignore($customer->id)],
            'phone' => ['nullable', 'string', 'max:30', Rule::unique('users', 'phone')->ignore($customer->id)],
            'status' => ['sometimes', 'string', 'in:active,inactive,suspended'],
            'password' => ['nullable', 'string', 'min:8'],
            'user_type' => ['sometimes', 'string', 'in:customer,staff'],
            'roles' => ['sometimes', 'array'],
            'roles.*' => ['string', 'exists:roles,slug'],
        ]);

        if ((isset($validated['roles']) || ($validated['user_type'] ?? $customer->user_type) === 'staff') && ! $request->user()->hasPermission('staff.manage')) {
            return ApiResponse::error('You do not have permission to modify staff roles.', 403);
        }

        if (empty($validated['password'])) {
            unset($validated['password']);
        }

        $oldValues = $customer->only(['name', 'email', 'phone', 'status', 'user_type']);
        $customer->update($validated);

        if (isset($validated['roles'])) {
            $roleIds = Role::whereIn('slug', $validated['roles'])->pluck('id')->all();
            $customer->roles()->sync($roleIds);
            AuditLogger::log('staff.role_updated', "Updated roles for user {$customer->name}", $customer, $oldValues, ['roles' => $validated['roles']]);
        } else {
            AuditLogger::log('user.updated', "Updated user {$customer->name}", $customer, $oldValues, $customer->only(['name', 'email', 'phone', 'status', 'user_type']));
        }

        return ApiResponse::success(new UserResource($customer->load('roles.permissions')), 'User updated successfully');
    }

    public function destroy(User $customer): JsonResponse
    {
        if ($customer->hasRole('super-admin')) {
            return ApiResponse::error('Cannot delete a Super Admin account.', 422);
        }

        AuditLogger::log('user.deleted', "Soft-deleted user {$customer->name}", $customer, $customer->toArray(), null);
        $customer->tokens()->delete();
        $customer->delete();

        return ApiResponse::success(null, 'User deleted successfully');
    }
}
