import { ArrowUpRight, Sparkles } from 'lucide-react';
import { PROFILE } from '@/data';
import { Button } from '@/components/ui/Button';
import styles from './Hero.module.css';

export function Hero() {
  return (
    <section className={styles.hero} aria-label="Introduction">
      <div className={styles.badge}>
        <span className={styles.dot} aria-hidden="true" />
        <span>{PROFILE.hero.badge}</span>
      </div>

      <h1 className={styles.title}>
        {PROFILE.hero.titlePrefix}
        <span className={styles.accent}>.{PROFILE.hero.titleAccent}</span>
      </h1>

      <p className={styles.sub}>{PROFILE.hero.subtitle}</p>
      <p className={styles.desc}>{PROFILE.hero.description}</p>

      <div className={styles.actions}>
        <Button variant="primary" to="/projects">
          <Sparkles size={15} /> {PROFILE.hero.ctaPrimary}
        </Button>
        <Button variant="ghost" href={PROFILE.contact.whatsappUrl} external>
          {PROFILE.hero.ctaSecondary} <ArrowUpRight size={15} />
        </Button>
      </div>

      <ul className={styles.roles} aria-label="Specialisations">
        {PROFILE.hero.roles.map((role) => (
          <li key={role} className={styles.role}>
            {role}
          </li>
        ))}
      </ul>
    </section>
  );
}
