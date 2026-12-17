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
      <label htmlFor={htmlFor} className="text-xs font-semibold text-[#171B18]">
        {label}
        {required && <span className="ml-1 text-[#B42318]">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs leading-relaxed text-[#626B64]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B42318]">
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
      className={`min-h-[44px] w-full rounded-xl border border-[#E7EBE7] bg-white px-3.5 text-base text-[#171B18] placeholder:text-[#929A93] transition-colors focus:border-[#164A36] focus:outline-none disabled:bg-[#F7F9F7] sm:h-10 sm:min-h-[40px] sm:text-sm ${className}`}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className = '', children, ...props }, ref) => (
    <select
      ref={ref}
      className={`min-h-[44px] w-full rounded-xl border border-[#E7EBE7] bg-white px-3.5 text-base text-[#171B18] transition-colors focus:border-[#164A36] focus:outline-none sm:h-10 sm:min-h-[40px] sm:text-sm ${className}`}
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
      className={`w-full rounded-xl border border-[#E7EBE7] bg-white p-3.5 text-base text-[#171B18] placeholder:text-[#929A93] transition-colors focus:border-[#164A36] focus:outline-none sm:text-sm ${className}`}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';
