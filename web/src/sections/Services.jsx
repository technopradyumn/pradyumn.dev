import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PROFILE, SERVICES } from '@/data';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import styles from './Services.module.css';

export function Services() {
  const [activeId, setActiveId] = useState(SERVICES[0].id);
  const current = SERVICES.find((s) => s.id === activeId) || SERVICES[0];

  return (
    <section className={styles.section} id="services" aria-label="Services">
      <div className="container">
        <SectionHeader
          num="05"
          eyebrow="Services"
          title="AI systems & mobile apps, end to end."
          subtitle="From LangGraph agent architecture and RAG pipelines to Flutter apps shipped on Google Play."
        />

        <div className={styles.layout}>
          <div className={styles.list} role="tablist" aria-label="Services list">
            {SERVICES.map((svc) => (
              <button
                key={svc.id}
                type="button"
                role="tab"
                aria-selected={svc.id === activeId}
                className={`${styles.tab} ${svc.id === activeId ? styles.active : ''}`}
                onClick={() => setActiveId(svc.id)}
              >
                <span className={styles.num}>{svc.num}</span>
                <span className={styles.name}>{svc.title}</span>
              </button>
            ))}
          </div>

          <article className={styles.panel} role="tabpanel">
            <img
              src={current.image}
              alt={current.title}
              className={styles.img}
              loading="lazy"
            />
            <div className={styles.body}>
              <p className={styles.desc}>{current.description}</p>
              <ul className={styles.chips}>
                {current.features.map((feat) => (
                  <li key={feat} className={styles.chip}>
                    {feat}
                  </li>
                ))}
              </ul>
              <div>
                <Button variant="primary" href={PROFILE.contact.whatsappUrl} external>
                  Discuss this service <ArrowUpRight size={14} />
                </Button>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
