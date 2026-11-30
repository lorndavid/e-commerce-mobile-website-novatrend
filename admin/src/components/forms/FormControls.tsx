import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}

export function FormField({ label, htmlFor, error, hint, required, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-semibold uppercase tracking-wider text-[#171A17]"
      >
        {label}
        {required && <span className="ml-1 text-red-700">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-[#666E67]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', ...props }, ref) => (
    <input
      ref={ref}
      className={`h-10 w-full border border-[#E5E8E3] bg-white px-3 text-xs text-[#171A17] placeholder:text-[#929892] transition-colors focus:border-[#164A36] focus:outline-none disabled:bg-[#F0F2EE] ${className}`}
      {...props}
    />
  )
);
TextInput.displayName = 'TextInput';

export const SelectInput = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = '', children, ...props }, ref) => (
    <select
      ref={ref}
      className={`h-10 w-full border border-[#E5E8E3] bg-white px-3 text-xs text-[#171A17] transition-colors focus:border-[#164A36] focus:outline-none ${className}`}
      {...props}
    >
      {children}
    </select>
  )
);
SelectInput.displayName = 'SelectInput';

export const TextareaInput = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className = '', ...props }, ref) => (
  <textarea
    ref={ref}
    className={`w-full border border-[#E5E8E3] bg-white p-3 text-xs text-[#171A17] placeholder:text-[#929892] transition-colors focus:border-[#164A36] focus:outline-none ${className}`}
    {...props}
  />
));
TextareaInput.displayName = 'TextareaInput';
