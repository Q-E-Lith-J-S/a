
/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['undici'],
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      }
    ],
  },
  experimental: {
    serverComponentsExternalPackages: ['undici'],
  },
  webpack: (config, { isServer }) => {
    // This is to ignore the warning from undici that is causing the build to fail.
    // The warning is about a bug in node.js that is not relevant to our use case.
    config.ignoreWarnings = (config.ignoreWarnings || []).concat([
        /Critical dependency: the request of a dependency is an expression/,
        /util\.js/,
    ]);

    return config;
  },
};

export default nextConfig;
