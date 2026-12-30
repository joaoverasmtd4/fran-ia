// Ligado em .env.production enquanto o banco das etapas 2 a 8 não chega à produção.
export const SO_ETAPA_1 = import.meta.env.VITE_SO_ETAPA_1 === '1';
