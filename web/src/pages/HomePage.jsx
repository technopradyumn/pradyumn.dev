import { useDocumentTitle } from '@/hooks';
import { Hero } from '@/sections/Hero';
import { ProjectReel } from '@/sections/ProjectReel';
import { About } from '@/sections/About';
import { WhyMe } from '@/sections/WhyMe';
import { Services } from '@/sections/Services';
import { Toolkit } from '@/sections/Toolkit';

export default function HomePage() {
  useDocumentTitle('Pradyumn.dev — AI Engineer & Full-Stack Mobile Developer');

  return (
    <main>
      <Hero />
      <ProjectReel />
      <About />
      <WhyMe />
      <Services />
      <Toolkit />
    </main>
  );
}
