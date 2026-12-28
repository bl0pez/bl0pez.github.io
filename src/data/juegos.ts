// Juegos HTML5 publicados en public/juegos/<slug>/ (los copia `npm run deploy:web` desde D:\juego).
export interface Juego {
  slug: string;
  nombre: string;
  resumen: string;
}

export const juegos: Juego[] = [
  {
    slug: 'licencia-moto',
    nombre: 'Moto Escuela Chile',
    resumen: 'Aprende y practica para obtener tu licencia de conducir motocicleta Clase C en Chile mediante un simulador interactivo 3D.',
  },
  {
    slug: 'marte-survivor',
    nombre: 'Vamos a Marte: Supervivencia',
    resumen: 'Sobrevive 5 minutos en Marte a las siluetas que salen de la tormenta hasta que llegue el cohete de rescate. Sube de nivel, mejora tus armas y rescata astronautas.',
  },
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
  {
    slug: 'carritos-de-barrio',
    nombre: 'Carritos de Barrio',
    resumen: 'Arma tu carrito con piezas del barrio y tírate cuesta abajo por calles reales. Gana carreras, mejora tus piezas y busca bajadas en el mapa.',
  },
];
