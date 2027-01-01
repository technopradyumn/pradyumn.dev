import { redirect } from 'next/navigation';

/**
 * Root route is rewritten directly to /index.html in next.config.ts so the
 * existing portfolio UI, 3D scenes, animations, images, and audio stay 100% untouched.
 */
export default function HomePage() {
  redirect('/index.html');
}
