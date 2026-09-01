import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { globSync } from 'node:fs'

/** WCAG AA for text under 18.66px bold or 24px, which is all of this app's text. */
const AA = 4.5

const hex = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

function luminance(colour: string): number {
  const [r = 0, g = 0, b = 0] = hex(colour).map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [lighter = 0, darker = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}

function tokens(): Record<string, string> {
  const css = readFileSync('src/app/globals.css', 'utf8')
  const found: Record<string, string> = {}
  for (const [, name, value] of css.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/g)) {
    if (name && value) found[name] = value
  }
  return found
}

/**
 * The palette, checked at its values rather than trusted.
 *
 * axe covers the pages a signed-out visitor can reach; everything behind sign-in it cannot
 * see without a Supabase project. These are the same ratios, asserted where they are defined.
 */
describe('palette contrast', () => {
  const palette = tokens()
  const backgrounds = ['ink', 'surface', 'raise'] as const
  const textColours = ['bone', 'dim', 'faint', 'signal', 'warn', 'ok'] as const

  it.each(textColours)('%s clears AA on every surface it can sit on', (name) => {
    const colour = palette[name]
    expect(colour).toBeDefined()

    const worst = Math.min(...backgrounds.map((bg) => contrast(colour!, palette[bg]!)))
    expect({ name, worst: Number(worst.toFixed(2)) }).toEqual({
      name,
      worst: Number(Math.max(worst, AA).toFixed(2)),
    })
  })

  it('keeps the primary button label readable on its own fill', () => {
    expect(contrast(palette['signal-ink']!, palette['signal']!)).toBeGreaterThanOrEqual(AA)
  })
})

/**
 * An opacity utility on text is how a passing token becomes a failing colour: `text-current/40`
 * measured 3.25:1 against --raise while --bone itself passes at 13:1, and nothing in the token
 * check would have noticed.
 */
describe('no faded text', () => {
  it('never uses a text colour below 70% opacity', () => {
    const files = globSync('src/{app,components}/**/*.{ts,tsx}').filter(
      (file) => !file.endsWith('.test.ts') && !file.endsWith('.test.tsx'),
    )
    const offenders: string[] = []

    for (const file of files) {
      const source = readFileSync(file, 'utf8')
        // Comments explaining the rule are not violations of it.
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')

      for (const [match, opacity] of source.matchAll(/\btext-[a-z-]+\/(\d{1,2})\b/g)) {
        if (Number(opacity) < 70) offenders.push(`${file}: ${match}`)
      }
    }

    expect(offenders).toEqual([])
  })
})
