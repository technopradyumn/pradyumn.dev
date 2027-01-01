import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return {
      beforeFiles: [
        // Preserve exact static HTML pages, WebGL 3D scenes, GSAP, Lenis, audio & UI untouched
        { source: '/', destination: '/index.html' },
        { source: '/projects', destination: '/projects/index.html' },
        { source: '/projects/', destination: '/projects/index.html' },
        { source: '/projects/:slug([^/.]+)', destination: '/projects/:slug/index.html' },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: '/assets/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*.(html|css|js)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
