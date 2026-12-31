import { SKILL_GROUPS } from '@/data';
import { SectionHeader } from '@/components/ui/SectionHeader';
import styles from './Toolkit.module.css';

export function Toolkit() {
  return (
    <section className={styles.section} id="toolkit" aria-label="Toolkit and skills">
      <div className="container">
        <SectionHeader
          num="06"
          eyebrow="Toolkit"
          title="Python, LangGraph, FastAPI, Flutter & Docker."
        />

        <div className={styles.groups}>
          {SKILL_GROUPS.map((group) => (
            <div key={group.category} className={styles.group}>
              <h3 className={styles.cat}>{group.category}</h3>
              <ul className={styles.list}>
                {group.items.map((skill) => (
                  <li key={skill.name} className={styles.row}>
                    <div className={styles.head}>
                      <span>{skill.name}</span>
                      <span className={styles.pct}>{skill.level}%</span>
                    </div>
                    <div className={styles.track} aria-hidden="true">
                      <div
                        className={styles.fill}
                        style={{ width: `${skill.level}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
