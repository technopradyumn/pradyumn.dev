import type { ReactNode } from 'react';
import styles from './ResponsiveShell.module.css';

interface ResponsiveShellProps {
  children: ReactNode;
  className?: string;
}

export function ResponsiveShell({ children, className = '' }: ResponsiveShellProps) {
  return <div className={`${styles.container} ${className}`.trim()}>{children}</div>;
}
