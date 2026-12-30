const cor = (nome) => `rgb(var(--cor-${nome}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    // Quatro tamanhos de letra, e só eles (substitui a escala do Tailwind).
    fontSize: {
      apoio: ['0.875rem', '1.25rem'], // 14/20
      corpo: ['1rem', '1.5rem'], // 16/24
      titulo: ['1.75rem', '2rem'], // 28/32
      numero: ['3rem', '3rem'], // 48/48
    },
    // Grade de 8. O 4 (1) é só entre um texto e seu apoio; 0.5 e px são traços.
    spacing: {
      0: '0px', px: '1px', 0.5: '2px', 1: '4px', 2: '8px', 4: '16px', 6: '24px', 8: '32px', 10: '40px', 12: '48px',
      14: '56px', 16: '64px', 20: '80px', 24: '96px', 28: '112px', 32: '128px', 40: '160px', 48: '192px', 52: '208px', 64: '256px', 80: '320px',
    },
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
        escolhido: cor('escolhido'),
        'sobre-escolhido': cor('sobre-escolhido'),
      },
      fontFamily: {
        texto: ['Barlow', 'system-ui', 'sans-serif'],
        placa: ['"Barlow Condensed"', '"Arial Narrow"', 'Barlow', 'sans-serif'],
      },
      borderRadius: { DEFAULT: '6px' },
      maxWidth: { conteudo: '40rem' },
    },
  },
  plugins: [],
};
