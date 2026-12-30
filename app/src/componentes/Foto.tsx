import { useEffect, useState } from 'react';

// Vertical no celular, deitada nas telas largas.
const LARGA = '(min-width: 768px)';
const FOTOS = [
  { endereco: '/fotos/barbearia-larga.webp', media: LARGA },
  { endereco: '/fotos/barbearia.webp', media: '(max-width: 767.98px)' },
];

/**
 * A foto da barbearia, de borda a borda dentro do pai (que já é tinta: sem o arquivo, a tela fica em tinta).
 * Fica fora do cache do PWA e só é pedida nas telas que a usam.
 */
export default function Foto({ className }: { className: string }) {
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    for (const { endereco, media } of FOTOS) {
      if (document.querySelector(`link[rel="preload"][href="${endereco}"]`)) continue;
      const link = document.createElement('link');
      Object.assign(link, { rel: 'preload', as: 'image', href: endereco, media });
      document.head.appendChild(link);
    }
  }, []);

  if (falhou) return null;
  return (
    <picture>
      <source media={LARGA} srcSet={FOTOS[0].endereco} width={1280} height={720} />
      <img src={FOTOS[1].endereco} alt="" width={720} height={1280} decoding="async" onError={() => setFalhou(true)} className={className} />
    </picture>
  );
}
