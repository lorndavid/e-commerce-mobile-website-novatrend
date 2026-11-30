import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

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
        className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#606760]"
      >
        {label}
        {required && <span className="ml-1 text-red-700">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-[#858B85]">{hint}</p>}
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
      className={`h-9 w-full border border-[#E5E9E5] bg-white px-3 text-xs text-[#111111] placeholder:text-[#858B85] transition-colors focus:border-[#164A36] focus:outline-none disabled:bg-[#F7F8F7] disabled:text-[#858B85] ${className}`}
      {...props}
    />
  )
);
TextInput.displayName = 'TextInput';

export const SelectInput = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = '', children, ...props }, ref) => (
    <select
      ref={ref}
      className={`h-9 w-full border border-[#E5E9E5] bg-white px-3 text-xs text-[#111111] transition-colors focus:border-[#164A36] focus:outline-none disabled:bg-[#F7F8F7] disabled:text-[#858B85] ${className}`}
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
    className={`w-full border border-[#E5E9E5] bg-white p-3 text-xs text-[#111111] placeholder:text-[#858B85] transition-colors focus:border-[#164A36] focus:outline-none disabled:bg-[#F7F8F7] ${className}`}
    {...props}
  />
));
TextareaInput.displayName = 'TextareaInput';
