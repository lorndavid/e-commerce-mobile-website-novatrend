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
import { StatusBadge } from '../../components/ui/StatusBadge';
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

  const defaultExpiry = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const [supplierId, setSupplierId] = useState<number>(0);
  const [receiptNumber, setReceiptNumber] = useState(
    () => `PR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`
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

  // Also fetch purchase_receive stock movements from the database to display confirmed receiving history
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
      setReceiptNumber(
        `PR-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Receipts & Stock Receiving"
        subtitle="Two-stage receiving governance: Save as Draft for review, then Confirm to create FEFO batches and increase sellable stock."
      />

      {/* Stage 1: Create Draft Purchase Receipt Form */}
      <form
        onSubmit={handleCreateSubmit}
        className="space-y-5 border border-[#E5E8E3] bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E8E3] pb-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[#164A36]" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
              New Stock Purchase Receipt (Saves as Draft)
            </h2>
          </div>
          <span className="text-xs text-[#666E67]">
            Estimated Total Cost:{' '}
            <strong className="text-[#164A36]">
              {formatMoney(draftSubtotal.toFixed(2))}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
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

          <FormField label="Supplier Reference Invoice" htmlFor="po-invoice">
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

        {/* Line Items */}
        <div className="space-y-3 border-t border-[#E5E8E3] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171A17]">
              2. Batch Line Items (Expiry Date Must Be in the Future)
            </h3>
            <button
              type="button"
              onClick={addLineItem}
              className="inline-flex items-center gap-1 border border-[#164A36] px-3 py-1.5 text-xs font-semibold text-[#164A36] hover:bg-[#164A36] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Variant Batch Line</span>
            </button>
          </div>

          {items.length === 0 ? (
            <div className="border border-dashed border-[#E5E8E3] bg-[#F7F8F6] p-6 text-center text-xs text-[#666E67]">
              Click &ldquo;Add Variant Batch Line&rdquo; to enter product variants, batch numbers, expiry dates, quantities, and unit costs.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 border border-[#E5E8E3] bg-[#F7F8F6] p-3.5 sm:grid-cols-12"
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
                      className="mb-0.5 inline-flex h-10 w-10 items-center justify-center border border-[#E5E8E3] bg-white text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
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

        <div className="flex items-center justify-between border-t border-[#E5E8E3] pt-4">
          <p className="flex items-center gap-1.5 text-xs text-[#666E67]">
            <ShieldCheck className="h-4 w-4 text-[#164A36]" />
            <span>
              Saving a Draft receipt does not alter live inventory until confirmed by authorized staff.
            </span>
          </p>
          <button
            type="submit"
            disabled={items.length === 0 || createDraftMutation.isPending}
            className="h-10 bg-[#164A36] px-6 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D] disabled:opacity-50"
          >
            {createDraftMutation.isPending ? 'Saving Draft...' : 'Save Draft Purchase Receipt'}
          </button>
        </div>
      </form>

      {/* Stage 2: Review & Confirm Purchase Receipts */}
      {sessionReceipts.length > 0 && (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="border-b border-[#E5E8E3] px-5 py-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
              Created Purchase Receipts (Review & Confirm)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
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
              <tbody className="divide-y divide-[#E5E8E3]">
                {sessionReceipts.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F7F8F6]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                      {r.receipt_number}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#171A17]">
                      {r.supplier?.name ?? `Supplier #${r.supplier_id}`}
                    </td>
                    <td className="px-4 py-3 text-[#666E67]">
                      {formatPhnomPenhDate(r.received_date)}
                    </td>
                    <td className="px-4 py-3">
                      {r.items?.length ?? 0} batch line(s)
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#171A17]">
                      {formatMoney(r.total_cost)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'draft' && canConfirm ? (
                        <button
                          type="button"
                          disabled={confirmMutation.isPending}
                          onClick={() => confirmMutation.mutate(r.id)}
                          className="inline-flex items-center gap-1.5 bg-[#164A36] px-3 py-1.5 text-xs font-semibold uppercase text-white hover:bg-[#103D2D]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Confirm & Receive Stock</span>
                        </button>
                      ) : (
                        <span className="font-semibold text-[#164A36]">
                          Confirmed ({formatPhnomPenhDateTime(r.confirmed_at)})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirmed Stock Receiving Ledger from Database */}
      <div className="border border-[#E5E8E3] bg-white">
        <div className="border-b border-[#E5E8E3] px-5 py-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#171A17]">
            Confirmed Purchase Receipt Batch Ledger (Database History)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
              <tr>
                <th className="px-4 py-3">Confirmed At (ICT)</th>
                <th className="px-4 py-3">Receipt Reference</th>
                <th className="px-4 py-3">Product & Variant</th>
                <th className="px-4 py-3">Batch #</th>
                <th className="px-4 py-3">Received Qty</th>
                <th className="px-4 py-3">Confirmed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E8E3]">
              {(movementsData?.movements ?? []).map((m) => (
                <tr key={m.id} className="hover:bg-[#F7F8F6]">
                  <td className="px-4 py-3 text-[#666E67]">
                    {formatPhnomPenhDateTime(m.created_at)}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#171A17]">
                    {m.reason}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-[#171A17]">
                      {m.variant?.product?.name}
                    </span>{' '}
                    ({m.variant?.variant_name})
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#164A36]">
                    {m.batch?.batch_number}
                  </td>
                  <td className="px-4 py-3 font-bold text-[#164A36]">
                    +{m.quantity_change} units
                  </td>
                  <td className="px-4 py-3 text-[#666E67]">
                    {m.performer?.name ?? 'Inventory Staff'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
