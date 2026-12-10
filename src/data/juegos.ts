// Juegos HTML5 publicados en public/juegos/<slug>/ (los copia `npm run deploy:web` desde D:\juego).
export interface Juego {
  slug: string;
  nombre: string;
  resumen: string;
}

export const juegos: Juego[] = [
  {
    slug: 'ultimo-faro',
    nombre: 'Último Faro',
    resumen: 'Eres la última luz en la oscuridad: sobrevive a las sombras, sube de nivel, vence a los jefes y mejora tu faro.',
  },
  {
    slug: 'lluvia-de-estrellas',
    nombre: 'Lluvia de Estrellas',
    resumen: 'Recoge estrellas, esquiva meteoros y supera tu récord. Se juega en el celular y en el PC.',
  },
];
