<?php

namespace App\Http\Requests;

use App\Models\Store;
use Illuminate\Foundation\Http\FormRequest;

class CreateStoreRequest extends FormRequest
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
            'name'            => 'required|string|max:255',
            'address'         => 'required|string|max:255',
            'postal_code'     => 'required|string|max:10',
            'city'            => 'required|string|max:255',
            'phone'           => 'nullable|string|max:20',
            'opening_hours'   => 'nullable|array',
            'opening_hours.*' => 'string|min:1',
        ];
    }
}
