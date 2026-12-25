import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Exercise clips go through a server action. Next stops at 1 MB by default, well short of
      // the 8 MB in lib/admin/media.ts; the extra megabyte is for the rest of the form.
      bodySizeLimit: '9mb',
    },
  },
}

export default nextConfig
