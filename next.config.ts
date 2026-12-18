import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  typedRoutes: true,
  agentRules: false,
  output: 'standalone',
  experimental: { serverActions: { bodySizeLimit: '7mb' } },
};

export default nextConfig;
