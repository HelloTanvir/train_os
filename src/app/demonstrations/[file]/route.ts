import { DEMONSTRATIONS, drawDemonstration } from '@/lib/demonstrations'

/** Drawn once, when the app is built. A drawing's address changes when the drawing does. */
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return [...DEMONSTRATIONS.keys()].map((slug) => ({ file: `${slug}.svg` }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  const drawing = drawDemonstration(file.replace(/\.svg$/, ''))
  if (!drawing) return new Response(null, { status: 404 })
  return new Response(drawing, { headers: { 'Content-Type': 'image/svg+xml' } })
}
