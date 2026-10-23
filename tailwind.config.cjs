module.exports = {
        content: ['./index.html', './App.tsx', './components/**/*.{ts,tsx}'],
        darkMode: 'class',
        theme: {
          extend: {
            colors: {
              stone: {
                850: '#1c1917',
                950: '#0c0a09',
              },
              skin: {
                base: 'rgb(var(--color-bg-base) / <alpha-value>)',
                card: 'rgb(var(--color-bg-card) / <alpha-value>)',
                element: 'rgb(var(--color-bg-element) / <alpha-value>)',
                text: 'rgb(var(--color-text-base) / <alpha-value>)',
                muted: 'rgb(var(--color-text-muted) / <alpha-value>)',
                border: 'rgb(var(--color-border) / <alpha-value>)',
              }
            },
            fontFamily: {
              sans: ['Inter', 'sans-serif'],
              serif: ['Playfair Display', 'serif'],
              mono: ['Roboto Mono', 'monospace'],
              hand: ['Dancing Script', 'cursive'],
              display: ['Oswald', 'sans-serif'],
            },
            animation: {
              'fade-in': 'fadeIn 0.5s ease-out',
              'slide-up': 'slideUp 0.5s ease-out',
            },
            keyframes: {
              fadeIn: {
                '0%': { opacity: '0' },
                '100%': { opacity: '1' },
              },
              slideUp: {
                '0%': { transform: 'translateY(20px)', opacity: '0' },
                '100%': { transform: 'translateY(0)', opacity: '1' },
              }
            }
          },
        },
      };
