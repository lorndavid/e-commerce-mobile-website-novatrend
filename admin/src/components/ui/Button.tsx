import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-[#164A36] text-white hover:bg-[#103D2D]',
  secondary:
    'border border-[#E5E9E5] bg-white text-[#111111] hover:border-[#164A36] hover:bg-[#F4F7F5]',
  soft:
    'border border-[#164A36]/20 bg-[#F1F6F3] text-[#164A36] hover:bg-[#E5EFE9]',
  danger:
    'border border-transparent bg-red-700 text-white hover:bg-red-800',
  ghost:
    'border border-transparent bg-transparent text-[#606760] hover:bg-[#F4F7F5] hover:text-[#111111]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[11px] tracking-[0.06em]',
  md: 'h-9 px-4 text-xs tracking-[0.08em]',
  lg: 'h-10 px-5 text-xs tracking-[0.08em]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      leftIcon,
      rightIcon,
      className = '',
      type = 'button',
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center gap-1.5 font-medium uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...props}
      >
        {leftIcon}
        <span>{children}</span>
        {rightIcon}
      </button>
    );
  }
);
Button.displayName = 'Button';
