<?php

namespace App\Modules\Authentication\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'login' => ['nullable', 'required_without_all:email,phone', 'string', 'max:150'],
            'email' => ['nullable', 'required_without_all:login,phone', 'email', 'max:150'],
            'phone' => ['nullable', 'required_without_all:login,email', 'string', 'max:30'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
            'guest_cart_token' => ['nullable', 'string', 'max:100'],
        ];
    }

    public function identifier(): string
    {
        return (string) ($this->input('login') ?? $this->input('email') ?? $this->input('phone'));
    }
}
