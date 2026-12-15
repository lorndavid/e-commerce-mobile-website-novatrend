<?php

namespace App\Modules\Catalog\Models;

use Illuminate\Database\Eloquent\Model;

class Page extends Model
{
    protected $fillable = [
        'title',
        'title_km',
        'slug',
        'eyebrow',
        'meta_description',
        'content',
        'content_km',
        'locale',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'is_published' => 'boolean',
        ];
    }

    /**
     * Canonical bilingual defaults for core storefront trust & policy pages.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function defaultSeeds(): array
    {
        return [
            [
                'slug' => 'about',
                'eyebrow' => 'OUR STANDARD IN CAMBODIA',
                'title' => 'Authentic International Beauty, Managed with Clinical Integrity.',
                'title_km' => 'ផលិតផលថែរក្សាស្បែកអន្តរជាតិសុទ្ធ គ្រប់គ្រងដោយស្តង់ដារគុណភាពខ្ពស់។',
                'meta_description' => 'NovaTrend is Cambodia\'s dedicated Korean and French skincare retailer with climate-controlled, FEFO batch-verified inventory.',
                'content' => "NovaTrend was founded in Phnom Penh to solve a critical challenge for skincare and cosmetics shoppers in Cambodia: certainty of authenticity, storage temperature, and shelf-life freshness.\n\nUnlike marketplaces that rely on unverified third-party sellers, NovaTrend owns and operates its own inventory. Every product variant is received through batch-logged purchase receipts with strict manufacture and expiry date verification, and allocated using FEFO (First Expired, First Out) quality control.\n\nOur climate-controlled warehouse dispatches orders daily across Phnom Penh and all 25 Cambodian provinces.",
                'content_km' => "NovaTrend ត្រូវបានបង្កើតឡើងនៅរាជធានីភ្នំពេញ ដើម្បីផ្តល់ទំនុកចិត្តខ្ពស់លើផលិតផលថែរក្សាស្បែកកូរ៉េ និងបារាំងសុទ្ធ ១០០% ជូនអតិថិជនទូទាំងប្រទេសកម្ពុជា។\n\nរាល់ផលិតផលទាំងអស់ត្រូវបានត្រួតពិនិត្យកាលបរិច្ឆេទផលិត និងថ្ងៃផុតកំណត់យ៉ាងតឹងរឹងតាមស្តង់ដារ FEFO និងរក្សាទុកក្នុងឃ្លាំងមានសីតុណ្ហភាពត្រជាក់សមស្រប។",
                'locale' => 'en',
                'is_published' => true,
            ],
            [
                'slug' => 'shipping',
                'eyebrow' => 'NATIONWIDE CAMBODIA COURIER',
                'title' => 'Cambodia Shipping & Delivery Policy',
                'title_km' => 'គោលការណ៍ដឹកជញ្ជូនទូទាំងប្រទេសកម្ពុជា',
                'meta_description' => 'Same-day Phnom Penh express dispatch and 1-3 day nationwide courier coverage across all 25 provinces.',
                'content' => "All orders are picked, batch-verified via FEFO, and packed at our climate-controlled facility in Phnom Penh.\n\nStandard delivery across Phnom Penh takes 1 business day. Provincial deliveries across Cambodia (Siem Reap, Battambang, Preah Sihanouk, Kampot, and all 25 provinces) take 1–3 business days via our third-party courier partners.\n\nEvery shipment includes a unique tracking number accessible on our Track Order page and in your Mobile Orders tab.",
                'content_km' => "រាល់ការបញ្ជាទិញត្រូវបានវេចខ្ចប់ដោយប្រុងប្រយ័ត្ននៅភ្នំពេញ និងដឹកជញ្ជូនទូទាំង ២៥ ខេត្ត-ក្រុង ក្នុងរយៈពេល ១ ថ្ងៃសម្រាប់ភ្នំពេញ និង ១–៣ ថ្ងៃធ្វើការសម្រាប់តាមបណ្តាខេត្ត។\n\nការបញ្ជាទិញនីមួយៗមានលេខតាមដានឥវ៉ាន់សម្រាប់ពិនិត្យស្ថានភាពដឹកជញ្ជូនភ្លាមៗ។",
                'locale' => 'en',
                'is_published' => true,
            ],
            [
                'slug' => 'returns',
                'eyebrow' => 'AUTHENTICITY GUARANTEE',
                'title' => 'Return, Exchange & Quality Guarantee Policy',
                'title_km' => 'គោលការណ៍ប្តូរ ឬសងប្រាក់វិញ និងធានាគុណភាព',
                'meta_description' => 'Unopened skincare returns within 7 days and replacement guarantee for transit damage.',
                'content' => "For hygiene and dermatological safety, opened skincare and cosmetics cannot be returned unless damaged in transit or defective.\n\nUnopened items in their original sealed packaging may be returned within 7 days of delivery.\n\nBecause every order item is linked to a specific batch reservation, please include your Order Number (NT-YYYYMMDD-XXXXXX) when contacting Customer Care.",
                'content_km' => "ដើម្បីធានាសុវត្ថិភាពស្បែក និងអនាម័យ ផលិតផលដែលបានបើកប្រើប្រាស់ហើយមិនអាចប្តូរវិញបានទេ លើកលែងតែមានបញ្ហាខូចខាតក្នុងពេលដឹកជញ្ជូន។\n\nផលិតផលដែលនៅមានសភាពដើម និងមិនទាន់បើកអាចស្នើសុំប្តូរវិញបានក្នុងរយៈពេល ៧ ថ្ងៃក្រោយទទួលទំនិញ។",
                'locale' => 'en',
                'is_published' => true,
            ],
            [
                'slug' => 'privacy',
                'eyebrow' => 'DATA SECURITY',
                'title' => 'Privacy & Data Protection Policy',
                'title_km' => 'គោលការណ៍ឯកជនភាព និងការការពារទិន្នន័យ',
                'meta_description' => 'How NovaTrend Skin protects your contact details, encrypted tokens, and ABA PayWay transactions.',
                'content' => "NovaTrend collects only the contact and delivery information required to fulfill your orders in Cambodia (name, phone number, email address, and shipping destination).\n\nUploaded bank transfer payment proofs are stored strictly on private non-public storage and are accessible only to authorized payment verification staff.\n\nWe never store raw payment card numbers or secret banking credentials.",
                'content_km' => "NovaTrend ប្រមូលតែព័ត៌មានទំនាក់ទំនង និងអាសយដ្ឋានដឹកជញ្ជូនចាំបាច់សម្រាប់បំពេញការបញ្ជាទិញរបស់លោកអ្នកប៉ុណ្ណោះ។\n\nប្រព័ន្ធមិនរក្សាទុកលេខកាតធនាគារ ឬពាក្យសម្ងាត់ ABA Mobile របស់អតិថិជនឡើយ។",
                'locale' => 'en',
                'is_published' => true,
            ],
            [
                'slug' => 'terms',
                'eyebrow' => 'STOREFRONT TERMS',
                'title' => 'Terms of Service',
                'title_km' => 'លក្ខខណ្ឌនៃការប្រើប្រាស់សេវាកម្ម',
                'meta_description' => 'Terms governing USD/KHR checkout pricing, stock validation, and delivery coordination.',
                'content' => "All storefront product prices are listed and settled authoritatively in USD ($) with live ABA KHR reference conversions.\n\nProduct availability and promotional coupons are validated on the server at the moment of checkout.\n\nBy placing an order on NovaTrend Cambodia, you confirm that your provided delivery phone number or email is reachable for courier coordination.",
                'content_km' => "តម្លៃផលិតផលទាំងអស់ត្រូវបានកំណត់ជាប្រាក់ដុល្លារអាមេរិក (USD) ជាមួយការគណនាបន្ថែមប្រាក់រៀលតាមអត្រាប្តូរប្រាក់ ABA។\n\nស្តុកទំនិញ និងលេខកូដបញ្ចុះតម្លៃត្រូវបានផ្ទៀងផ្ទាត់ដោយស្វ័យប្រវត្តិលើម៉ាស៊ីនមេនៅពេលបញ្ជាទិញ។",
                'locale' => 'en',
                'is_published' => true,
            ],
        ];
    }

    public static function ensureDefaultsSeeded(): void
    {
        if (static::query()->exists()) {
            return;
        }

        foreach (static::defaultSeeds() as $seed) {
            static::query()->firstOrCreate(['slug' => $seed['slug']], $seed);
        }
    }
}
