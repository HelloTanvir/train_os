import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import './globals.css'

/*
 * Kept in the repository because Google Fonts now and then answers a build with addresses Turbopack
 * cannot read, and the build fails. Each file is variable; the weights are listed one by one so that
 * anything in between still snaps to one of them.
 */
const archivo = localFont({
  src: [
    { path: './fonts/archivo-latin.woff2', weight: '400' },
    { path: './fonts/archivo-latin.woff2', weight: '500' },
    { path: './fonts/archivo-latin.woff2', weight: '600' },
    { path: './fonts/archivo-latin.woff2', weight: '800' },
  ],
  variable: '--font-archivo',
  display: 'swap',
})

const jetbrainsMono = localFont({
  src: [
    { path: './fonts/jetbrains-mono-latin.woff2', weight: '400' },
    { path: './fonts/jetbrains-mono-latin.woff2', weight: '700' },
  ],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Ledger',
  description: 'Strength training that adapts to what you actually lifted.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#14110f',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // A copy opened with no signal has one attribute more than React expects: lib/offline/copies.ts.
    <html
      lang="en"
      className={`${archivo.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  )
}
