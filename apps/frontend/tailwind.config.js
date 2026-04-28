/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF8F5',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#1F2937',
          muted: '#6B7280',
          faint: '#9CA3AF',
        },
        accent: {
          DEFAULT: '#7B9CA8',
          deep: '#5F8390',
          soft: '#E4ECEF',
        },
        line: '#EDE7DD',
        sand: '#F3EDE3',
        terracotta: '#A85C50',
        sage: '#7A8F75',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(31, 41, 55, 0.04), 0 2px 8px rgba(31, 41, 55, 0.04)',
        lift: '0 4px 16px rgba(31, 41, 55, 0.10), 0 2px 4px rgba(31, 41, 55, 0.06)',
        card: '0 2px 8px rgba(31, 41, 55, 0.06), 0 1px 2px rgba(31, 41, 55, 0.04)',
        'card-hover': '0 8px 24px rgba(31, 41, 55, 0.12), 0 2px 6px rgba(31, 41, 55, 0.06)',
      },
      letterSpacing: {
        label: '0.08em',
      },
      maxWidth: {
        page: '1280px',
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
