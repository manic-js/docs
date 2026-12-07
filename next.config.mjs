import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  serverExternalPackages: ['typescript', 'twoslash'],
  reactStrictMode: true,
  images: {
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    localPatterns: [{ pathname: '/images/*' }, { pathname: '/pics/*' }],
    qualities: [75, 80, 100],
  },
  async redirects() {
    return [
      {
        source: '/docs',
        destination: '/docs/framework',
        permanent: true,
      },
    ];
  },
};

export default withMDX(config);
