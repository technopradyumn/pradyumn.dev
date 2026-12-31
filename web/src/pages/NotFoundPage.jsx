import { useDocumentTitle } from '@/hooks';
import { Button } from '@/components/ui/Button';

export default function NotFoundPage() {
  useDocumentTitle('404 — Page Not Found | Pradyumn.dev');

  return (
    <main
      style={{
        minHeight: '80vh',
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        padding: '120px 24px 64px',
      }}
    >
      <div style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
        <p style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-deep)' }}>404</p>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(40px, 7vw, 72px)', fontWeight: 400 }}>
          Page not found.
        </h1>
        <Button variant="primary" to="/">
          Back home →
        </Button>
      </div>
    </main>
  );
}
