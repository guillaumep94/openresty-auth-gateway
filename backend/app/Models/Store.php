<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Store extends Model
{
    protected $fillable = [
        'name',
        'address',
        'postal_code',
        'city',
        'phone',
        'opening_hours',
    ];

    protected $casts = [
        'opening_hours' => 'array',
    ];
}
