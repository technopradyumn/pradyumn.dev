import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { NAV_ITEMS, PROFILE } from '@/data';
import { Button } from '@/components/ui/Button';
import styles from './Navbar.module.css';

export function Navbar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  return (
    <>
      <header className={styles.nav}>
        <Link to="/" className={styles.logo} onClick={() => setOpen(false)}>
          {PROFILE.brand}
          <span className={styles.dot}>.dev</span>
        </Link>

        <nav className={styles.links} aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const isHash = item.path.startsWith('/#');
            const isActive = !isHash && location.pathname === item.path;
            return isHash ? (
              <a key={item.path} href={item.path} className={styles.link}>
                {item.label}
              </a>
            ) : (
              <Link
                key={item.path}
                to={item.path}
                className={`${styles.link} ${isActive ? styles.active : ''}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className={styles.actions}>
          <Button
            variant="primary"
            href={PROFILE.contact.whatsappUrl}
            external
          >
            Contact Me <ArrowUpRight size={14} />
          </Button>
          <button
            type="button"
            className={styles.burger}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {open && (
        <nav className={styles.mobileMenu} aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) =>
            item.path.startsWith('/#') ? (
              <a
                key={item.path}
                href={item.path}
                className={styles.mobileLink}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.path}
                to={item.path}
                className={styles.mobileLink}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            )
          )}
        </nav>
      )}
    </>
  );
}
