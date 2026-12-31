import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PROFILE } from '@/data';
import { Button } from '@/components/ui/Button';
import styles from './Footer.module.css';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer} id="contact">
      <div className={styles.top}>
        <div>
          <p className={styles.kicker}>Available for AI &amp; Mobile builds</p>
          <h2 className={styles.title}>
            Let&apos;s build your <br />
            <span className={styles.em}>next big thing.</span>
          </h2>
        </div>

        <Button variant="accent" href={PROFILE.contact.whatsappUrl} external>
          Start a conversation <ArrowUpRight size={15} />
        </Button>
      </div>

      <div className={styles.bar}>
        <p>
          © {year} {PROFILE.domain} · {PROFILE.contact.address}
        </p>

        <div className={styles.group}>
          <a href={`tel:${PROFILE.contact.phoneTel}`} className={styles.link}>
            {PROFILE.contact.phone}
          </a>
          <a href={`mailto:${PROFILE.contact.email}`} className={styles.link}>
            {PROFILE.contact.email}
          </a>
        </div>

        <div className={styles.group}>
          <Link to="/projects" className={styles.link}>
            Projects
          </Link>
          {PROFILE.socials.map((s) => (
            <a
              key={s.platform}
              href={s.url}
              className={styles.link}
              target={s.url.startsWith('http') ? '_blank' : undefined}
              rel={s.url.startsWith('http') ? 'noopener noreferrer' : undefined}
            >
              {s.platform}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
