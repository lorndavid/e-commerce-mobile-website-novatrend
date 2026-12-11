import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Trash2,
  CheckCircle2,
  FileSpreadsheet,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog } from '../../components/ui/Overlays';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { purchaseApi } from '../../services/purchase-api';
import { supplierApi } from '../../services/supplier-api';
import { productApi } from '../../services/product-api';
import { inventoryApi } from '../../services/inventory-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import { formatPhnomPenhDate, formatPhnomPenhDateTime } from '../../utils/date';
import type { PurchaseReceipt } from '../../types/admin';

interface DraftLineItem {
  product_variant_id: number;
  batch_number: string;
  manufacture_date: string;
  expiry_date: string;
  quantity: number;
  unit_cost: string;
}

export function PurchaseReceiptsPage() {
  const { formatMoney } = useAdminCurrency();
  const { hasPermission } = usePermissions();
  const canConfirm = hasPermission('purchase_receipts.confirm');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [sessionReceipts, setSessionReceipts] = useState<PurchaseReceipt[]>(() =>
    purchaseApi.getRecentReceipts()
  );
  const [confirmReceiptTarget, setConfirmReceiptTarget] = useState<PurchaseReceipt | null>(null);

  const defaultExpiry = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const [supplierId, setSupplierId] = useState<number>(0);
  const [receiptNumber, setReceiptNumber] = useState(
    () =>
      `PR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
        100 + Math.random() * 900
      )}`
  );
  const [referenceInvoice, setReferenceInvoice] = useState('');
  const [receivedDate, setReceivedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftLineItem[]>([]);

  const { data: suppliersData } = useQuery({
    queryKey: ['admin-suppliers-po'],
    queryFn: () => supplierApi.getSuppliers(),
  });
  const suppliers = suppliersData?.suppliers ?? [];

  const { data: productsData } = useQuery({
    queryKey: ['admin-products-po'],
    queryFn: () => productApi.getProducts({ per_page: 50 }),
  });

  const allVariants = (productsData?.products ?? []).flatMap((p) =>
    (p.variants ?? []).map((v) => ({
      id: v.id,
      sku: v.sku,
      label: `${p.name} — ${v.variant_name} (${v.sku})`,
      defaultCost: v.cost_price ?? '8.00',
    }))
  );

  const { data: receiptsData } = useQuery({
    queryKey: ['admin-purchase-receipts'],
    queryFn: () => purchaseApi.getReceipts(),
  });
  const serverReceipts = receiptsData?.receipts ?? [];
  const visibleReceipts = serverReceipts.length > 0 ? serverReceipts : sessionReceipts;
  const { data: movementsData } = useQuery({
    queryKey: ['admin-purchase-movements'],
    queryFn: () => inventoryApi.getMovements({ movement_type: 'purchase_receive' }),
  });

  const addLineItem = () => {
    const firstVar = allVariants[0];
    setItems((prev) => [
      ...prev,
      {
        product_variant_id: firstVar?.id ?? 1,
        batch_number: `BATCH-${Date.now().toString().slice(-5)}`,
        manufacture_date: new Date().toISOString().slice(0, 10),
        expiry_date: defaultExpiry,
        quantity: 20,
        unit_cost: firstVar?.defaultCost ?? '9.50',
      },
    ]);
  };

  const createDraftMutation = useMutation({
    mutationFn: async () => {
      const chosenSupplierId = supplierId || suppliers[0]?.id;
      if (!chosenSupplierId) throw new Error('Please select a supplier.');
      if (items.length === 0) throw new Error('Please add at least one product variant line item.');

      return purchaseApi.createDraftReceipt({
        supplier_id: Number(chosenSupplierId),
        receipt_number: receiptNumber.trim(),
        reference_invoice: referenceInvoice.trim() || undefined,
        received_date: receivedDate,
        currency: 'USD',
        notes: notes.trim() || undefined,
        items: items.map((i) => ({
          product_variant_id: Number(i.product_variant_id),
          batch_number: i.batch_number.trim(),
          manufacture_date: i.manufacture_date || undefined,
          expiry_date: i.expiry_date,
          quantity: Number(i.quantity),
          unit_cost: i.unit_cost,
        })),
      });
    },
    onSuccess: (created) => {
      setSessionReceipts(purchaseApi.getRecentReceipts());
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-receipts'] });
      setReceiptNumber(
        `PR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
          100 + Math.random() * 900
        )}`
      );
      setItems([]);
      pushToast({
        type: 'success',
        title: `Draft Purchase Receipt ${created.receipt_number} saved`,
        description: 'Draft receipts do NOT increase inventory until confirmed.',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to create draft receipt',
        description: extractApiError(err),
      });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (receiptId: number) => purchaseApi.confirmReceipt(receiptId),
    onSuccess: (confirmed) => {
      setSessionReceipts(purchaseApi.getRecentReceipts());
      setConfirmReceiptTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-receipts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-batches'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-movements'] });
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      pushToast({
        type: 'success',
        title: `Receipt ${confirmed.receipt_number} CONFIRMED`,
        description: 'Inventory batches created and available FEFO stock increased.',
      });
    },
    onError: (err) => {
      setConfirmReceiptTarget(null);
      pushToast({
        type: 'error',
        title: 'Confirmation failed',
        description: extractApiError(err),
      });
    },
  });

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    createDraftMutation.mutate();
  };

  const draftSubtotal = items.reduce(
    (sum, i) => sum + Number(i.quantity || 0) * Number(i.unit_cost || 0),
    0
  );

  const draftCount = visibleReceipts.filter((r) => r.status === 'draft').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Receipts"
        subtitle="Structured FEFO stock intake: 1. Supplier → 2. Variants & Costs → 3. Batch & Expiry → 4. Draft Review → 5. Confirm Receipt."
      />

      {/* Structured Receiving Progress Guide */}
      <div className="grid grid-cols-2 gap-2 border border-[#E5E9E5] bg-white p-3.5 text-[11px] sm:grid-cols-6">
        {[
          { step: '1. Supplier', done: Boolean(supplierId || suppliers.length > 0) },
          { step: '2. Variants', done: items.length > 0 },
          { step: '3. Qty & Cost', done: items.length > 0 },
          { step: '4. Batch & Expiry', done: items.every((i) => i.batch_number && i.expiry_date) && items.length > 0 },
          { step: '5. Draft Review', done: draftCount > 0 },
          { step: '6. Confirm Receipt', done: visibleReceipts.some((r) => r.status === 'confirmed') },
        ].map((item) => (
          <div
            key={item.step}
            className={`border px-2.5 py-2 font-medium ${
              item.done
                ? 'border-[#164A36]/30 bg-[#F1F6F3] text-[#164A36]'
                : 'border-[#E5E9E5] bg-[#F7F8F7] text-[#606760]'
            }`}
          >
            {item.step}
          </div>
        ))}
      </div>

      {/* Stage 1: Create Draft Purchase Receipt Form */}
      <Card>
        <form onSubmit={handleCreateSubmit}>
          <CardHeader
            title="Stage 1 — Create Draft Purchase Receipt"
            subtitle="Draft receipts require confirmation before increasing sellable stock."
            action={
              <span className="flex items-center gap-1.5 text-xs text-[#606760]">
                <FileSpreadsheet className="h-4 w-4 text-[#164A36]" />
                <span>Estimated Total:</span>
                <strong className="tabular-nums text-[#164A36]">
                  {formatMoney(draftSubtotal.toFixed(2))}
                </strong>
              </span>
            }
          />
          <CardBody className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="1. Select Supplier" htmlFor="po-supplier" required>
                <SelectInput
                  id="po-supplier"
                  value={supplierId || suppliers[0]?.id || ''}
                  onChange={(e) => setSupplierId(Number(e.target.value))}
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <FormField label="Receipt Number" htmlFor="po-number" required>
                <TextInput
                  id="po-number"
                  required
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                />
              </FormField>

              <FormField label="Supplier Invoice Ref" htmlFor="po-invoice">
                <TextInput
                  id="po-invoice"
                  value={referenceInvoice}
                  onChange={(e) => setReferenceInvoice(e.target.value)}
                  placeholder="e.g. INV-KR-2026-09"
                />
              </FormField>

              <FormField label="Received Date" htmlFor="po-date" required>
                <TextInput
                  id="po-date"
                  type="date"
                  required
                  value={receivedDate}
                  onChange={(e) => setReceivedDate(e.target.value)}
                />
              </FormField>
            </div>

            {/* Batch Line Items */}
            <div className="space-y-3 border-t border-[#E5E9E5] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#111111]">
                  2–4. Variants, Quantities, Costs, Batch Numbers & Future Expiry
                </h3>
                <Button
                  size="sm"
                  variant="soft"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={addLineItem}
                >
                  Add Variant Batch Line
                </Button>
              </div>

              {items.length === 0 ? (
                <div className="border border-dashed border-[#E5E9E5] bg-[#F7F8F7] p-6 text-center text-xs text-[#606760]">
                  Click &ldquo;Add Variant Batch Line&rdquo; to enter product variants, batch numbers, expiry dates, quantities, and unit costs.
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-[#F7F8F7] p-3.5 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4">
                        <FormField label="Product Variant" required>
                          <SelectInput
                            value={item.product_variant_id}
                            onChange={(e) => {
                              const copy = [...items];
                              copy[idx].product_variant_id = Number(e.target.value);
                              setItems(copy);
                            }}
                          >
                            {allVariants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.label}
                              </option>
                            ))}
                          </SelectInput>
                        </FormField>
                      </div>

                      <div className="sm:col-span-2">
                        <FormField label="Batch Number" required>
                          <TextInput
                            required
                            value={item.batch_number}
                            onChange={(e) => {
                              const copy = [...items];
                              copy[idx].batch_number = e.target.value;
                              setItems(copy);
                            }}
                          />
                        </FormField>
                      </div>

                      <div className="sm:col-span-2">
                        <FormField label="Expiry Date" required>
                          <TextInput
                            type="date"
                            required
                            value={item.expiry_date}
                            onChange={(e) => {
                              const copy = [...items];
                              copy[idx].expiry_date = e.target.value;
                              setItems(copy);
                            }}
                          />
                        </FormField>
                      </div>

                      <div className="sm:col-span-2">
                        <FormField label="Quantity" required>
                          <TextInput
                            type="number"
                            min="1"
                            required
                            value={item.quantity}
                            onChange={(e) => {
                              const copy = [...items];
                              copy[idx].quantity = Number(e.target.value);
                              setItems(copy);
                            }}
                          />
                        </FormField>
                      </div>

                      <div className="flex items-end gap-2 sm:col-span-2">
                        <div className="flex-1">
                          <FormField label="Unit Cost ($)" required>
                            <TextInput
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              value={item.unit_cost}
                              onChange={(e) => {
                                const copy = [...items];
                                copy[idx].unit_cost = e.target.value;
                                setItems(copy);
                              }}
                            />
                          </FormField>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove line"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E9E5] bg-white text-red-700 hover:border-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <FormField label="Receipt Notes (Optional)" htmlFor="po-notes">
              <TextareaInput
                id="po-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Inspection notes or air-freight airwaybill reference..."
              />
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E9E5] pt-4">
              <p className="flex items-center gap-1.5 text-xs text-[#606760]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#164A36]" />
                <span>
                  Draft receipts can be reviewed below before confirming batch creation.
                </span>
              </p>
              <Button
                type="submit"
                disabled={items.length === 0 || createDraftMutation.isPending}
              >
                {createDraftMutation.isPending
                  ? 'Saving Draft...'
                  : '5. Save Draft Purchase Receipt'}
              </Button>
            </div>
          </CardBody>
        </form>
      </Card>

      {/* Stage 2: Review & Confirm Purchase Receipts */}
      {visibleReceipts.length > 0 && (
        <Card>
          <CardHeader
            title="Stage 2 — Review Draft & Confirmed Receipts"
            subtitle="Only Confirmed receipts allocate inventory batches."
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E9E5] bg-[#F7F8F7] text-[11px] font-medium uppercase tracking-[0.06em] text-[#606760]">
                <tr>
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Received Date</th>
                  <th className="px-4 py-3">Batches</th>
                  <th className="px-4 py-3">Total Cost</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E5]">
                {visibleReceipts.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-[#F4F7F5]/65">
                    <td className="px-4 py-3 font-mono font-medium text-[#164A36]">
                      {r.receipt_number}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#111111]">
                      {r.supplier?.name ?? `Supplier #${r.supplier_id}`}
                    </td>
                    <td className="px-4 py-3 text-[#606760]">
                      {formatPhnomPenhDate(r.received_date)}
                    </td>
                    <td className="tabular-nums px-4 py-3">
                      {r.items?.length ?? 0} batch line(s)
                    </td>
                    <td className="tabular-nums px-4 py-3 font-semibold text-[#111111]">
                      {formatMoney(r.total_cost)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'draft' && canConfirm ? (
                        <Button
                          size="sm"
                          disabled={confirmMutation.isPending}
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          onClick={() => setConfirmReceiptTarget(r)}
                        >
                          6. Confirm & Receive
                        </Button>
                      ) : (
                        <span className="font-medium text-[#164A36]">
                          Confirmed ({formatPhnomPenhDateTime(r.confirmed_at)})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Confirmed Stock Receiving Ledger from Database */}
      <Card>
        <CardHeader title="Confirmed Purchase Receipt Batch Ledger (Database History)" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E9E5] bg-[#F7F8F7] text-[11px] font-medium uppercase tracking-[0.06em] text-[#606760]">
              <tr>
                <th className="px-4 py-3">Confirmed At (ICT)</th>
                <th className="px-4 py-3">Receipt Reference</th>
                <th className="px-4 py-3">Product & Variant</th>
                <th className="px-4 py-3">Batch #</th>
                <th className="px-4 py-3">Received Qty</th>
                <th className="px-4 py-3">Confirmed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9E5]">
              {(movementsData?.movements ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#606760]">
                    No confirmed receiving movements recorded yet.
                  </td>
                </tr>
              ) : (
                (movementsData?.movements ?? []).map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-[#F4F7F5]/65">
                    <td className="px-4 py-3 text-[#606760]">
                      {formatPhnomPenhDateTime(m.created_at)}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#111111]">{m.reason}</td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-[#111111]">
                        {m.variant?.product?.name}
                      </span>{' '}
                      <span className="text-[#606760]">({m.variant?.variant_name})</span>
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-[#164A36]">
                      {m.batch?.batch_number}
                    </td>
                    <td className="tabular-nums px-4 py-3 font-semibold text-[#164A36]">
                      +{m.quantity_change} units
                    </td>
                    <td className="px-4 py-3 text-[#606760]">
                      {m.performer?.name ?? 'Inventory Staff'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        isOpen={Boolean(confirmReceiptTarget)}
        onClose={() => setConfirmReceiptTarget(null)}
        onConfirm={() =>
          confirmReceiptTarget && confirmMutation.mutate(confirmReceiptTarget.id)
        }
        title="Confirm Purchase Receipt & Create Batches"
        description={`Confirm receipt ${confirmReceiptTarget?.receipt_number ?? ''} (${formatMoney(
          confirmReceiptTarget?.total_cost ?? '0.00'
        )})? This locks the receipt and adds sellable FEFO batch stock.`}
        confirmLabel="Confirm & Receive Stock"
        isPending={confirmMutation.isPending}
      />
    </div>
  );
}
