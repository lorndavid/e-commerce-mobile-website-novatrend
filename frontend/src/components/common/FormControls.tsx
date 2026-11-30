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
      <label htmlFor={htmlFor} className="text-xs font-medium uppercase tracking-wider text-[#111111]">
        {label}
        {required && <span className="ml-1 text-[#B91C1C]">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-[#5F665F]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', ...props }, ref) => (
    <input
      ref={ref}
      className={`h-10 w-full rounded-lg border border-[#E7EAE7] bg-white px-3.5 text-sm text-[#111111] placeholder:text-[#858B85] transition-colors focus:border-[#164A36] focus:outline-none disabled:bg-[#FAFBFA] ${className}`}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = '', children, ...props }, ref) => (
    <select
      ref={ref}
      className={`h-10 w-full rounded-lg border border-[#E7EAE7] bg-white px-3.5 text-sm text-[#111111] transition-colors focus:border-[#164A36] focus:outline-none ${className}`}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className = '', ...props }, ref) => (
    <textarea
      ref={ref}
      className={`w-full rounded-lg border border-[#E7EAE7] bg-white p-3.5 text-sm text-[#111111] placeholder:text-[#858B85] transition-colors focus:border-[#164A36] focus:outline-none ${className}`}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';
