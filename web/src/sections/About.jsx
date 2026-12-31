import { PROFILE } from '@/data';
import { usePointerTilt } from '@/hooks';
import { SectionHeader } from '@/components/ui/SectionHeader';
import styles from './About.module.css';

export function About() {
  const { transform, onPointerMove, onPointerLeave } = usePointerTilt(11);

  return (
    <section className={styles.section} id="about" aria-label="About Pradyumn">
      <div className="container">
        <SectionHeader
          num="03"
          eyebrow="About"
          title="AI research, turned into shipped products."
        />

        <div className={styles.grid}>
          <figure
            className={styles.voxelFrame}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
          >
            <img
              src="/assets/pradyumn-voxel.webp"
              alt="3D voxel sculpture portrait of Pradyumn"
              className={styles.voxelImg}
              style={{ transform }}
              width={905}
              height={927}
            />
            <figcaption className={styles.caption}>
              <em>{PROFILE.about.caption}</em>, {PROFILE.about.captionRole}
            </figcaption>
          </figure>

          <div>
            <p className={styles.bio}>{PROFILE.about.bio}</p>

            <ul className={styles.facts}>
              {PROFILE.about.facts.map((fact) => (
                <li key={fact.label} className={styles.fact}>
                  <p className={styles.factLabel}>{fact.label}</p>
                  <p className={styles.factVal}>{fact.value}</p>
                </li>
              ))}
            </ul>

            <ol className={styles.timeline} aria-label="Experience">
              {PROFILE.about.experience.map((exp) => (
                <li key={exp.year} className={styles.expRow}>
                  <span className={styles.year}>{exp.year}</span>
                  <div>
                    <p className={styles.role}>{exp.role}</p>
                    <p className={styles.company}>{exp.company}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
