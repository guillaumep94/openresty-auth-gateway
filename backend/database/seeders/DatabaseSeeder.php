<?php

namespace Database\Seeders;

use App\Models\Store;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $hours = [
            'Monday'    => '09:30 - 20:00',
            'Tuesday'   => '09:30 - 20:00',
            'Wednesday' => '09:30 - 20:00',
            'Thursday'  => '09:30 - 20:00',
            'Friday'    => '09:30 - 21:00',
            'Saturday'  => '09:00 - 20:00',
            'Sunday'    => 'Closed',
        ];

        $stores = [
            [
                'name'          => 'Paris République',
                'address'       => '2 place de la République',
                'postal_code'   => '75003',
                'city'          => 'Paris',
                'phone'         => '+33.1.42.71.00.00',
                'opening_hours' => array_merge($hours, ['Sunday' => '11:00 - 19:00']),
            ],
            [
                'name'          => 'Paris Montparnasse',
                'address'       => '22 avenue du Maine',
                'postal_code'   => '75015',
                'city'          => 'Paris',
                'phone'         => '+33.1.45.38.00.00',
                'opening_hours' => $hours,
            ],
            [
                'name'          => 'Lyon Part-Dieu',
                'address'       => '17 rue du Docteur Bouchut',
                'postal_code'   => '69003',
                'city'          => 'Lyon',
                'phone'         => '+33.4.72.60.00.00',
                'opening_hours' => $hours,
            ],
            [
                'name'          => 'Lyon Confluence',
                'address'       => '112 cours Charlemagne',
                'postal_code'   => '69002',
                'city'          => 'Lyon',
                'phone'         => '+33.4.72.41.00.00',
                'opening_hours' => array_merge($hours, ['Sunday' => '10:00 - 19:00']),
            ],
            [
                'name'          => 'Marseille Grand Littoral',
                'address'       => '285 avenue du Capitaine Gèze',
                'postal_code'   => '13014',
                'city'          => 'Marseille',
                'phone'         => '+33.4.91.00.00.00',
                'opening_hours' => $hours,
            ],
            [
                'name'          => 'Bordeaux Mériadeck',
                'address'       => '16 rue Claude Bonnier',
                'postal_code'   => '33000',
                'city'          => 'Bordeaux',
                'phone'         => '+33.5.56.00.00.00',
                'opening_hours' => $hours,
            ],
            [
                'name'          => 'Toulouse Fenouillet',
                'address'       => 'Route de Grenade',
                'postal_code'   => '31150',
                'city'          => 'Toulouse',
                'phone'         => '+33.5.61.00.00.00',
                'opening_hours' => $hours,
            ],
            [
                'name'          => 'Nantes Atlantis',
                'address'       => 'Rue du Tertre',
                'postal_code'   => '44800',
                'city'          => 'Nantes',
                'phone'         => '+33.2.40.00.00.00',
                'opening_hours' => $hours,
            ],
        ];

        foreach ($stores as $store) {
            Store::create($store);
        }
    }
}
