/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'media',
  content: ['./src/**/*.{html,js,jsx}'],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: '#4f46e5',
          hover: '#4338ca',
        },
      },
      fontSize: {
        base: '14px',
      },
    },
  },
  plugins: [],
};
