import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#050505',
          900: '#0a0a0b',
          850: '#101012',
          800: '#16161a',
          700: '#1f1f24',
          600: '#2a2a31'
        },
        gold: {
          50: '#fdf8e7',
          100: '#faedbf',
          200: '#f5dd8a',
          300: '#efc95a',
          400: '#e6b53a',
          500: '#d4af37',
          600: '#b8912a',
          700: '#8f6f1f',
          800: '#664f16',
          900: '#3d2f0d'
        }
      },
      fontFamily: {
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif']
      },
      boxShadow: {
        gold: '0 0 0 1px rgba(212,175,55,0.25), 0 12px 40px -12px rgba(212,175,55,0.35)',
        card: '0 18px 50px -24px rgba(0,0,0,0.9)'
      },
      backgroundImage: {
        'gold-sheen': 'linear-gradient(135deg, #f5dd8a 0%, #d4af37 45%, #8f6f1f 100%)',
        'ink-fade': 'radial-gradient(120% 120% at 50% 0%, #1a1a1f 0%, #050505 60%)'
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        shimmer: {
          '0%': { backgroundPosition: '-500px 0' },
          '100%': { backgroundPosition: '500px 0' }
        },
        pulseGold: {
          '0%,100%': { boxShadow: '0 0 0 0 rgba(212,175,55,0.4)' },
          '50%': { boxShadow: '0 0 0 10px rgba(212,175,55,0)' }
        }
      },
      animation: {
        'fade-up': 'fade-up .5s ease both',
        shimmer: 'shimmer 1.6s linear infinite',
        'pulse-gold': 'pulseGold 2s ease-in-out infinite'
      }
    }
  },
  plugins: []
};

export default config;
