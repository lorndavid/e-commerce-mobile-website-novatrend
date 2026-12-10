import 'package:flutter/material.dart';
import '../../core/l10n/nova_strings.dart';
import '../../core/theme/app_theme.dart';
import '../../models/cart_order_models.dart';
import 'checkout_section_widgets.dart';

/// All 25 Cambodian municipalities and provinces supported for delivery.
const List<String> cambodiaProvinces = [
  'Phnom Penh',
  'Siem Reap',
  'Preah Sihanouk',
  'Battambang',
  'Kampong Cham',
  'Kandal',
  'Kampot',
  'Kep',
  'Banteay Meanchey',
  'Kampong Chhnang',
  'Kampong Speu',
  'Kampong Thom',
  'Koh Kong',
  'Kratie',
  'Mondulkiri',
  'Oddar Meanchey',
  'Pailin',
  'Preah Vihear',
  'Prey Veng',
  'Pursat',
  'Ratanakiri',
  'Stung Treng',
  'Svay Rieng',
  'Takeo',
  'Tboung Khmum',
];

/// Step 1 shipping details card with saved-address picker and inline delivery form.
class CheckoutShippingSection extends StatelessWidget {
  const CheckoutShippingSection({
    super.key,
    required this.isTwoColForm,
    required this.savedAddresses,
    required this.selectedAddressId,
    required this.selectedProvince,
    required this.showNotes,
    required this.nameController,
    required this.phoneController,
    required this.emailController,
    required this.addressController,
    required this.notesController,
    required this.onSelectAddress,
    required this.onSelectProvince,
    required this.onShowNotes,
  });

  final bool isTwoColForm;
  final List<CustomerAddress> savedAddresses;
  final int? selectedAddressId;
  final String selectedProvince;
  final bool showNotes;
  final TextEditingController nameController;
  final TextEditingController phoneController;
  final TextEditingController emailController;
  final TextEditingController addressController;
  final TextEditingController notesController;
  final ValueChanged<int?> onSelectAddress;
  final ValueChanged<String> onSelectProvince;
  final VoidCallback onShowNotes;

  @override
  Widget build(BuildContext context) {
    final l10n = NovaStrings.of(context);
    final isNewAddress = selectedAddressId == null;
    final phoneLabel = isNewAddress
        ? l10n.phoneNumberLabel
        : l10n.phoneNumberLabel.replaceAll(' *', '');

    final nameField = TextFormField(
      controller: nameController,
      textInputAction: TextInputAction.next,
      decoration: InputDecoration(
        labelText: l10n.fullNameLabel,
        hintText: 'Sophea Chan',
      ),
      validator: (v) =>
          (v == null || v.trim().length < 2) ? 'Full name is required' : null,
    );

    final phoneField = TextFormField(
      controller: phoneController,
      keyboardType: TextInputType.phone,
      textInputAction: TextInputAction.next,
      decoration: InputDecoration(
        labelText: phoneLabel,
        hintText: '+855 12 888 999',
      ),
      validator: (v) {
        final hasPhone = v != null && v.trim().length >= 6;
        final hasEmail = emailController.text.trim().isNotEmpty;
        if (isNewAddress && !hasPhone) {
          return 'Phone number is required for delivery';
        }
        if (!hasPhone && !hasEmail) {
          return 'Phone number or email is required';
        }
        return null;
      },
    );

    final emailField = TextFormField(
      controller: emailController,
      keyboardType: TextInputType.emailAddress,
      textInputAction: TextInputAction.next,
      decoration: InputDecoration(
        labelText: l10n.emailOptionalLabel,
        hintText: 'sophea@example.com',
      ),
      validator: (v) {
        final val = v?.trim() ?? '';
        if (val.isEmpty) return null;
        if (!val.contains('@') || !val.contains('.')) {
          return 'Enter a valid email';
        }
        return null;
      },
    );

    final provinceDropdown = DropdownButtonFormField<String>(
      initialValue: cambodiaProvinces.contains(selectedProvince)
          ? selectedProvince
          : cambodiaProvinces.first,
      isExpanded: true,
      decoration: InputDecoration(labelText: l10n.provinceLabel),
      items: cambodiaProvinces
          .map(
            (prov) => DropdownMenuItem<String>(
              value: prov,
              child: Text(prov, overflow: TextOverflow.ellipsis),
            ),
          )
          .toList(),
      onChanged: (v) {
        if (v != null) onSelectProvince(v);
      },
    );

    return CheckoutSectionCard(
      stepLabel: l10n.stepShippingTitle,
      backgroundColor: Colors.white,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (savedAddresses.isNotEmpty) ...[
            for (final addr in savedAddresses)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: _AddressOptionTile(
                  selected: selectedAddressId == addr.id,
                  title:
                      '${addr.label} — ${addr.recipientName} (${addr.recipientPhone})',
                  subtitle: '${addr.addressLine1}, ${addr.cityProvince}',
                  onTap: () => onSelectAddress(addr.id),
                ),
              ),
            _AddressOptionTile(
              selected: isNewAddress,
              title: 'Use a new address',
              onTap: () => onSelectAddress(null),
            ),
            const SizedBox(height: 14),
          ],
          if (isTwoColForm) ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: nameField),
                const SizedBox(width: 14),
                Expanded(child: phoneField),
              ],
            ),
            const SizedBox(height: 14),
            if (isNewAddress)
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: emailField),
                  const SizedBox(width: 14),
                  Expanded(child: provinceDropdown),
                ],
              )
            else
              emailField,
          ] else ...[
            nameField,
            const SizedBox(height: 12),
            phoneField,
            const SizedBox(height: 12),
            emailField,
            if (isNewAddress) ...[
              const SizedBox(height: 12),
              provinceDropdown,
            ],
          ],
          if (isNewAddress) ...[
            const SizedBox(height: 14),
            TextFormField(
              controller: addressController,
              textInputAction: TextInputAction.done,
              decoration: InputDecoration(
                labelText: l10n.streetAddressLabel,
                hintText: 'House / Condo #, Street #',
              ),
              validator: (v) => (v == null || v.trim().length < 4)
                  ? 'Street & house address is required'
                  : null,
            ),
            const SizedBox(height: 8),
            if (showNotes)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: TextFormField(
                  controller: notesController,
                  maxLines: 2,
                  decoration: InputDecoration(
                    labelText: l10n.deliveryNotesLabel,
                    hintText: 'Preferred delivery hours or gate code',
                  ),
                ),
              )
            else
              TextButton(
                onPressed: onShowNotes,
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: const Text(
                  '+ Add delivery note (optional)',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: NovaColors.inkSecondary,
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _AddressOptionTile extends StatelessWidget {
  const _AddressOptionTile({
    required this.selected,
    required this.title,
    required this.onTap,
    this.subtitle,
  });

  final bool selected;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(NovaRadius.input),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(
          color: selected ? NovaColors.greenSoft : Colors.white,
          borderRadius: BorderRadius.circular(NovaRadius.input),
          border: Border.all(
            color: selected ? NovaColors.greenPrimary : NovaColors.border,
          ),
        ),
        child: Row(
          crossAxisAlignment: subtitle != null
              ? CrossAxisAlignment.start
              : CrossAxisAlignment.center,
          children: [
            Icon(
              selected ? Icons.radio_button_checked : Icons.radio_button_off,
              size: 18,
              color: selected ? NovaColors.greenPrimary : NovaColors.inkMuted,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: 12.5,
                      color: NovaColors.inkPrimary,
                    ),
                  ),
                  if (subtitle != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      subtitle!,
                      style: const TextStyle(
                        fontSize: 12,
                        color: NovaColors.inkSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Collapsed green reserved-order summary card displayed after checkout submission.
class CheckoutReservedOrderCard extends StatelessWidget {
  const CheckoutReservedOrderCard({super.key, required this.order});

  final OrderRecord order;

  @override
  Widget build(BuildContext context) {
    final details = [
      order.customerName,
      if (order.customerPhone != null && order.customerPhone!.isNotEmpty)
        order.customerPhone!,
      if (order.addressLine1.isNotEmpty) order.addressLine1,
    ].join(' · ');

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: NovaColors.greenSoft.withValues(alpha: 0.85),
        borderRadius: BorderRadius.circular(NovaRadius.card),
        border: Border.all(
          color: NovaColors.greenPrimary.withValues(alpha: 0.25),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.check_circle_outline_rounded,
                size: 17,
                color: NovaColors.greenPrimary,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Order ${order.orderNumber}',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: NovaColors.greenPrimary,
                  ),
                ),
              ),
              if (order.cityProvince.isNotEmpty) ...[
                const SizedBox(width: 8),
                Flexible(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.location_on_outlined,
                        size: 14,
                        color: NovaColors.greenPrimary,
                      ),
                      const SizedBox(width: 3),
                      Flexible(
                        child: Text(
                          order.cityProvince,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11.5,
                            color: NovaColors.greenPrimary,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
          if (details.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              details,
              style: const TextStyle(
                fontSize: 12.5,
                color: NovaColors.inkSecondary,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
