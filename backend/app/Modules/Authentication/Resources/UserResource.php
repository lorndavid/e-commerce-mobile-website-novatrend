<?php

namespace App\Modules\Authentication\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'avatar_url' => $this->avatar_url,
            'auth_provider' => $this->auth_provider ?? 'local',
            'has_google_linked' => ! empty($this->google_id),
            'phone' => $this->phone,
            'user_type' => $this->user_type,
            'status' => $this->status,
            'preferred_language' => $this->preferred_language,
            'preferred_currency' => $this->preferred_currency,
            'roles' => $this->whenLoaded('roles', fn () => $this->roles->pluck('slug')->values()),
            'permissions' => $this->whenLoaded('roles', fn () => $this->getAllPermissionSlugs()),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
