import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PROJECTS } from '@/data';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import styles from './ProjectReel.module.css';

export function ProjectReel() {
  return (
    <section className={styles.section} id="reel" aria-label="Project reel">
      <div className="container">
        <div className={styles.topRow}>
          <SectionHeader
            num="02"
            eyebrow="Project Reel"
            title="Selected work, built to ship."
            subtitle="Swipe or scroll horizontally — Bloomi (live on Google Play Store) leads the stack."
          />
          <Button variant="ghost" to="/projects">
            See all {PROJECTS.length} projects <ArrowUpRight size={15} />
          </Button>
        </div>
      </div>

      <div className={styles.reel}>
        {PROJECTS.map((project, index) => (
          <Link
            key={project.id}
            to={`/projects/${project.slug}`}
            className={`${styles.card} ${project.featured ? styles.featured : ''}`}
          >
            <div className={styles.media}>
              <img
                src={project.banner}
                alt={project.title}
                className={styles.img}
                loading={index < 2 ? 'eager' : 'lazy'}
                decoding="async"
              />
              {project.featured && (
                <span className={styles.tag}>★ Live on Play Store</span>
              )}
            </div>

            <div className={styles.body}>
              <p className={styles.kind}>{project.kind}</p>
              <h3 className={styles.name}>{project.title}</h3>
              <p className={styles.summary}>{project.summary}</p>
              <div className={styles.foot}>
                <span>{String(index + 1).padStart(2, '0')} · {project.year}</span>
                <span>Open case study →</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
