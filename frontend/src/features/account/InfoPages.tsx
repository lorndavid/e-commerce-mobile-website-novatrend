import { useState, type FormEvent } from 'react';
import { ShieldCheck, MapPin, Phone, Mail, Clock } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { PageMeta } from '../../components/common/PageMeta';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { FormField, Input, Textarea } from '../../components/common/FormControls';
import { useToastStore } from '../../stores/toast-store';

export function AboutPage() {
  return (
    <div className="bg-white py-10 sm:py-14">
      <PageMeta
        title="About NovaTrend Cambodia"
        description="NovaTrend is Cambodia's dedicated B2C beauty and skincare retailer with climate-controlled, FEFO batch-managed inventory."
      />
      <Container>
        <Breadcrumbs items={[{ label: 'About NovaTrend' }]} />
        <div className="mx-auto max-w-3xl space-y-6 border border-[#E7EAE7] bg-white p-8 sm:p-12">
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#164A36]">
            OUR STANDARD IN CAMBODIA
          </span>
          <h1 className="text-3xl font-medium tracking-[-0.02em] text-[#111111]">
            Authentic International Beauty, Managed with Clinical Integrity.
          </h1>
          <p className="text-sm leading-relaxed text-[#5F665F]">
            NovaTrend was founded in Phnom Penh to solve a critical challenge for skincare and cosmetics shoppers in Cambodia: certainty of authenticity, storage temperature, and shelf-life freshness.
          </p>
          <p className="text-sm leading-relaxed text-[#5F665F]">
            Unlike marketplaces that rely on unverified third-party sellers, NovaTrend owns and operates its own inventory. Every product variant is received through batch-logged purchase receipts with strict manufacture and expiry date verification, and allocated using FEFO (First Expired, First Out) quality control.
          </p>
          <div className="grid grid-cols-1 gap-4 border-t border-[#E7EAE7] pt-6 sm:grid-cols-3">
            <div className="bg-[#FAFBFA] p-4 border border-[#E7EAE7]">
              <ShieldCheck className="h-5 w-5 text-[#164A36]" />
              <h2 className="mt-2 text-xs font-medium uppercase tracking-[0.1em] text-[#111111]">
                100% Owned Stock
              </h2>
              <p className="mt-1 text-xs text-[#5F665F]">
                Direct warehouse fulfillment from Phnom Penh.
              </p>
            </div>
            <div className="bg-[#FAFBFA] p-4 border border-[#E7EAE7]">
              <Clock className="h-5 w-5 text-[#164A36]" />
              <h2 className="mt-2 text-xs font-medium uppercase tracking-[0.1em] text-[#111111]">
                FEFO Expiry Control
              </h2>
              <p className="mt-1 text-xs text-[#5F665F]">
                Automated exclusion of expired or near-expiry batches.
              </p>
            </div>
            <div className="bg-[#FAFBFA] p-4 border border-[#E7EAE7]">
              <MapPin className="h-5 w-5 text-[#164A36]" />
              <h2 className="mt-2 text-xs font-medium uppercase tracking-[0.1em] text-[#111111]">
                25 Provinces
              </h2>
              <p className="mt-1 text-xs text-[#5F665F]">
                Nationwide Cambodia courier delivery with tracking.
              </p>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}

export function ContactPage() {
  const pushToast = useToastStore((s) => s.pushToast);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    pushToast({
      type: 'success',
      title: 'Message received by NovaTrend Customer Care',
      description: 'Our Phnom Penh beauty concierge will respond within 1 business day.',
    });
    setName('');
    setContact('');
    setMessage('');
  };

  return (
    <div className="bg-white py-10 sm:py-14">
      <PageMeta title="Contact Customer Care" />
      <Container>
        <Breadcrumbs items={[{ label: 'Contact Us' }]} />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="border border-[#E7EAE7] bg-[#F1F6F3] p-8 lg:col-span-5">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#111111]">
              NovaTrend Beauty Concierge
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#5F665F]">
              Need skincare routine advice or assistance with an existing Cambodia delivery? Reach out to our team.
            </p>
            <div className="mt-6 space-y-4 text-xs text-[#111111]">
              <p className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#164A36]" />
                <span>Street 51, Boeung Keng Kang 1, Phnom Penh, Cambodia</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#164A36]" />
                <span>+855 (0) 23 999 888 (Mon–Sat, 8:30 AM – 6:00 PM ICT)</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#164A36]" />
                <span>concierge@novatrend.com.kh</span>
              </p>
            </div>
          </div>

          <div className="border border-[#E7EAE7] bg-white p-8 lg:col-span-7">
            <h2 className="text-lg font-medium text-[#111111]">Send an Inquiry</h2>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <FormField label="Your Name" htmlFor="cnt-name" required>
                <Input
                  id="cnt-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </FormField>
              <FormField label="Email or Phone Number" htmlFor="cnt-contact" required>
                <Input
                  id="cnt-contact"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                />
              </FormField>
              <FormField label="Message" htmlFor="cnt-msg" required>
                <Textarea
                  id="cnt-msg"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </FormField>
              <button
                type="submit"
                className="h-11 bg-[#164A36] px-7 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#103D2D]"
              >
                Send Message
              </button>
            </form>
          </div>
        </div>
      </Container>
    </div>
  );
}

interface PolicyPageProps {
  type: 'shipping' | 'returns' | 'privacy' | 'terms';
}

export function PolicyPage({ type }: PolicyPageProps) {
  const contentMap = {
    shipping: {
      title: 'Cambodia Shipping & Delivery Policy',
      paragraphs: [
        'All orders are picked, batch-verified via FEFO, and packed at our climate-controlled facility in Phnom Penh.',
        'Standard delivery across Phnom Penh takes 1 business day. Provincial deliveries across Cambodia (Siem Reap, Battambang, Preah Sihanouk, Kampot, and all 25 provinces) take 1–3 business days via our third-party courier partners (J&T Express Cambodia and Vireak Buntham Express).',
        'Every shipment includes a unique tracking number accessible on our Track Order page.',
      ],
    },
    returns: {
      title: 'Return, Exchange & Quality Guarantee Policy',
      paragraphs: [
        'For hygiene and dermatological safety, opened skincare and cosmetics cannot be returned unless damaged in transit or defective.',
        'Unopened items in their original sealed packaging may be returned within 7 days of delivery.',
        'Because every order item is linked to a specific FEFO inventory batch reservation, please include your Order Number (NT-YYYYMMDD-XXXXXX) when contacting Customer Care.',
      ],
    },
    privacy: {
      title: 'Privacy & Data Protection Policy',
      paragraphs: [
        'NovaTrend collects only the contact and delivery information required to fulfill your orders in Cambodia (name, phone number, email address, and shipping destination).',
        'Uploaded bank transfer payment proofs are stored strictly on private non-public storage and are accessible only to authorized payment verification staff.',
        'We never store raw payment card numbers or secret banking credentials.',
      ],
    },
    terms: {
      title: 'Terms of Service',
      paragraphs: [
        'All prices are accounted in USD ($) with real-time KHR (៛) display conversion using NovaTrend’s official exchange rate.',
        'Product availability and promotional coupons are validated authoritatively on the server at the moment of checkout.',
        'By placing an order on NovaTrend Cambodia, you confirm that your provided delivery phone number or email is reachable for courier coordination.',
      ],
    },
  };

  const policy = contentMap[type];

  return (
    <div className="bg-white py-10 sm:py-14">
      <PageMeta title={policy.title} />
      <Container>
        <Breadcrumbs items={[{ label: policy.title }]} />
        <div className="mx-auto max-w-3xl space-y-4 border border-[#E7EAE7] bg-white p-8 sm:p-12">
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#111111] sm:text-3xl">
            {policy.title}
          </h1>
          {policy.paragraphs.map((p, idx) => (
            <p key={idx} className="text-sm leading-relaxed text-[#5F665F]">
              {p}
            </p>
          ))}
        </div>
      </Container>
    </div>
  );
}
