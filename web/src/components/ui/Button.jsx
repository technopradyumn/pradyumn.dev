import { Link } from 'react-router-dom';
import styles from './Button.module.css';

export function Button({
  variant = 'primary',
  to,
  href,
  external = false,
  className = '',
  children,
  ...props
}) {
  const cls = `${styles.btn} ${styles[variant] || styles.primary} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={cls} {...props}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a
        href={href}
        className={cls}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        {...props}
      >
        {children}
      </a>
    );
  }

  return (
    <button type="button" className={cls} {...props}>
      {children}
    </button>
  );
}
