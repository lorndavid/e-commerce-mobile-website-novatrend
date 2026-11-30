import type { ReactNode } from 'react';

interface ContainerProps {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'header' | 'footer' | 'main';
}

export function Container({ children, className = '', as: Component = 'div' }: ContainerProps) {
  return (
    <Component className={`mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-10 ${className}`}>
      {children}
    </Component>
  );
}
