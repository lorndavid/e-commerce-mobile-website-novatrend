import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Truck,
  CircleDot,
} from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const normalized = (status || 'unknown').toLowerCase();
  const displayLabel = label ?? normalized.replace(/_/g, ' ');

  if (
    [
      'active',
      'paid',
      'confirmed',
      'delivered',
      'succeeded',
      'committed',
      'in_stock',
      'healthy',
    ].includes(normalized)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#164A36]/25 bg-[#F1F6F3] px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#164A36]">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{displayLabel}</span>
      </span>
    );
  }

  if (
    [
      'pending',
      'unpaid',
      'draft',
      'reserved',
      'near_expiry',
      'low_stock',
      'expiring_30d',
      'expiring_60d',
      'expiring_90d',
      'manual',
    ].includes(normalized)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-amber-700/25 bg-amber-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-amber-800">
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{displayLabel}</span>
      </span>
    );
  }

  if (
    [
      'processing',
      'packed',
      'shipped',
      'assigned',
      'picked_up',
      'in_transit',
      'out_for_delivery',
    ].includes(normalized)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-sky-700/25 bg-sky-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-sky-800">
        <Truck className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{displayLabel}</span>
      </span>
    );
  }

  if (
    [
      'failed',
      'cancelled',
      'expired',
      'out_of_stock',
      'suspended',
      'quarantined',
    ].includes(normalized)
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-red-700/25 bg-red-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-red-800">
        <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{displayLabel}</span>
      </span>
    );
  }

  if (['depleted', 'inactive', 'released', 'returned', 'refunded'].includes(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#E5E9E5] bg-[#F7F8F7] px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#606760]">
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{displayLabel}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 border border-[#E5E9E5] bg-[#F7F8F7] px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#111111]">
      <CircleDot className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
}
