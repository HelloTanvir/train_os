import type { MetadataRoute } from 'next'

/** Lets Ledger be added to a home screen, which iPhones require before they allow notifications. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ledger',
    short_name: 'Ledger',
    start_url: '/today',
    display: 'standalone',
    background_color: '#14110f',
    theme_color: '#14110f',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
