// Gatos para probar el modelo. No son de nadie ni están en la lista pública: solo aparecen con ?gatos=1 (hasta 24) en la dirección.
// El primero se mira directo con /mascotas/?gatos=1#gato-de-prueba
const ojos = ['#8fa83a', '#c08a2a', '#5f93b8', '#b59a35'];
const PELAJES = [
  { colores: { base: '#a98a63', manto: '#3a2a1c', claro: '#f1e9dc', orejas: '#8f7350', ojos: ojos[0], nariz: '#b8736a' }, patron: { rayas: 1, claro: 0.6 } }, // atigrado
  { colores: { base: '#1b1918', manto: '#121010', claro: '#f3efe8', orejas: '#1b1918', ojos: ojos[3], nariz: '#2a2020' }, patron: { claro: 0.7, franja: 0.3 } }, // blanco y negro
  { colores: { base: '#d98a3f', manto: '#a9541c', claro: '#f6e6cf', orejas: '#d08038', ojos: ojos[1], nariz: '#c98478' }, patron: { rayas: 0.9, claro: 0.4 } }, // naranja
  { colores: { base: '#e6d6bd', manto: '#cdb795', claro: '#f2e8d8', orejas: '#3b2a22', ojos: ojos[2], nariz: '#3a2822' }, patron: { puntas: 1, claro: 0 } }, // siamés
  { colores: { base: '#d08a45', manto: '#201a18', claro: '#f4efe6', orejas: '#c17f3e', ojos: ojos[0], nariz: '#c98478' }, patron: { parches: 1, claro: 0.5 } }, // calicó
  { colores: { base: '#767b82', manto: '#4b5057', claro: '#d9dce0', orejas: '#6b7077', ojos: ojos[1], nariz: '#4a4144' }, patron: { claro: 0 } }, // gris
];
const CARACTERES = ['independiente', 'tranquilo', 'jugueton', 'valiente', 'nervioso'];

/** @param pedido lo que vino en ?gatos=  @returns fichas como las de mascotas.json */
export function gatosDePrueba(pedido) {
  const cuantos = Math.min(24, Math.max(0, Math.floor(Number(pedido)) || 0));
  return Array.from({ length: cuantos }, (_, i) => ({
    id: i ? `gato-de-prueba-${i + 1}` : 'gato-de-prueba', nombre: i ? `Gato de prueba ${i + 1}` : 'Gato de prueba', especie: 'gato', lugar: 'parque', nacimiento: '2026-12-28T12:00:00Z', semilla: 7001 + i * 37,
    personalidad: { temperamento: CARACTERES[i % CARACTERES.length] }, apariencia: { talla: 0.25 - (i % 3) * 0.015, cola: i % 3 === 1 ? 'alta' : 'caida', ...PELAJES[i % PELAJES.length] },
  }));
}
