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
        },
        ruby: {
          300: '#ff9db0',
          400: '#ff5a76',
          500: '#e11d48',
          600: '#be123c',
          700: '#9f1239'
        },
        sapphire: {
          300: '#8fb6ff',
          400: '#4f8cff',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e3a8a'
        },
        jade: {
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669'
        },
        neon: {
          pink: '#ff2fb9',
          violet: '#8b5cf6',
          cyan: '#22d3ee',
          lime: '#a3e635'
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
        'ink-fade': 'radial-gradient(120% 120% at 50% 0%, #1a1a1f 0%, #050505 60%)',
        'casino-royal': 'linear-gradient(135deg, #1b0b2e 0%, #0b1020 45%, #050505 100%)',
        'casino-neon': 'linear-gradient(120deg, rgba(255,47,185,0.18), rgba(139,92,246,0.16) 45%, rgba(34,211,238,0.14))',
        'glass-sheen': 'linear-gradient(160deg, rgba(255,255,255,0.10), rgba(255,255,255,0.02) 45%, rgba(255,255,255,0) 100%)',
        'felt-green': 'radial-gradient(120% 120% at 50% 0%, #0f5132 0%, #06301d 55%, #04120b 100%)'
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
        },
        'reel-spin': {
          '0%': { transform: 'translateY(-8%)', filter: 'blur(3px)' },
          '100%': { transform: 'translateY(0)', filter: 'blur(0)' }
        },
        'glow-pulse': {
          '0%,100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.06)' }
        },
        'float-up': {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(0.9)' },
          '25%': { opacity: '1' },
          '100%': { opacity: '0', transform: 'translateY(-46px) scale(1.05)' }
        },
        'ball-drop': {
          '0%': { transform: 'translateY(-140px) rotate(0deg)', opacity: '0' },
          '60%': { opacity: '1' },
          '100%': { transform: 'translateY(0) rotate(360deg)', opacity: '1' }
        },
        'rise': {
          '0%': { transform: 'scaleY(0.15)' },
          '100%': { transform: 'scaleY(1)' }
        },
        'shine-sweep': {
          '0%': { transform: 'translateX(-120%)' },
          '100%': { transform: 'translateX(220%)' }
        }
      },
      animation: {
        'fade-up': 'fade-up .5s ease both',
        shimmer: 'shimmer 1.6s linear infinite',
        'pulse-gold': 'pulseGold 2s ease-in-out infinite',
        'reel-spin': 'reel-spin .35s ease-out both',
        'glow-pulse': 'glow-pulse 2.6s ease-in-out infinite',
        'float-up': 'float-up 1.4s ease-out both',
        'ball-drop': 'ball-drop .7s cubic-bezier(.2,.7,.3,1) both',
        rise: 'rise .6s cubic-bezier(.2,.7,.3,1) both',
        'shine-sweep': 'shine-sweep 2.4s ease-in-out infinite'
      }
    }
  },
  plugins: []
};

export default config;
