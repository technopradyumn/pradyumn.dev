import { ArrowUpRight } from 'lucide-react';
import { PROJECTS } from '@/data';
import { useDocumentTitle } from '@/hooks';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import styles from './ProjectsPage.module.css';

export default function ProjectsPage() {
  useDocumentTitle(`Projects (${PROJECTS.length}) | Pradyumn.dev`);

  return (
    <main className={styles.page}>
      <div className="container">
        <SectionHeader
          num={`01 – 0${PROJECTS.length}`}
          eyebrow={`All Projects · ${PROJECTS.length}`}
          title="Things I built, and why."
          subtitle="Main project: Bloomi (live on Google Play Store), followed by Lume, Resume IQ, CopyClip, Agentic AI System, AiToXr Mobile App, and EV Station Map."
        />

        <div className={styles.grid}>
          {PROJECTS.map((project, index) => (
            <article
              key={project.id}
              className={`${styles.card} ${project.featured ? styles.featured : ''}`}
            >
              <div className={styles.media}>
                <img
                  src={project.banner}
                  alt={project.title}
                  className={styles.img}
                  loading={index < 2 ? 'eager' : 'lazy'}
                />
                {project.featured && (
                  <span className={styles.badge}>★ Main Project · Live on Play Store</span>
                )}
              </div>

              <div className={styles.body}>
                <p className={styles.meta}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <span>·</span>
                  <span>{project.kind}</span>
                  <span>·</span>
                  <span>{project.year}</span>
                </p>

                <h2 className={styles.title}>{project.title}</h2>
                <p className={styles.summary}>{project.summary}</p>

                <ul className={styles.stack}>
                  {project.stack.slice(0, 6).map((tech) => (
                    <li key={tech} className={styles.chip}>
                      {tech}
                    </li>
                  ))}
                </ul>

                <div className={styles.actions}>
                  <Button variant="primary" to={`/projects/${project.slug}`}>
                    Read case study →
                  </Button>
                  <Button
                    variant={project.featured ? 'accent' : 'ghost'}
                    href={project.liveUrl}
                    external
                  >
                    {project.liveLabel} <ArrowUpRight size={14} />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
