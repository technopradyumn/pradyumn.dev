import { PROFILE } from '@/data';
import { SectionHeader } from '@/components/ui/SectionHeader';
import styles from './WhyMe.module.css';

export function WhyMe() {
  return (
    <section className={styles.section} id="why" aria-label="Why work with me">
      <div className="container">
        <SectionHeader
          num="04"
          eyebrow="Why Me"
          title="Built for production, not just demos."
        />

        <div className={styles.grid}>
          {PROFILE.whyMe.map((item) => (
            <article key={item.num} className={styles.card}>
              <span className={styles.num}>{item.num}</span>
              <h3 className={styles.title}>{item.title}</h3>
              <p className={styles.copy}>{item.copy}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
