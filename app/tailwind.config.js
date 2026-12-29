const cor = (nome) => `rgb(var(--cor-${nome}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        porcelana: cor('porcelana'),
        branco: cor('branco'),
        tinta: cor('tinta'),
        'azul-poste': cor('azul-poste'),
        'vermelho-poste': cor('vermelho-poste'),
        aco: cor('aco'),
        'aco-forte': cor('aco-forte'),
        'verde-caixa': cor('verde-caixa'),
        placa: cor('placa'),
        'sobre-placa': cor('sobre-placa'),
        'sobre-acao': cor('sobre-acao'),
        linha: cor('linha'),
      },
      fontFamily: {
        texto: ['Barlow', 'system-ui', 'sans-serif'],
        placa: ['"Barlow Condensed"', '"Arial Narrow"', 'Barlow', 'sans-serif'],
      },
      fontSize: {
        apoio: ['0.875rem', '1.25rem'],
        corpo: ['1rem', '1.5rem'],
        hora: ['1.375rem', '1.5rem'],
        preco: ['1.375rem', '1.5rem'],
        titulo: ['1.75rem', '1.875rem'],
        total: ['3rem', '3rem'],
        marca: ['4.5rem', '4.25rem'],
      },
      borderRadius: { DEFAULT: '6px' },
      maxWidth: { conteudo: '40rem' },
    },
  },
  plugins: [],
};
