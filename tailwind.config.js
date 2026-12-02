import animate from "tailwindcss-animate";

/** @type {import('tailwindcss').Config} */
export default {
	darkMode: ["class"],
	content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
	theme: {
		extend: {
			opacity: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, `${i / 100}`])),
			borderRadius: {
				lg: 'var(--radius)',
				md: '10px',
				sm: '6px',
				xl: '16px',
				'2xl': '22px',
				'3xl': '28px'
			},
			boxShadow: {
				float: '0 4px 12px rgba(42,31,23,0.08)',
				polaroid: '0 14px 34px -16px rgba(242,84,107,0.32), 0 2px 8px rgba(42,31,23,0.06)',
				sun: '0 14px 34px -12px rgba(255,154,107,0.6)',
				sea: '0 14px 34px -14px rgba(19,168,184,0.5)',
				glass: '0 22px 55px -26px rgba(42,31,23,0.4)'
			},
			colors: {
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				sand: 'hsl(var(--sand))',
				paper: 'hsl(var(--paper))',
				ink: {
					DEFAULT: 'hsl(var(--ink))',
					soft: 'hsl(var(--ink-soft))'
				},
				sea: {
					DEFAULT: 'hsl(var(--sea))',
					deep: 'hsl(var(--sea-deep))'
				},
				sun: 'hsl(var(--sun))',
				coral: 'hsl(var(--coral))',
				watermelon: 'hsl(var(--watermelon))',
				olive: 'hsl(var(--olive))',
				sky: 'hsl(var(--sky))',
				chart: {
					'1': 'hsl(var(--chart-1))',
					'2': 'hsl(var(--chart-2))',
					'3': 'hsl(var(--chart-3))',
					'4': 'hsl(var(--chart-4))',
					'5': 'hsl(var(--chart-5))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				}
			},
			fontFamily: {
				heading: ['var(--font-heading)'],
				body: ['var(--font-body)'],
				display: ['var(--font-display)'],
				hand: ['var(--font-hand)'],
				mono: ['var(--font-mono)']
			},
			keyframes: {
				'accordion-down': {
					from: { height: '0' },
					to: { height: 'var(--radix-accordion-content-height)' }
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)' },
					to: { height: '0' }
				},
				'rise-in': {
					from: { opacity: '0', transform: 'translateY(14px) scale(0.985)' },
					to: { opacity: '1', transform: 'translateY(0) scale(1)' }
				}
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'rise-in': 'rise-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both'
			}
		}
	},
	plugins: [animate],
}
