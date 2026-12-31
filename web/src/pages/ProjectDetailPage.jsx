import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { PROJECTS } from '@/data';
import { useDocumentTitle } from '@/hooks';
import { Button } from '@/components/ui/Button';
import styles from './ProjectDetailPage.module.css';

export default function ProjectDetailPage() {
  const { slug } = useParams();
  const project = PROJECTS.find((p) => p.slug === slug);

  useDocumentTitle(project ? `${project.title} | Pradyumn.dev` : 'Project | Pradyumn.dev');

  if (!project) {
    return <Navigate to="/projects" replace />;
  }

  return (
    <main className={styles.page}>
      <div className="container">
        <Link to="/projects" className={styles.back}>
          <ArrowLeft size={14} /> Back to all projects
        </Link>

        <header className={styles.hero}>
          <p className={styles.kind}>
            {project.kind} · {project.year}
          </p>
          <h1 className={styles.title}>{project.title}</h1>
          <p className={styles.summary}>{project.summary}</p>
          <div className={styles.actions}>
            <Button
              variant={project.featured ? 'accent' : 'primary'}
              href={project.liveUrl}
              external
            >
              {project.featured ? 'Get it on Google Play' : project.liveLabel}{' '}
              <ArrowUpRight size={15} />
            </Button>
          </div>
        </header>

        <div className={styles.bannerWrap}>
          <img src={project.banner} alt={project.title} className={styles.banner} />
        </div>

        <section className={styles.cols} aria-label="Case study details">
          <div className={styles.box}>
            <h2 className={styles.boxTitle}>The Story</h2>
            <p className={styles.boxText}>{project.story}</p>
          </div>
          <div className={styles.box}>
            <h2 className={styles.boxTitle}>The Problem</h2>
            <p className={styles.boxText}>{project.problem}</p>
          </div>
          <div className={styles.box}>
            <h2 className={styles.boxTitle}>How I Solved It</h2>
            <p className={styles.boxText}>{project.solution}</p>
          </div>
          <div className={styles.box}>
            <h2 className={styles.boxTitle}>Result</h2>
            <p className={styles.boxText}>{project.result}</p>
          </div>
        </section>

        <ul className={styles.stack} aria-label="Tech stack">
          {project.stack.map((tech) => (
            <li key={tech} className={styles.chip}>
              {tech}
            </li>
          ))}
        </ul>

        {project.gallery && project.gallery.length > 0 && (
          <section aria-label="App screenshots">
            <h2 className={styles.galleryTitle}>All App Screens</h2>
            <div className={styles.gallery}>
              {project.gallery.map((shot) => (
                <figure key={shot.src} className={styles.shot}>
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    className={styles.shotImg}
                    loading="lazy"
                  />
                </figure>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
