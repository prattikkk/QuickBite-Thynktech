/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#E6FAF8',
          100: '#B3F0EB',
          200: '#80E6DD',
          300: '#4DDDD0',
          400: '#26D6C7',
          500: '#00CCBC',
          600: '#00B8A9',
          700: '#009E93',
          800: '#00857C',
          900: '#005C56',
        },
        charcoal: '#2E3333',
        surface: '#F9FAFA',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
    },
  },
  plugins: [],
}
