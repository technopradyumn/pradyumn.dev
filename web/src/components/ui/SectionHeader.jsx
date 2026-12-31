import styles from './SectionHeader.module.css';

export function SectionHeader({ num, eyebrow, title, subtitle }) {
  return (
    <header className={styles.header}>
      <p className={styles.eyebrow}>
        {num && <span className={styles.num}>{num}</span>}
        <span>{eyebrow}</span>
      </p>
      <h2 className={styles.title}>{title}</h2>
      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
    </header>
  );
}
