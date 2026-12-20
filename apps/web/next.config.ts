import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@quiz-arena/ui', '@quiz-arena/shared'],
};

export default nextConfig;
