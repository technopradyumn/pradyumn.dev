import Link from 'next/link';
import styles from './page.module.css';

export default function NotFound() {
  return (
    <main className={styles.shell}>
      <div className={styles.card}>
        <p className={styles.code}>404</p>
        <h1 className={styles.title}>Page not found.</h1>
        <Link href="/" className={styles.link}>
          Back to portfolio →
        </Link>
      </div>
    </main>
  );
}
