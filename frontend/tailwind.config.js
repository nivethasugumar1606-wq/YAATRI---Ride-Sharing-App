/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        aqua: {
          50: '#F2FBFC',
          100: '#E6F7F8',
          200: '#CCF0F2',
          300: '#99E0E4',
          400: '#66D0D6',
        },
        teal: {
          600: '#137A82',
          700: '#0D5C63',
          800: '#094348',
          900: '#062D30',
        },
        charcoal: {
          DEFAULT: '#1F2933',
          muted: '#52606D',
          light: '#F4F7F8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
