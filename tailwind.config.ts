import type { Config } from 'tailwindcss'
import animate from 'tailwindcss-animate'

export default <Partial<Config>>{
  theme: {
    extend: {
      fontFamily: { sans: ['Schibsted Grotesk Variable', 'Arial', 'sans-serif'] },
      colors: {
        forest: '#11291f',
        ink: 'hsl(var(--c-foreground) / <alpha-value>)',
        lime: '#ccf3a6',
        mist: '#f3f6f1',
        foreground: 'hsl(var(--c-foreground) / <alpha-value>)',
        muted: { DEFAULT: 'hsl(var(--c-accent) / <alpha-value>)', foreground: 'hsl(var(--c-muted) / <alpha-value>)' },
        primary: { DEFAULT: 'hsl(var(--c-primary) / <alpha-value>)', foreground: 'hsl(var(--c-primary-foreground) / <alpha-value>)' },
        secondary: { DEFAULT: 'hsl(var(--c-secondary) / <alpha-value>)', foreground: 'hsl(var(--c-foreground) / <alpha-value>)' },
        destructive: { DEFAULT: '#a13123', foreground: '#ffffff' },
        accent: { DEFAULT: 'hsl(var(--c-accent) / <alpha-value>)', foreground: 'hsl(var(--c-foreground) / <alpha-value>)' },
        card: { DEFAULT: 'hsl(var(--c-card) / <alpha-value>)', foreground: 'hsl(var(--c-foreground) / <alpha-value>)' },
        background: 'hsl(var(--c-background) / <alpha-value>)',
        border: 'hsl(var(--c-border) / <alpha-value>)',
        input: 'hsl(var(--c-input) / <alpha-value>)',
        ring: 'hsl(var(--c-ring) / <alpha-value>)'
      },
      keyframes: {
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
      },
      animation: {
        'accordion-down': 'accordion-down 180ms ease-out',
        'accordion-up': 'accordion-up 160ms ease-in',
      },
    }
  },
  plugins: [animate],
}
