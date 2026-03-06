/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
    theme: {
        extend: {
            colors: {
                brand: {
                    50: '#f0f4ff',
                    100: '#dbe4ff',
                    200: '#bac8ff',
                    300: '#91a7ff',
                    400: '#748ffc',
                    500: '#5c7cfa',
                    600: '#4c6ef5',
                    700: '#4263eb',
                    800: '#3b5bdb',
                    900: '#364fc7',
                },
                neuro: {
                    400: '#8B83FF',
                    500: '#6C63FF',
                    600: '#5A52E0',
                    glow: '#8B83FF',
                    accent: '#00D4FF',
                    accent2: '#FF4B8B',
                },
                voicex: {
                    400: '#60A5FA',
                    500: '#3B82F6',
                    600: '#2563EB',
                    glow: '#60A5FA',
                    accent: '#10B981',
                    accent2: '#F59E0B',
                },
                mode: {
                    n8n: '#FF6B2B',
                    openai: '#10A37F',
                    gemini: '#4285F4',
                },
                surface: {
                    0: '#080810',
                    1: '#0F0F1A',
                    2: '#161625',
                    3: '#1E1E30',
                    4: '#252538',
                    5: '#3A3A58',
                },
                accent: {
                    green: '#00E5A0',
                    red: '#FF4B4B',
                    amber: '#FFB340',
                    blue: '#3b82f6',
                    purple: '#8b5cf6',
                    cyan: '#00D4FF',
                },
            },
            fontFamily: {
                display: ['Orbitron', 'sans-serif'],
                heading: ['Sora', 'sans-serif'],
                sans: ['DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
                mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
            },
            animation: {
                'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
                'slide-up': 'slide-up 0.3s ease-out',
                'fade-in': 'fade-in 0.2s ease-out',
                'shake': 'shake 0.4s ease-in-out',
                'success-glow': 'success-glow 0.8s ease-out',
                'gradient-mesh': 'gradient-mesh 12s ease-in-out infinite',
                'glow-pulse': 'glow-pulse 2s ease-in-out infinite',
            },
            keyframes: {
                'pulse-glow': {
                    '0%, 100%': { opacity: 1 },
                    '50%': { opacity: 0.5 },
                },
                'slide-up': {
                    '0%': { transform: 'translateY(10px)', opacity: 0 },
                    '100%': { transform: 'translateY(0)', opacity: 1 },
                },
                'fade-in': {
                    '0%': { opacity: 0 },
                    '100%': { opacity: 1 },
                },
                'shake': {
                    '0%, 100%': { transform: 'translateX(0)' },
                    '25%': { transform: 'translateX(-8px)' },
                    '50%': { transform: 'translateX(8px)' },
                    '75%': { transform: 'translateX(-4px)' },
                },
                'glow-pulse': {
                    '0%, 100%': { boxShadow: '0 0 5px rgba(108, 99, 255, 0.3)' },
                    '50%': { boxShadow: '0 0 20px rgba(108, 99, 255, 0.5)' },
                },
            },
        },
    },
    plugins: [],
};
