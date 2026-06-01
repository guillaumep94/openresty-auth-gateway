<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateStoreRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Authorization is enforced via Gate::authorize() in the controller.
        // Must return true — the parent default is false and would block all requests.
        return true;
    }

    public function rules(): array
    {
        return [
            'name'            => 'sometimes|string|max:255',
            'address'         => 'sometimes|string|max:255',
            'postal_code'     => 'sometimes|string|max:10',
            'city'            => 'sometimes|string|max:255',
            'phone'           => 'nullable|string|max:20',
            'opening_hours'   => 'nullable|array',
            'opening_hours.*' => 'string|min:1',
        ];
    }
}
