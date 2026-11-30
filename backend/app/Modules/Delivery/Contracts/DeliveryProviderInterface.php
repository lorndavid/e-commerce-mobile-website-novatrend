<?php

namespace App\Modules\Delivery\Contracts;

use App\Modules\Delivery\Models\Shipment;
use App\Modules\Orders\Models\Order;

interface DeliveryProviderInterface
{
    public function providerCode(): string;

    public function buildTrackingUrl(Shipment $shipment): ?string;

    public function createDispatchedShipment(Order $order, array $data): array;
}
