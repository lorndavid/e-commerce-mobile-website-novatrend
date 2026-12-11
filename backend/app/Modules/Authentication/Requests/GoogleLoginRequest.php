<?php

namespace App\Modules\Authentication\Requests;

use Illuminate\Foundation\Http\FormRequest;

class GoogleLoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'id_token' => ['required', 'string', 'min:20', 'max:8192'],
            'guest_cart_token' => ['nullable', 'string', 'max:120'],
            'preferred_language' => ['nullable', 'string', 'in:en,km'],
            'preferred_currency' => ['nullable', 'string', 'in:USD,KHR'],
            'device_name' => ['nullable', 'string', 'max:80'],
        ];
    }
}
