import { Check } from 'lucide-react';

export type CheckoutFlowStep = 1 | 2 | 3;

/**
 * 48x48 badge for ABA PayWay hosted checkout selector and panel header.
 */
export function AbaPayWayBadgeIcon({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_3px_rgba(0,0,0,0.08)] ${className}`}
    >
      <rect width="48" height="48" fill="#004466" />
      <text
        x="22.5"
        y="22.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Inter, system-ui, -apple-system, sans-serif"
        fontWeight="800"
        fontSize="12"
        letterSpacing="0.5"
      >
        ABA
      </text>
      <rect x="36.8" y="10.5" width="2.3" height="5.2" rx="0.7" fill="#E1232E" />
      <text
        x="24"
        y="35.5"
        textAnchor="middle"
        fill="#00B2E3"
        fontFamily="Inter, system-ui, -apple-system, sans-serif"
        fontWeight="800"
        fontSize="7.2"
        letterSpacing="0.9"
      >
        PAYWAY
      </text>
    </svg>
  );
}

interface CheckoutStepIndicatorProps {
  currentStep: CheckoutFlowStep;
  completed?: boolean;
}

/**
 * Clean 3-step checkout progress bar:
 * 1. Shipping -> 2. Payment -> 3. Complete
 */
export function CheckoutStepIndicator({
  currentStep,
  completed = false,
}: CheckoutStepIndicatorProps) {
  const steps: { id: CheckoutFlowStep; label: string }[] = [
    { id: 1, label: 'Shipping' },
    { id: 2, label: 'Payment' },
    { id: 3, label: 'Complete' },
  ];

  return (
    <nav
      aria-label="Checkout progress"
      className="mt-5 rounded-2xl border border-[#E8ECF2] bg-[#F8FAFC] px-4 py-3 sm:px-6"
    >
      <ol className="flex items-center justify-between gap-2 sm:gap-4">
        {steps.map((step, index) => {
          const isDone = completed || currentStep > step.id;
          const isCurrent = !completed && currentStep === step.id;

          return (
            <li key={step.id} className="flex flex-1 items-center gap-2.5">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  isDone
                    ? 'bg-[#164A36] text-white'
                    : isCurrent
                    ? 'bg-[#005A7C] text-white ring-4 ring-[#005A7C]/15'
                    : 'border border-[#CBD5E1] bg-white text-[#64748B]'
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5 stroke-[2.75]" /> : step.id}
              </span>

              <span
                className={`truncate text-xs font-semibold sm:text-[13px] ${
                  isDone
                    ? 'text-[#164A36]'
                    : isCurrent
                    ? 'text-[#0F172A]'
                    : 'text-[#64748B]'
                }`}
              >
                {step.label}
              </span>

              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-[2px] flex-1 rounded-full ${
                    currentStep > step.id || completed ? 'bg-[#164A36]/40' : 'bg-[#E2E8F0]'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
