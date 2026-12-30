import type { ImageMetadata } from 'astro';
import moto from '../assets/juegos/licencia-moto.jpg';
import marte from '../assets/juegos/marte-survivor.jpg';
import faro from '../assets/juegos/ultimo-faro.jpg';
import lluvia from '../assets/juegos/lluvia-de-estrellas.jpg';
import carritos from '../assets/juegos/carritos-de-barrio.jpg';

// Juegos HTML5 publicados en public/juegos/<slug>/ (los copia `npm run deploy:web` desde D:\juego).
export interface Juego {
  slug: string;
  nombre: string;
  resumen: string;
  /** Captura real, jugando. */
  captura: ImageMetadata;
  alt: string;
}

export const juegos: Juego[] = [
  {
    slug: 'licencia-moto',
    captura: moto,
    alt: 'Una moto avanza por una avenida de Santiago recreada en 3D, con semáforo, velocímetro y mapa en pantalla.',
    nombre: 'Moto Escuela Chile',
    resumen: 'Aprende y practica para obtener tu licencia de conducir motocicleta Clase C en Chile mediante un simulador interactivo 3D.',
  },
  {
    slug: 'marte-survivor',
    captura: marte,
    alt: 'Un astronauta le dispara a una silueta oscura en el suelo rojo de Marte, con cristales celestes alrededor.',
    nombre: 'Vamos a Marte: Supervivencia',
    resumen: 'Sobrevive 5 minutos en Marte a las siluetas que salen de la tormenta hasta que llegue el cohete de rescate. Sube de nivel, mejora tus armas y rescata astronautas.',
  },
  {
    slug: 'ultimo-faro',
    captura: faro,
    alt: 'Una luz celeste en la oscuridad, rodeada de sombras con ojos.',
    nombre: 'Último Faro',
    resumen: 'Eres la última luz en la oscuridad: sobrevive a las sombras, sube de nivel, vence a los jefes y mejora tu faro.',
  },
  {
    slug: 'lluvia-de-estrellas',
    captura: lluvia,
    alt: 'Una nave vuela sobre una rejilla morada entre estrellas y meteoros.',
    nombre: 'Lluvia de Estrellas',
    resumen: 'Recoge estrellas, esquiva meteoros y supera tu récord. Se juega en el celular y en el PC.',
  },
  {
    slug: 'carritos-de-barrio',
    captura: carritos,
    alt: 'Tres carritos de madera bajan juntos por una calle con casas de colores.',
    nombre: 'Carritos de Barrio',
    resumen: 'Arma tu carrito con piezas del barrio y tírate cuesta abajo por calles reales. Gana carreras, mejora tus piezas y busca bajadas en el mapa.',
  },
];
