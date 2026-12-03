// Skins y accesorios del Día 5 para la multitud (blopezdev.com/marte).
// Geometría baja con colores por vértice, sin texturas ni luces, máx. 2-3 InstancedMesh por id.

export const CUERPO_DIA5 = new Set([
  'erizo', 'tortilla', 'robot-cubo', 'robot-huevo', 'gatuno',
  'loro', 'coco', 'bola-cafe', 'auto-carreras', 'chango',
]);

export const SIN_VISOR_DIA5 = [
  'dino-gris', 'taquero-dino',
  'plomero', 'velocista', 'armadura', 'ranger', 'tirano-blanco', 'mago', 'calvo-capa',
  'bombero', 'policia', 'militar', 'marino', 'bruja-escarlata', 'guerrero-naranja',
  'pelo-rosa', 'mascara-metal', 'filosofo', 'destapador', 'cartero', 'heladero', 'taquero',
];

export function trajesDia5(mkT) {
  return {
    'dino-gris': mkT('#4E5D52', '#4E5D52', '#4E5D52', '#4E5D52', true),
    'taquero-dino': mkT('#3FA846', '#3FA846', '#3FA846', '#3FA846', true),
    plomero: mkT('#E52521', '#1D4ED8', '#E52521', '#FFFFFF', true),
    velocista: mkT('#C8102E', '#C8102E', '#C8102E', '#C8102E', true),
    armadura: mkT('#B91C1C', '#B91C1C', '#B91C1C', '#B91C1C', true),
    ranger: mkT('#DC2626', '#DC2626', '#DC2626', '#F8FAFC', true),
    'tirano-blanco': mkT('#F4F4F8', '#F4F4F8', '#F4F4F8', '#F4F4F8', true),
    mago: mkT('#2E2A4A', '#2E2A4A', '#2E2A4A', '#F7C69E', true),
    'calvo-capa': mkT('#FACC15', '#FACC15', '#FACC15', '#DC2626', true),
    bombero: mkT('#C28E36', '#A67728', '#C28E36', '#18181B', true),
    policia: mkT('#1E3A5F', '#172C49', '#1E3A5F', '#F7C69E', true),
    militar: mkT('#4B6439', '#3E532F', '#4B6439', '#2B3A20', true),
    marino: mkT('#F8FAFC', '#F8FAFC', '#F8FAFC', '#F7C69E', true),
    'bruja-escarlata': mkT('#991B1B', '#7F1D1D', '#991B1B', '#EF4444', true),
    arcangel: mkT('#F8FAFC', '#F8FAFC', '#F8FAFC', '#FACC15', true),
    'guerrero-naranja': mkT('#F97316', '#F97316', '#F97316', '#2563EB', true),
    'capa-nubes': mkT('#14151A', '#14151A', '#14151A', '#14151A', true),
    'pelo-rosa': mkT('#F472B6', '#334155', '#F472B6', '#F7C69E', true),
    'mascara-metal': mkT('#15803D', '#475569', '#94A3B8', '#94A3B8', true),
    filosofo: mkT('#F8FAFC', '#F8FAFC', '#F7C69E', '#F7C69E', true),
    destapador: mkT('#2563EB', '#1E3A8A', '#2563EB', '#F7C69E', true),
    cartero: mkT('#60A5FA', '#1E3A8A', '#60A5FA', '#F7C69E', true),
    heladero: mkT('#F8FAFC', '#34D399', '#F8FAFC', '#F7C69E', true),
    taquero: mkT('#F8FAFC', '#334155', '#F8FAFC', '#F7C69E', true),
  };
}

export function registrarSkinsDia5({
  THREE, mergeGeometries, pintar, T, R, seg, pieza, extra, digito, vc, tinte, skins,
}) {
  const unir = (lista) => {
    const noIdx = lista.some((g) => !g.index);
    return mergeGeometries(noIdx ? lista.map((g) => (g.index ? g.toNonIndexed() : g)) : lista);
  };
  const luzCel = new THREE.MeshStandardMaterial({
    color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.75, roughness: 0.2,
  });
  const luzRoja = new THREE.MeshStandardMaterial({
    color: '#FCA5A5', emissive: '#EF4444', emissiveIntensity: 1.2, roughness: 0.2,
  });
  const luzOro = new THREE.MeshStandardMaterial({
    color: '#FEF08A', emissive: '#FACC15', emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.3,
  });
  const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.72 });

  // Cara humana sobre el casco (radio 0.21 > 0.20 del casco base, ojos mirando a +z)
  const cara = ({ piel = '#F5C29B', cejas = '#2D1E17', narizEsc = 1, boca = true, seria = false } = {}) => {
    const p = [
      pintar(new THREE.SphereGeometry(0.21, seg + 2, seg), piel, T(0, 1.66, 0)),
      pintar(new THREE.SphereGeometry(0.026 * narizEsc, 7, 5), piel, T(0, 1.645, 0.218)),
    ];
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.SphereGeometry(0.042, 6, 5), piel, R(s * 0.21, 1.655, -0.01, 0, 0, 0, 0.55, 1, 0.8)),
        pintar(new THREE.SphereGeometry(0.036, 7, 5), '#FFFFFF', R(s * 0.068, 1.685, 0.196, 0, 0, 0, 0.95, seria ? 0.75 : 1.1, 0.45)),
        pintar(new THREE.SphereGeometry(0.02, 6, 5), '#141418', R(s * 0.068, 1.685, 0.207, 0, 0, 0, 0.95, seria ? 0.8 : 1.1, 0.45)),
        pintar(new THREE.BoxGeometry(0.056, 0.013, 0.016), cejas, R(s * 0.068, 1.732, 0.196, 0, 0, seria ? 0 : -s * 0.08)),
      );
    }
    if (boca) p.push(pintar(new THREE.BoxGeometry(0.068, 0.014, 0.016), '#7C2D12', T(0, 1.585, 0.202)));
    return p;
  };

  // Capa larga detrás de la mochila (z = -0.43 para no atravesar la mochila en -0.38)
  const capa = (col, largo = 1.04) => [
    pintar(new THREE.BoxGeometry(0.56, 0.1, 0.32), col, T(0, 1.49, -0.26)),
    pintar(new THREE.BoxGeometry(0.58, largo, 0.04), col, R(0, 1.48 - largo * 0.5, -0.43, 0.09, 0, 0)),
  ];

  // =========================================================================
  // 1. SKINS DE CUERPO COMPLETO (reemplazan al astronauta)
  // =========================================================================

  // erizo: azul, púas grandes hacia atrás, hocico/barriga crema, ojos juntos, guantes blancos, zapatos rojos con banda blanca
  if (pieza('erizo', () => {
    const p = [
      pintar(new THREE.SphereGeometry(0.22, seg + 2, seg), '#1D5CE5', R(0, 0.78, 0, 0, 0, 0, 0.96, 1.18, 0.9)),
      pintar(new THREE.SphereGeometry(0.165, seg, 8), '#F3D2A2', R(0, 0.77, 0.12, 0, 0, 0, 0.85, 1.05, 0.55)),
      pintar(new THREE.ConeGeometry(0.07, 0.24, 6), '#1D5CE5', R(0, 0.68, -0.24, -1.25, 0, 0)),
      // Cabeza + hocico + nariz
      pintar(new THREE.SphereGeometry(0.245, seg + 4, seg), '#1D5CE5', T(0, 1.24, 0.02)),
      pintar(new THREE.SphereGeometry(0.135, seg, 8), '#F3D2A2', R(0, 1.165, 0.2, 0, 0, 0, 1.25, 0.72, 0.78)),
      pintar(new THREE.SphereGeometry(0.036, 7, 5), '#111218', R(0, 1.215, 0.315, 0, 0, 0, 0.85, 0.75, 1.3)),
    ];
    for (const s of [-1, 1]) {
      // Brazos crema + guantes blancos
      p.push(
        pintar(new THREE.CylinderGeometry(0.042, 0.038, 0.32, 7), '#F3D2A2', R(s * 0.25, 0.77, 0, 0, 0, s * 0.18)),
        pintar(new THREE.SphereGeometry(0.088, 8, 6), '#FFFFFF', T(s * 0.28, 0.58, 0.02)),
        // Ojos grandes blancos juntos + pupilas verdes/negras
        pintar(new THREE.SphereGeometry(0.095, 9, 7), '#FFFFFF', R(s * 0.068, 1.285, 0.205, 0, 0, 0, 0.88, 1.32, 0.55)),
        pintar(new THREE.SphereGeometry(0.044, 7, 5), '#16A34A', R(s * 0.055, 1.282, 0.252, 0, 0, 0, 0.72, 1.25, 0.45)),
        pintar(new THREE.SphereGeometry(0.024, 6, 5), '#111218', R(s * 0.055, 1.282, 0.268, 0, 0, 0, 0.75, 1.2, 0.45)),
        // Orejas
        pintar(new THREE.ConeGeometry(0.078, 0.18, 5), '#1D5CE5', R(s * 0.15, 1.46, 0.04, 0, 0, -s * 0.32)),
        pintar(new THREE.ConeGeometry(0.044, 0.11, 5), '#F3D2A2', R(s * 0.15, 1.45, 0.075, 0, 0, -s * 0.32)),
      );
    }
    // 6 púas grandes barridas hacia atrás
    for (const [r, h, px, py, pz, rx, ry, rz] of [
      [0.135, 0.50, 0.00, 1.36, -0.24, -1.25, 0, 0],
      [0.125, 0.46, 0.00, 1.22, -0.26, -1.68, 0, 0],
      [0.110, 0.42, -0.15, 1.30, -0.20, -1.35, -0.35, 0.28],
      [0.110, 0.42, 0.15, 1.30, -0.20, -1.35, 0.35, -0.28],
      [0.095, 0.36, -0.14, 1.15, -0.22, -1.75, -0.25, 0.18],
      [0.095, 0.36, 0.14, 1.15, -0.22, -1.75, 0.25, -0.18],
    ]) {
      p.push(pintar(new THREE.ConeGeometry(r, h, 6), '#1D5CE5', R(px, py, pz, rx, ry, rz)));
    }
    return unir(p);
  })) {
    extra('erizo', unir([
      pintar(new THREE.CylinderGeometry(0.05, 0.045, 0.32, 7), '#1D5CE5', T(0, -0.17, 0)),
      pintar(new THREE.CylinderGeometry(0.07, 0.066, 0.08, 7), '#FFFFFF', T(0, -0.34, 0)),
      pintar(new THREE.BoxGeometry(0.16, 0.14, 0.34), '#E52521', T(0, -0.43, 0.06)),
      pintar(new THREE.BoxGeometry(0.168, 0.052, 0.11), '#FFFFFF', T(0, -0.41, 0.07)),
    ]), vc, 'pierna', true);
  }

  // tortilla: disco grande de frente con manchas tostadas, carita feliz, bracitos y piernas
  if (pieza('tortilla', () => {
    const p = [
      pintar(new THREE.CylinderGeometry(0.7, 0.7, 0.085, seg + 10), '#F2D89B', R(0, 1.06, 0, Math.PI / 2, 0, 0)),
      pintar(new THREE.TorusGeometry(0.7, 0.042, 5, seg + 10), '#D4A85C', T(0, 1.06, 0)),
      // Sonrisa
      pintar(new THREE.TorusGeometry(0.13, 0.022, 5, 10, Math.PI), '#111218', R(0, 1.01, 0.052, 0, 0, Math.PI, 1.1, 0.7, 0.4)),
    ];
    // Manchitas tostadas al frente y atrás (sin texturas)
    for (const [mx, my, rx, ry] of [
      [-0.36, 1.38, 0.11, 0.07], [0.38, 1.34, 0.12, 0.07], [-0.42, 0.84, 0.1, 0.06],
      [0.35, 0.74, 0.11, 0.07], [0.02, 1.54, 0.1, 0.05], [-0.14, 0.62, 0.1, 0.06],
    ]) {
      p.push(
        pintar(new THREE.CylinderGeometry(1, 1, 0.012, 7), '#9A5B25', R(mx, my, 0.044, Math.PI / 2, 0, 0, rx, 1, ry)),
        pintar(new THREE.CylinderGeometry(1, 1, 0.012, 7), '#9A5B25', R(-mx, my, -0.044, Math.PI / 2, 0, 0, rx, 1, ry)),
      );
    }
    for (const s of [-1, 1]) {
      p.push(
        // Ojos + mejillas
        pintar(new THREE.SphereGeometry(0.082, 8, 6), '#111218', R(s * 0.2, 1.18, 0.052, 0, 0, 0, 0.95, 1.15, 0.35)),
        pintar(new THREE.SphereGeometry(0.026, 6, 4), '#FFFFFF', T(s * 0.22, 1.21, 0.074)),
        pintar(new THREE.SphereGeometry(0.065, 7, 5), '#FB7185', R(s * 0.32, 1.05, 0.05, 0, 0, 0, 1.1, 0.65, 0.25)),
        // Bracitos con guantes blancos
        pintar(new THREE.CylinderGeometry(0.042, 0.04, 0.32, 7), '#D9B16A', R(s * 0.8, 0.98, 0, 0, 0, s * 0.65)),
        pintar(new THREE.SphereGeometry(0.082, 8, 6), '#FFFFFF', T(s * 0.92, 0.86, 0.02)),
      );
    }
    return unir(p);
  })) {
    extra('tortilla', unir([
      pintar(new THREE.CylinderGeometry(0.05, 0.046, 0.34, 7), '#D9B16A', T(0, -0.18, 0)),
      pintar(new THREE.BoxGeometry(0.16, 0.13, 0.26), '#E52521', T(0, -0.435, 0.04)),
    ]), vc, 'pierna', true);
  }

  // robot-cubo: cubo amarillo-ocre oxidado, orugas triangulares, cuello fino, ojos binoculares grandes
  pieza('robot-cubo', () => {
    const p = [
      // Cuerpo cúbico + franja oxidada + panel pecho
      pintar(new THREE.BoxGeometry(0.58, 0.56, 0.54), '#E5A524', T(0, 0.64, 0)),
      pintar(new THREE.BoxGeometry(0.6, 0.12, 0.56), '#8C4A1C', T(0, 0.42, 0)),
      pintar(new THREE.BoxGeometry(0.46, 0.14, 0.04), '#64748B', T(0, 0.8, 0.27)),
      pintar(new THREE.BoxGeometry(0.14, 0.09, 0.025), '#FACC15', T(0.12, 0.8, 0.295)),
      // Cuello fino
      pintar(new THREE.CylinderGeometry(0.052, 0.062, 0.34, 8), '#64748B', R(0, 1.07, -0.02, 0.18, 0, 0)),
    ];
    for (const s of [-1, 1]) {
      p.push(
        // Orugas triangulares a los lados (tocando y = 0)
        pintar(new THREE.BoxGeometry(0.18, 0.3, 0.62), '#27303F', T(s * 0.36, 0.15, 0)),
        pintar(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 10), '#64748B', R(s * 0.36, 0.15, 0.22, 0, 0, Math.PI / 2)),
        pintar(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 10), '#64748B', R(s * 0.36, 0.15, -0.22, 0, 0, Math.PI / 2)),
        pintar(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10), '#64748B', R(s * 0.36, 0.33, -0.04, 0, 0, Math.PI / 2)),
        // Brazos con pinzas
        pintar(new THREE.BoxGeometry(0.08, 0.09, 0.38), '#64748B', T(s * 0.34, 0.74, 0.24)),
        pintar(new THREE.BoxGeometry(0.09, 0.12, 0.14), '#8C4A1C', T(s * 0.34, 0.72, 0.46)),
        // Ojos binoculares grandes
        pintar(new THREE.BoxGeometry(0.24, 0.18, 0.28), '#94A3B8', R(s * 0.155, 1.24, 0.02, 0, 0, -s * 0.14)),
        pintar(new THREE.CylinderGeometry(0.072, 0.072, 0.06, 10), '#0F172A', R(s * 0.155, 1.24, 0.165, Math.PI / 2, 0, 0)),
        pintar(new THREE.SphereGeometry(0.026, 6, 5), '#93C5FD', T(s * 0.155 + 0.024, 1.265, 0.195)),
      );
    }
    return unir(p);
  });

  // robot-huevo: blanco liso flotante (hueco con el suelo), cabeza separada con pantalla negra, ojos celestes brillantes, brazos-aleta
  if (pieza('robot-huevo', () => unir([
    pintar(new THREE.SphereGeometry(0.28, seg + 4, seg + 2), '#F8FAFC', R(0, 0.96, 0, 0, 0, 0, 0.92, 1.48, 0.88)),
    pintar(new THREE.SphereGeometry(0.225, seg + 4, seg + 2), '#F8FAFC', R(0, 1.56, 0, 0, 0, 0, 1.08, 0.86, 0.96)),
    pintar(new THREE.SphereGeometry(0.2, seg + 4, seg + 2), '#090D16', R(0, 1.56, 0.145, 0, 0, 0, 1.02, 0.73, 0.53)),
    ...[-1, 1].map((s) => pintar(new THREE.SphereGeometry(0.11, 10, 8), '#F8FAFC', R(s * 0.34, 0.94, 0.02, 0, 0, s * 0.12, 0.45, 2.35, 0.85))),
  ]))) {
    extra('robot-huevo', unir([-1, 1].map((s) =>
      new THREE.SphereGeometry(0.055, 10, 8).applyMatrix4(R(s * 0.082, 1.57, 0.248, 0, s * 0.28, -s * 0.12, 1.12, 0.72, 0.38)),
    )), luzCel);
  }

  // gatuno: gato de pie, color del pelaje desde skins[i].color (userData.col), barriga/hocico/ojos en otra malla
  {
    const gt = pieza('gatuno', () => unir([
      new THREE.CapsuleGeometry(0.2, 0.32, 3, seg + 2).translate(0, 0.72, 0),
      new THREE.SphereGeometry(0.195, seg + 2, seg).applyMatrix4(R(0, 1.12, 0.01, 0, 0, 0, 1.06, 0.96, 0.98)),
      ...[-1, 1].flatMap((s) => [
        new THREE.ConeGeometry(0.072, 0.16, 5).applyMatrix4(R(s * 0.125, 1.3, 0.01, 0, 0, -s * 0.28)),
        new THREE.CapsuleGeometry(0.05, 0.24, 3, 6).applyMatrix4(R(s * 0.25, 0.74, 0, 0, 0, s * 0.22)),
      ]),
      new THREE.CylinderGeometry(0.03, 0.038, 0.46, 6).applyMatrix4(R(0, 0.68, -0.32, -0.78, 0, 0)),
      new THREE.SphereGeometry(0.038, 6, 5).translate(0, 0.86, -0.47),
    ]), tinte);
    if (gt) {
      const gtP = extra('gatuno', new THREE.CapsuleGeometry(0.068, 0.24, 3, 7).translate(0, -0.28, 0), tinte, 'pierna', true);
      gt.m.userData.col = new Map();
      gtP.m.userData.col = gt.m.userData.col;
      gt.quienes.forEach((i) => gt.m.userData.col.set(i, new THREE.Color(skins[i].color || '#E8913A')));
      const tmp = new THREE.Color('#ffffff');
      gt.m.setColorAt(0, tmp); gtP.m.setColorAt(0, tmp);
      extra('gatuno', unir([
        pintar(new THREE.SphereGeometry(0.165, 10, 8), '#FFF5E6', R(0, 0.72, 0.178, 0, 0, 0, 0.92, 1.32, 0.38)),
        pintar(new THREE.SphereGeometry(0.075, 8, 6), '#FFF5E6', R(0, 1.08, 0.165, 0, 0, 0, 1.25, 0.8, 0.65)),
        pintar(new THREE.SphereGeometry(0.025, 6, 5), '#FDA4AF', T(0, 1.1, 0.215)),
        ...[-1, 1].flatMap((s) => [
          pintar(new THREE.ConeGeometry(0.04, 0.1, 5), '#FDA4AF', R(s * 0.125, 1.295, 0.045, 0, 0, -s * 0.28)),
          pintar(new THREE.SphereGeometry(0.042, 7, 6), '#111218', T(s * 0.072, 1.15, 0.172)),
          pintar(new THREE.SphereGeometry(0.014, 5, 4), '#FFFFFF', T(s * 0.08, 1.165, 0.208)),
          ...[-0.025, 0, 0.025].map((dy) =>
            pintar(new THREE.BoxGeometry(0.15, 0.009, 0.009), '#18181B', R(s * 0.155, 1.085 + dy, 0.165, 0, 0, s * dy * 4)),
          ),
        ]),
      ]), vc);
    }
  }

  // loro: verde de pie, pico amarillo curvo, alas con rojo y azul, cola larga
  if (pieza('loro', () => {
    const p = [
      pintar(new THREE.SphereGeometry(0.28, seg + 2, seg), '#22C55E', R(0, 0.76, 0, 0, 0, 0, 0.96, 1.28, 0.92)),
      pintar(new THREE.SphereGeometry(0.21, seg, 8), '#86EFAC', R(0, 0.74, 0.12, 0, 0, 0, 0.88, 1.12, 0.55)),
      pintar(new THREE.ConeGeometry(0.11, 0.62, 7), '#2563EB', R(0, 0.48, -0.3, -2.35, 0, 0)),
      // Cabeza + pico amarillo curvo + penacho
      pintar(new THREE.SphereGeometry(0.2, seg + 2, seg), '#22C55E', T(0, 1.2, 0.03)),
      pintar(new THREE.ConeGeometry(0.095, 0.24, 8), '#F59E0B', R(0, 1.18, 0.26, Math.PI / 2 + 0.35, 0, 0)),
      pintar(new THREE.ConeGeometry(0.062, 0.14, 7), '#92400E', R(0, 1.115, 0.22, Math.PI / 2 + 0.15, 0, 0)),
      pintar(new THREE.ConeGeometry(0.05, 0.24, 6), '#EF4444', R(0, 1.46, 0.08, 0.22, 0, 0)),
      pintar(new THREE.ConeGeometry(0.046, 0.25, 6), '#FACC15', R(0, 1.47, 0.01, -0.12, 0, 0)),
      pintar(new THREE.ConeGeometry(0.042, 0.22, 6), '#2563EB', R(0, 1.44, -0.06, -0.45, 0, 0)),
    ];
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.SphereGeometry(0.056, 8, 6), '#FFFFFF', T(s * 0.115, 1.24, 0.165)),
        pintar(new THREE.SphereGeometry(0.03, 6, 5), '#111218', T(s * 0.138, 1.24, 0.195)),
        // Alas con rojo y azul
        pintar(new THREE.SphereGeometry(0.14, 8, 6), '#22C55E', R(s * 0.29, 0.72, 0, 0, 0, s * 0.15, 0.42, 1.9, 1.1)),
        pintar(new THREE.SphereGeometry(0.1, 7, 5), '#EF4444', R(s * 0.31, 0.8, 0.02, 0, 0, s * 0.15, 0.38, 0.95, 0.9)),
        pintar(new THREE.SphereGeometry(0.11, 7, 5), '#2563EB', R(s * 0.31, 0.58, -0.02, 0, 0, s * 0.15, 0.36, 1.25, 0.95)),
      );
    }
    return unir(p);
  })) {
    extra('loro', unir([
      pintar(new THREE.CylinderGeometry(0.038, 0.034, 0.36, 6), '#F97316', T(0, -0.22, 0)),
      pintar(new THREE.BoxGeometry(0.14, 0.07, 0.24), '#F97316', T(0, -0.465, 0.05)),
    ]), vc, 'pierna', true);
  }

  // coco: coco café peludo con cara y patitas
  if (pieza('coco', () => {
    const p = [
      pintar(new THREE.SphereGeometry(0.42, seg + 4, seg + 2), '#6B3E26', R(0, 0.84, 0, 0, 0, 0, 0.96, 1.08, 0.94)),
      pintar(new THREE.TorusGeometry(0.09, 0.018, 5, 10, Math.PI), '#FFFFFF', R(0, 0.78, 0.375, 0.15, 0, Math.PI, 1.15, 0.65, 0.35)),
    ];
    for (const [mx, my, mz, rx, ry, rz] of [
      [0, 1.3, 0, 0, 0, 0], [-0.14, 1.26, 0.04, 0.1, 0, 0.45], [0.14, 1.26, 0.04, 0.1, 0, -0.45],
      [0, 1.24, -0.16, -0.45, 0, 0], [-0.36, 1.04, 0, 0, 0, 1.1], [0.36, 1.04, 0, 0, 0, -1.1],
      [-0.38, 0.84, -0.05, 0, 0, 1.5], [0.38, 0.84, -0.05, 0, 0, -1.5],
    ]) {
      p.push(pintar(new THREE.ConeGeometry(0.055, 0.15, 5), '#3F2212', R(mx, my, mz, rx, ry, rz)));
    }
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.SphereGeometry(0.072, 8, 6), '#FFFFFF', R(s * 0.12, 0.92, 0.37, 0, 0, 0, 0.95, 1.15, 0.45)),
        pintar(new THREE.SphereGeometry(0.036, 6, 5), '#111218', T(s * 0.12, 0.92, 0.4)),
        pintar(new THREE.CylinderGeometry(0.045, 0.042, 0.3, 6), '#6B3E26', R(s * 0.46, 0.74, 0, 0, 0, s * 0.35)),
        pintar(new THREE.SphereGeometry(0.078, 7, 5), '#FFFFFF', T(s * 0.54, 0.6, 0.02)),
      );
    }
    return unir(p);
  })) {
    extra('coco', unir([
      pintar(new THREE.CylinderGeometry(0.052, 0.048, 0.34, 7), '#6B3E26', T(0, -0.2, 0)),
      pintar(new THREE.BoxGeometry(0.15, 0.12, 0.24), '#4A2815', T(0, -0.44, 0.04)),
    ]), vc, 'pierna', true);
  }

  // bola-cafe: criatura redonda café peluda con ojos grandes
  pieza('bola-cafe', () => {
    const pts = [
      new THREE.Vector2(0.001, 0), new THREE.Vector2(0.24, 0.02), new THREE.Vector2(0.42, 0.14),
      new THREE.Vector2(0.49, 0.34), new THREE.Vector2(0.46, 0.58), new THREE.Vector2(0.38, 0.82),
      new THREE.Vector2(0.28, 1.02), new THREE.Vector2(0.16, 1.14), new THREE.Vector2(0.001, 1.19),
    ];
    const p = [
      pintar(new THREE.LatheGeometry(pts, seg + 6), '#B88454', R(0, 0, 0, 0, 0, 0, 1.05, 1, 0.94)),
      pintar(new THREE.TorusGeometry(0.11, 0.022, 5, 10, Math.PI), '#5C3317', R(0, 0.52, 0.415, 0.12, 0, Math.PI, 1.1, 0.62, 0.35)),
    ];
    for (const [mx, my, mz, rx, rz] of [
      [0, 1.22, 0, 0, 0], [-0.14, 1.12, 0.04, 0.1, 0.45], [0.14, 1.12, 0.04, 0.1, -0.45],
      [-0.44, 0.62, 0, 0, 1.3], [0.44, 0.62, 0, 0, -1.3], [-0.46, 0.38, -0.05, 0, 1.5], [0.46, 0.38, -0.05, 0, -1.5],
    ]) {
      p.push(pintar(new THREE.ConeGeometry(0.052, 0.13, 5), '#8C5C34', R(mx, my, mz, rx, 0, rz)));
    }
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.SphereGeometry(0.105, 9, 7), '#FFFFFF', R(s * 0.14, 0.68, 0.36, 0, 0, 0, 0.95, 1.15, 0.45)),
        pintar(new THREE.SphereGeometry(0.056, 7, 5), '#111218', R(s * 0.14, 0.67, 0.405, 0, 0, 0, 0.95, 1.1, 0.45)),
        pintar(new THREE.SphereGeometry(0.022, 5, 4), '#FFFFFF', T(s * 0.165, 0.72, 0.425)),
        pintar(new THREE.SphereGeometry(0.055, 6, 5), '#E88D72', R(s * 0.25, 0.54, 0.37, 0, 0, 0, 1.15, 0.68, 0.3)),
      );
    }
    return unir(p);
  });

  // auto-carreras: auto rojo de carreras ~2,4 m con ojos en parabrisas, ruedas negras y alerón (frente +z)
  pieza('auto-carreras', () => {
    const p = [
      // Chasis bajo (~2.4 m) + capó inclinado + cabina + sonrisa frontal
      pintar(new THREE.BoxGeometry(1.18, 0.38, 2.38), '#E52521', T(0, 0.4, 0)),
      pintar(new THREE.BoxGeometry(1.12, 0.22, 0.88), '#E52521', R(0, 0.56, 0.72, 0.14, 0, 0)),
      pintar(new THREE.BoxGeometry(1.04, 0.34, 0.92), '#C81E1E', T(0, 0.74, -0.18)),
      pintar(new THREE.BoxGeometry(0.68, 0.08, 0.04), '#F8FAFC', T(0, 0.31, 1.2)),
      // Parabrisas blanco inclinado + marco rojo superior
      pintar(new THREE.BoxGeometry(1.02, 0.42, 0.06), '#F8FAFC', R(0, 0.74, 0.36, -0.52, 0, 0)),
      pintar(new THREE.BoxGeometry(1.06, 0.07, 0.08), '#E52521', R(0, 0.92, 0.25, -0.52, 0, 0)),
      // Alerón trasero rojo
      pintar(new THREE.BoxGeometry(1.26, 0.07, 0.24), '#E52521', T(0, 0.94, -1.06)),
    ];
    for (const s of [-1, 1]) {
      p.push(
        // Franjas laterales amarillas + faros + soportes alerón
        pintar(new THREE.BoxGeometry(0.04, 0.1, 1.45), '#FACC15', T(s * 0.6, 0.42, 0)),
        pintar(new THREE.BoxGeometry(0.22, 0.1, 0.04), '#FEF08A', T(s * 0.38, 0.46, 1.2)),
        pintar(new THREE.BoxGeometry(0.08, 0.36, 0.16), '#E52521', T(s * 0.46, 0.75, -1.06)),
        // Ojos en el parabrisas
        pintar(new THREE.SphereGeometry(0.11, 9, 7), '#2563EB', R(s * 0.23, 0.75, 0.395, -0.52, 0, 0, 0.95, 1.1, 0.32)),
        pintar(new THREE.SphereGeometry(0.06, 7, 5), '#111218', R(s * 0.23, 0.75, 0.415, -0.52, 0, 0, 0.95, 1.1, 0.32)),
        pintar(new THREE.SphereGeometry(0.025, 5, 4), '#FFFFFF', T(s * 0.26, 0.79, 0.425)),
      );
      // 4 ruedas negras con rin rojo tocando y = 0
      for (const rz of [0.74, -0.74]) {
        p.push(
          pintar(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12), '#18181B', R(s * 0.61, 0.22, rz, 0, 0, Math.PI / 2)),
          pintar(new THREE.CylinderGeometry(0.12, 0.12, 0.175, 10), '#E52521', R(s * 0.61, 0.22, rz, 0, 0, Math.PI / 2)),
        );
      }
    }
    return unir(p);
  });

  // chango: chango café de pie, cara y barriga claras, orejas redondas, cola
  if (pieza('chango', () => {
    const p = [
      pintar(new THREE.CapsuleGeometry(0.22, 0.42, 3, seg + 2), '#7C4A24', T(0, 0.84, 0)),
      pintar(new THREE.SphereGeometry(0.18, seg + 2, 10), '#E6B88A', R(0, 0.84, 0.195, 0, 0, 0, 0.94, 1.42, 0.38)),
      // Cabeza + cara clara + boca
      pintar(new THREE.SphereGeometry(0.2, seg + 2, seg), '#7C4A24', T(0, 1.32, 0)),
      pintar(new THREE.SphereGeometry(0.14, seg, 8), '#E6B88A', R(0, 1.27, 0.12, 0, 0, 0, 1.1, 0.85, 0.75)),
      pintar(new THREE.BoxGeometry(0.08, 0.016, 0.02), '#4A2815', T(0, 1.22, 0.22)),
      // Cola larga curvada
      pintar(new THREE.CylinderGeometry(0.03, 0.036, 0.65, 6), '#7C4A24', R(0, 0.74, -0.34, -0.95, 0, 0)),
      pintar(new THREE.SphereGeometry(0.035, 6, 5), '#7C4A24', T(0, 0.95, -0.58)),
    ];
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.SphereGeometry(0.078, 8, 6), '#7C4A24', R(s * 0.21, 1.34, 0, 0, 0, 0, 0.5, 1, 0.9)),
        pintar(new THREE.SphereGeometry(0.052, 7, 5), '#E6B88A', R(s * 0.215, 1.34, 0.015, 0, 0, 0, 0.45, 0.8, 0.7)),
        pintar(new THREE.SphereGeometry(0.034, 7, 5), '#111218', T(s * 0.062, 1.36, 0.185)),
        pintar(new THREE.SphereGeometry(0.011, 5, 4), '#FFFFFF', T(s * 0.07, 1.372, 0.214)),
        // Brazos
        pintar(new THREE.CapsuleGeometry(0.058, 0.34, 3, 6), '#7C4A24', R(s * 0.28, 0.84, 0, 0, 0, s * 0.18)),
        pintar(new THREE.SphereGeometry(0.068, 7, 5), '#E6B88A', T(s * 0.32, 0.6, 0.02)),
      );
    }
    return unir(p);
  })) {
    extra('chango', unir([
      pintar(new THREE.CapsuleGeometry(0.075, 0.26, 3, 7), '#7C4A24', T(0, -0.22, 0)),
      pintar(new THREE.BoxGeometry(0.15, 0.1, 0.24), '#E6B88A', T(0, -0.45, 0.04)),
    ]), vc, 'pierna', true);
  }

  // =========================================================================
  // 2. VARIANTES DE DINO (reúsan geometría de dino con colores por parámetro)
  // =========================================================================
  const dinoPartes = (cuerpoCol, panzaCol, puasCol) => [
    pintar(new THREE.CapsuleGeometry(0.19, 0.34, 3, seg), panzaCol, R(0, 1.15, 0.16, 0, 0, 0, 1, 1, 0.55)),
    pintar(new THREE.SphereGeometry(0.22, seg + 4, seg), cuerpoCol, T(0, 1.67, -0.01)),
    pintar(new THREE.BoxGeometry(0.24, 0.13, 0.24), cuerpoCol, T(0, 1.71, 0.25)),
    pintar(new THREE.SphereGeometry(0.11, 8, 6), cuerpoCol, R(0, 1.71, 0.36, 0, 0, 0, 1.05, 0.6, 0.65)),
    pintar(new THREE.BoxGeometry(0.21, 0.05, 0.18), cuerpoCol, T(0, 1.56, 0.22)),
    pintar(new THREE.BoxGeometry(0.19, 0.08, 0.14), '#2A1518', T(0, 1.61, 0.22)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.SphereGeometry(0.018, 6, 4), '#1A241C', T(s * 0.055, 1.74, 0.4)),
      pintar(new THREE.SphereGeometry(0.042, 8, 6), '#FFF3B0', T(s * 0.11, 1.8, 0.18)),
      pintar(new THREE.SphereGeometry(0.022, 6, 4), '#141418', T(s * 0.12, 1.8, 0.215)),
    ]),
    ...[-0.09, -0.045, 0, 0.045, 0.09].map((x) =>
      pintar(new THREE.ConeGeometry(0.022, 0.055, 4), '#F8FAFC', R(x, 1.62, 0.36 - Math.abs(x) * 0.35, Math.PI, 0, 0)),
    ),
    pintar(new THREE.CylinderGeometry(0.11, 0.16, 0.36, seg), cuerpoCol, R(0, 0.8, -0.34, -1.75, 0, 0)),
    pintar(new THREE.ConeGeometry(0.11, 0.42, seg), cuerpoCol, R(0, 0.78, -0.71, -1.42, 0, 0)),
    ...[
      [1.91, -0.02, -0.15], [1.85, -0.16, -0.65], [1.44, -0.41, -1.57], [1.26, -0.41, -1.57],
      [1.08, -0.41, -1.57], [0.91, -0.38, -0.4], [0.86, -0.56, -0.2], [0.86, -0.74, -0.1],
    ].map(([y, z, rx]) => pintar(new THREE.ConeGeometry(0.038, 0.11, 4), puasCol, R(0, y, z, rx, 0, 0))),
  ];

  pieza('dino-gris', () => unir(dinoPartes('#4E5D52', '#8FA18E', '#6E826E')));

  pieza('taquero-dino', () => unir([
    ...dinoPartes('#3FA846', '#B6E86B', '#9BE048'),
    // Gorro blanco de taquero arriba de la cabeza
    pintar(new THREE.CylinderGeometry(0.21, 0.19, 0.18, seg + 4), '#FFFFFF', T(0, 1.98, 0.02)),
    pintar(new THREE.CylinderGeometry(0.22, 0.22, 0.04, seg + 4), '#E2E8F0', T(0, 1.89, 0.02)),
    // Delantal blanco de taquero con franja verde y roja
    pintar(new THREE.BoxGeometry(0.46, 0.54, 0.05), '#FFFFFF', T(0, 1.06, 0.27)),
    pintar(new THREE.BoxGeometry(0.47, 0.055, 0.056), '#16A34A', T(0, 0.88, 0.272)),
    pintar(new THREE.BoxGeometry(0.47, 0.055, 0.056), '#DC2626', T(0, 0.825, 0.272)),
    pintar(new THREE.CylinderGeometry(0.265, 0.265, 0.055, seg + 4), '#DC2626', T(0, 1.0, 0)),
  ]));

  // =========================================================================
  // 3. SKINS SOBRE EL ASTRONAUTA
  // =========================================================================

  // plomero: gorra roja sin letra, bigote, overol azul con botones amarillos, mangas rojas
  pieza('plomero', () => unir([
    ...cara({ narizEsc: 1.5, cejas: '#3B2314', boca: false }),
    // Bigote negro + pelo café atrás + gorra roja lisa (sin letra)
    ...[-0.075, -0.025, 0.025, 0.075].map((x) =>
      pintar(new THREE.SphereGeometry(0.04, 7, 5), '#18181B', R(x, 1.605, 0.205, 0, 0, 0, 1.1, 0.78, 0.65)),
    ),
    pintar(new THREE.SphereGeometry(0.205, seg + 2, 7), '#4A2C16', T(0, 1.66, -0.04)),
    pintar(new THREE.SphereGeometry(0.23, seg + 4, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), '#E52521', R(0, 1.72, -0.01, 0, 0, 0, 1.05, 0.85, 1.1)),
    pintar(new THREE.CylinderGeometry(0.21, 0.22, 0.036, seg + 4), '#E52521', R(0, 1.74, 0.14, 0.16, 0, 0, 1.02, 1, 0.82)),
    // Overol azul + peto + tirantes + botones amarillos
    pintar(new THREE.CylinderGeometry(0.264, 0.266, 0.28, seg + 4), '#1D4ED8', T(0, 1.02, 0)),
    pintar(new THREE.BoxGeometry(0.36, 0.26, 0.06), '#1D4ED8', T(0, 1.26, 0.245)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.BoxGeometry(0.08, 0.24, 0.05), '#1D4ED8', T(s * 0.135, 1.38, 0.245)),
      pintar(new THREE.BoxGeometry(0.08, 0.05, 0.42), '#1D4ED8', T(s * 0.135, 1.49, 0.02)),
      pintar(new THREE.CylinderGeometry(0.036, 0.036, 0.026, 10), '#FACC15', R(s * 0.135, 1.31, 0.28, Math.PI / 2, 0, 0)),
    ]),
  ]));

  // velocista: traje y máscara rojos, alitas amarillas en sienes, cinturón y rayo amarillo simple
  pieza('velocista', () => unir([
    pintar(new THREE.SphereGeometry(0.21, seg + 4, seg), '#C8102E', T(0, 1.66, 0)),
    pintar(new THREE.SphereGeometry(0.14, 9, 7), '#F5C29B', R(0, 1.585, 0.115, 0, 0, 0, 1, 0.76, 0.82)),
    pintar(new THREE.BoxGeometry(0.065, 0.014, 0.016), '#7C2D12', T(0, 1.565, 0.215)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.SphereGeometry(0.038, 7, 5), '#FFFFFF', R(s * 0.068, 1.69, 0.198, 0, 0, 0, 1, 0.72, 0.45)),
      // Alitas amarillas en las sienes
      pintar(new THREE.ConeGeometry(0.044, 0.19, 5), '#FACC15', R(s * 0.24, 1.72, -0.05, -0.95, 0, -s * 0.45)),
      pintar(new THREE.ConeGeometry(0.034, 0.14, 5), '#FACC15', R(s * 0.23, 1.65, -0.06, -1.15, 0, -s * 0.4)),
    ]),
    // Cinturón amarillo + rayo amarillo simple en el pecho
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.08, seg + 4), '#FACC15', T(0, 0.98, 0)),
    pintar(new THREE.BoxGeometry(0.045, 0.13, 0.025), '#FACC15', R(0.02, 1.32, 0.26, 0, 0, -0.45)),
    pintar(new THREE.BoxGeometry(0.095, 0.038, 0.025), '#FACC15', T(0, 1.26, 0.26)),
    pintar(new THREE.BoxGeometry(0.045, 0.13, 0.025), '#FACC15', R(-0.02, 1.2, 0.26, 0, 0, -0.45)),
  ]));

  // armadura: roja metálica con placa dorada en la cara, ojos celestes y disco brillante en el pecho
  if (pieza('armadura', () => unir([
    pintar(new THREE.SphereGeometry(0.212, seg + 4, seg), '#B91C1C', T(0, 1.66, 0)),
    pintar(new THREE.BoxGeometry(0.15, 0.075, 0.05), '#B91C1C', T(0, 1.785, 0.195)),
    ...[-1, 1].map((s) => pintar(new THREE.SphereGeometry(0.125, 8, 6), '#B91C1C', R(s * 0.31, 1.43, 0, 0, 0, 0, 1, 0.78, 1))),
    pintar(new THREE.TorusGeometry(0.09, 0.018, 6, 12), '#CBD5E1', T(0, 1.28, 0.255)),
  ]), metalMat)) {
    extra('armadura', unir([
      pintar(new THREE.BoxGeometry(0.23, 0.27, 0.1), '#FCD34D', T(0, 1.655, 0.165)),
      pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.11, seg + 4), '#FCD34D', T(0, 1.0, 0)),
    ]), vc);
    extra('armadura', unir([
      new THREE.CylinderGeometry(0.078, 0.078, 0.024, 12).applyMatrix4(R(0, 1.28, 0.258, Math.PI / 2, 0, 0)),
      ...[-1, 1].map((s) => new THREE.BoxGeometry(0.074, 0.032, 0.026).applyMatrix4(R(s * 0.06, 1.69, 0.222, 0, 0, -s * 0.1))),
    ]), luzCel);
  }

  // ranger: traje rojo con rombos blancos en pecho y casco rojo con visor negro
  pieza('ranger', () => unir([
    pintar(new THREE.SphereGeometry(0.214, seg + 4, seg), '#DC2626', T(0, 1.66, 0)),
    pintar(new THREE.CylinderGeometry(0.22, 0.22, 0.11, seg + 4, 1, false, -1.15, 2.3), '#0F172A', T(0, 1.685, 0.008)),
    pintar(new THREE.BoxGeometry(0.145, 0.08, 0.05), '#CBD5E1', T(0, 1.575, 0.195)),
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.08, seg + 4), '#F8FAFC', T(0, 0.98, 0)),
    pintar(new THREE.BoxGeometry(0.12, 0.1, 0.04), '#CBD5E1', T(0, 0.98, 0.265)),
    ...[-0.14, 0, 0.14].map((x) => pintar(new THREE.BoxGeometry(0.09, 0.09, 0.024), '#F8FAFC', R(x, 1.28, 0.258, 0, 0, Math.PI / 4))),
  ]));

  // tirano-blanco: cuerpo blanco, domo y hombreras moradas lisas, cara blanca de ojos rojos, cola
  pieza('tirano-blanco', () => unir([
    pintar(new THREE.SphereGeometry(0.21, seg + 4, seg), '#F4F4F8', R(0, 1.66, 0, 0, 0, 0, 0.96, 1.05, 0.98)),
    pintar(new THREE.SphereGeometry(0.195, seg + 4, seg), '#7C3AED', R(0, 1.74, -0.005, 0, 0, 0, 0.96, 0.78, 0.98)),
    pintar(new THREE.SphereGeometry(0.14, 10, 8), '#7C3AED', R(0, 1.26, 0.21, 0, 0, 0, 1.15, 0.92, 0.42)),
    pintar(new THREE.BoxGeometry(0.075, 0.012, 0.02), '#4C1D95', T(0, 1.585, 0.205)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.CylinderGeometry(0.05, 0.05, 0.032, 8), '#7C3AED', R(s * 0.205, 1.655, 0, 0, 0, Math.PI / 2)),
      pintar(new THREE.BoxGeometry(0.058, 0.024, 0.025), '#EF4444', R(s * 0.064, 1.68, 0.204, 0, 0, -s * 0.18)),
      pintar(new THREE.SphereGeometry(0.125, 8, 6), '#7C3AED', R(s * 0.31, 1.44, 0, 0, 0, 0, 1.1, 0.72, 0.95)),
    ]),
    // Cola blanca larga detrás de la mochila
    pintar(new THREE.CylinderGeometry(0.06, 0.046, 0.62, 8), '#F4F4F8', R(0, 0.82, -0.44, -1.25, 0, 0)),
    pintar(new THREE.CylinderGeometry(0.046, 0.026, 0.52, 8), '#F4F4F8', R(0, 0.87, -0.9, -1.82, 0, 0)),
  ]));

  // mago: sombrero cónico ancho y túnica larga tintados por skins[i].color; estrellas/barba/cara y bastón en otras mallas
  {
    const mg = pieza('mago', () => unir([
      // Túnica larga cónica
      new THREE.CylinderGeometry(0.27, 0.41, 1.04, seg + 6).translate(0, 0.78, 0),
      // Sombrero cónico ancho
      new THREE.CylinderGeometry(0.42, 0.44, 0.035, seg + 8).translate(0, 1.85, 0),
      new THREE.ConeGeometry(0.22, 0.56, seg + 4).applyMatrix4(R(0, 2.15, -0.02, -0.14, 0, 0.06)),
    ]), tinte);
    if (mg) {
      mg.m.userData.col = new Map();
      mg.quienes.forEach((i) => mg.m.userData.col.set(i, new THREE.Color(skins[i].color || '#3B4CC0')));
      mg.m.setColorAt(0, new THREE.Color('#ffffff'));
      // Malla 2: cara, barba blanca, cinta/cinturón dorados y estrellas amarillas sobre túnica y sombrero
      const est = [
        [0, 2.08, 0.16], [-0.12, 1.98, 0.09], [0.12, 2.02, 0.09], [0, 2.06, -0.18],
        [-0.18, 1.16, 0.25], [0.16, 1.24, 0.24], [0, 0.72, 0.35], [-0.24, 0.56, 0.28], [0.24, 0.58, 0.28],
        [0, 0.74, -0.35], [-0.22, 0.56, -0.28], [0.22, 0.56, -0.28],
      ].map(([x, y, z]) => pintar(new THREE.OctahedronGeometry(0.042, 0), '#FFD23F', T(x, y, z)));
      extra('mago', unir([
        ...cara({ cejas: '#F8FAFC', boca: false }),
        pintar(new THREE.ConeGeometry(0.145, 0.38, 8), '#F8FAFC', R(0, 1.42, 0.14, Math.PI + 0.12, 0, 0)),
        pintar(new THREE.SphereGeometry(0.085, 7, 5), '#F8FAFC', R(0, 1.57, 0.18, 0, 0, 0, 1.35, 0.55, 0.55)),
        pintar(new THREE.CylinderGeometry(0.225, 0.23, 0.055, seg + 4), '#FACC15', T(0, 1.885, 0)),
        pintar(new THREE.CylinderGeometry(0.32, 0.33, 0.075, seg + 6), '#FACC15', T(0, 1.04, 0)),
        ...est,
      ]), vc);
      // Malla 3: bastón mágico en la mano derecha
      extra('mago', unir([
        pintar(new THREE.CylinderGeometry(0.025, 0.03, 1.5, 6), '#6B3E26', R(0.04, -0.42, 0.14, 0.22, 0, 0)),
        pintar(new THREE.SphereGeometry(0.1, 8, 6), '#7DD3FC', T(0.04, 0.34, 0.3)),
      ]), vc, 'mano');
    }
  }

  // calvo-capa: cabeza calva seria, traje amarillo, guantes rojos, capa blanca
  pieza('calvo-capa', () => unir([
    ...cara({ seria: true }),
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.08, seg + 4), '#18181B', T(0, 0.98, 0)),
    pintar(new THREE.BoxGeometry(0.11, 0.09, 0.04), '#F59E0B', T(0, 0.98, 0.265)),
    ...capa('#F8FAFC', 1.04),
  ]));

  // bombero: casco rojo, traje ocre con franjas reflectantes
  if (pieza('bombero', () => unir([
    ...cara(),
    // Casco rojo con visera trasera y escudo dorado
    pintar(new THREE.SphereGeometry(0.228, seg + 4, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), '#DC2626', R(0, 1.765, -0.01, 0, 0, 0, 1.02, 0.82, 1.08)),
    pintar(new THREE.CylinderGeometry(0.245, 0.27, 0.034, seg + 4), '#DC2626', R(0, 1.768, -0.03, -0.08, 0, 0, 1, 1, 1.24)),
    pintar(new THREE.BoxGeometry(0.09, 0.11, 0.03), '#FACC15', T(0, 1.84, 0.225)),
    // Franjas reflectantes verde-lima y plata sobre el traje ocre
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.08, seg + 4), '#D9F99D', T(0, 1.02, 0)),
    pintar(new THREE.CylinderGeometry(0.268, 0.268, 0.032, seg + 4), '#E2E8F0', T(0, 1.02, 0)),
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.07, seg + 4), '#D9F99D', T(0, 1.24, 0)),
  ]))) {
    extra('bombero', unir([
      pintar(new THREE.TorusGeometry(0.15, 0.03, 6, 12), '#FACC15', R(0.04, -0.62, 0.14, 0, Math.PI / 2, 0)),
      pintar(new THREE.CylinderGeometry(0.03, 0.042, 0.22, 8), '#D97706', R(0.04, -0.58, 0.3, Math.PI / 2, 0, 0)),
    ]), vc, 'mano');
  }

  // policia: gorra y uniforme azul, placa dorada
  pieza('policia', () => unir([
    ...cara(),
    pintar(new THREE.CylinderGeometry(0.235, 0.205, 0.13, seg + 4), '#1E3A5F', T(0, 1.82, 0)),
    pintar(new THREE.CylinderGeometry(0.21, 0.21, 0.04, seg + 4), '#111827', T(0, 1.75, 0)),
    pintar(new THREE.CylinderGeometry(0.2, 0.21, 0.03, seg + 4), '#111827', R(0, 1.735, 0.13, 0.14, 0, 0, 1, 1, 0.78)),
    pintar(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 6), '#FACC15', R(0, 1.825, 0.22, Math.PI / 2, 0, 0)),
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.08, seg + 4), '#111827', T(0, 0.98, 0)),
    pintar(new THREE.BoxGeometry(0.09, 0.08, 0.04), '#FACC15', T(0, 0.98, 0.262)),
    pintar(new THREE.BoxGeometry(0.055, 0.24, 0.025), '#111827', T(0, 1.24, 0.254)),
    pintar(new THREE.CylinderGeometry(0.056, 0.056, 0.022, 6), '#FACC15', R(0.115, 1.31, 0.258, Math.PI / 2, 0, 0)),
  ]));

  // militar: casco y uniforme verde oliva con manchas
  pieza('militar', () => unir([
    ...cara(),
    pintar(new THREE.SphereGeometry(0.228, seg + 4, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), '#3A4F2B', R(0, 1.765, 0, 0, 0, 0, 1, 0.84, 1)),
    pintar(new THREE.CylinderGeometry(0.232, 0.238, 0.032, seg + 4), '#2F4222', T(0, 1.765, 0)),
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.08, seg + 4), '#2F4222', T(0, 0.98, 0)),
    // Manchas de camuflaje alrededor del torso
    ...[
      [-0.12, 1.28, 0.245, '#2B3B1E'], [0.13, 1.14, 0.245, '#5C4732'], [-0.08, 1.08, 0.248, '#778A55'],
      [0.24, 1.26, 0.02, '#2B3B1E'], [-0.24, 1.16, 0.04, '#5C4732'], [0.1, 1.32, -0.39, '#2B3B1E'],
      [-0.12, 1.12, -0.39, '#778A55'],
    ].map(([x, y, z, col]) => pintar(new THREE.BoxGeometry(0.12, 0.09, 0.028), col, T(x, y, z))),
  ]));

  // marino: gorro blanco, uniforme blanco con cuello azul
  pieza('marino', () => unir([
    ...cara(),
    pintar(new THREE.CylinderGeometry(0.22, 0.2, 0.14, seg + 4), '#FFFFFF', T(0, 1.84, 0)),
    pintar(new THREE.TorusGeometry(0.205, 0.032, 5, seg + 4), '#FFFFFF', R(0, 1.79, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.BoxGeometry(0.48, 0.11, 0.38), '#1E3A8A', T(0, 1.42, 0)),
    pintar(new THREE.ConeGeometry(0.08, 0.18, 5), '#1E3A8A', R(0, 1.28, 0.255, Math.PI, 0, 0)),
  ]));

  // bruja-escarlata: corona/tiara roja, pelo castaño largo, traje rojo oscuro, capa y brillo rojo en manos
  if (pieza('bruja-escarlata', () => unir([
    ...cara({ cejas: '#5C2415' }),
    // Pelo castaño largo
    pintar(new THREE.SphereGeometry(0.225, seg + 2, 8), '#6B2D1B', R(0, 1.68, -0.04, 0, 0, 0, 1.06, 1.1, 1)),
    ...[-1, 1].map((s) => pintar(new THREE.CapsuleGeometry(0.065, 0.34, 3, 6), '#6B2D1B', T(s * 0.18, 1.48, -0.03))),
    // Corona/tiara roja en M
    pintar(new THREE.BoxGeometry(0.25, 0.045, 0.04), '#DC2626', T(0, 1.77, 0.2)),
    ...[-1, 1].map((s) => pintar(new THREE.ConeGeometry(0.044, 0.16, 5), '#DC2626', R(s * 0.088, 1.84, 0.2, 0, 0, -s * 0.18))),
    ...capa('#DC2626', 1.06),
  ]))) {
    extra('bruja-escarlata', new THREE.SphereGeometry(0.11, 8, 6).translate(0, -0.62, 0.06), luzRoja, 'mano');
  }

  // arcangel: alas blancas grandes, aureola dorada, túnica blanca y dorada
  if (pieza('arcangel', () => unir([
    pintar(new THREE.CylinderGeometry(0.265, 0.36, 0.65, seg + 4), '#F8FAFC', T(0, 0.88, 0)),
    pintar(new THREE.CylinderGeometry(0.268, 0.268, 0.08, seg + 4), '#FACC15', T(0, 1.02, 0)),
    pintar(new THREE.BoxGeometry(0.14, 0.42, 0.03), '#FACC15', T(0, 1.24, 0.255)),
    // 2 alas blancas grandes detrás de la mochila
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.BoxGeometry(0.72, 0.36, 0.05), '#FFFFFF', R(s * 0.46, 1.46, -0.44, 0, -s * 0.35, s * 0.24)),
      pintar(new THREE.BoxGeometry(0.58, 0.26, 0.04), '#F1F5F9', R(s * 0.42, 1.2, -0.44, 0, -s * 0.35, s * 0.1)),
    ]),
  ]))) {
    extra('arcangel', new THREE.TorusGeometry(0.18, 0.026, 6, seg + 6).rotateX(Math.PI / 2).translate(0, 2.04, 0), luzOro);
  }

  // guerrero-naranja: pelo negro en puntas (como pelo-puntas), cara visible, traje naranja con faja azul
  pieza('guerrero-naranja', () => {
    const p = [
      ...cara({ cejas: '#141418' }),
      pintar(new THREE.SphereGeometry(0.22, seg + 2, 7, 0, Math.PI * 2, 0, 1.25), '#16161A', T(0, 1.69, -0.02)),
      // Faja azul en la cintura + cuello camiseta azul
      pintar(new THREE.CylinderGeometry(0.266, 0.266, 0.1, seg + 4), '#1D4ED8', T(0, 0.98, 0)),
      pintar(new THREE.TorusGeometry(0.18, 0.026, 5, seg + 4), '#1D4ED8', R(0, 1.43, 0, Math.PI / 2, 0, 0)),
    ];
    for (let k = 0; k < 9; k++) {
      const a = -1.2 + k * 0.3;
      p.push(pintar(new THREE.ConeGeometry(0.065, 0.3, 5), '#16161A',
        R(Math.sin(a) * 0.13, 1.87 + Math.cos(a) * 0.02, -0.06, -0.45 - Math.abs(a) * 0.15, 0, -a * 0.95)));
    }
    return unir(p);
  });

  // capa-nubes: capa negra larga de cuello alto con nubes rojas de borde blanco
  pieza('capa-nubes', () => {
    const nube = (x, y, z, s = 1) => [
      // Borde blanco ligeramente detrás y más grande + interior rojo delante
      pintar(new THREE.SphereGeometry(0.058 * s, 6, 5), '#FFFFFF', R(x - 0.05 * s, y, z, 0, 0, 0, 1, 0.9, 0.35)),
      pintar(new THREE.SphereGeometry(0.072 * s, 6, 5), '#FFFFFF', R(x, y + 0.02 * s, z, 0, 0, 0, 1, 0.9, 0.35)),
      pintar(new THREE.SphereGeometry(0.058 * s, 6, 5), '#FFFFFF', R(x + 0.05 * s, y, z, 0, 0, 0, 1, 0.9, 0.35)),
      pintar(new THREE.SphereGeometry(0.044 * s, 6, 5), '#DC2626', R(x - 0.05 * s, y, z + (z > 0 ? 0.01 : -0.01), 0, 0, 0, 1, 0.9, 0.35)),
      pintar(new THREE.SphereGeometry(0.056 * s, 6, 5), '#DC2626', R(x, y + 0.02 * s, z + (z > 0 ? 0.01 : -0.01), 0, 0, 0, 1, 0.9, 0.35)),
      pintar(new THREE.SphereGeometry(0.044 * s, 6, 5), '#DC2626', R(x + 0.05 * s, y, z + (z > 0 ? 0.01 : -0.01), 0, 0, 0, 1, 0.9, 0.35)),
    ];
    return unir([
      pintar(new THREE.CylinderGeometry(0.245, 0.27, 0.16, seg + 4), '#14151A', T(0, 1.5, 0)),
      pintar(new THREE.CylinderGeometry(0.27, 0.36, 0.92, seg + 4), '#14151A', T(0, 0.92, 0)),
      ...capa('#14151A', 1.08),
      ...nube(-0.1, 1.24, 0.275, 0.85),
      ...nube(0.11, 0.82, 0.32, 0.9),
      ...nube(-0.14, 1.18, -0.46, 0.95),
      ...nube(0.12, 0.78, -0.49, 0.95),
    ]);
  });

  // pelo-rosa: pelo rosa corto en puntas, cara visible
  pieza('pelo-rosa', () => {
    const p = [
      ...cara({ cejas: '#DB2777' }),
      pintar(new THREE.SphereGeometry(0.222, seg + 2, 7, 0, Math.PI * 2, 0, 1.45), '#F472B6', T(0, 1.69, -0.02)),
    ];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      p.push(pintar(new THREE.ConeGeometry(0.072, 0.22, 5), '#F472B6',
        R(Math.sin(a) * 0.14, 1.88, Math.cos(a) * 0.12 - 0.02, Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45)));
    }
    return unir(p);
  });

  // mascara-metal: casco-máscara gris metálico con ojos negros y capa verde
  pieza('mascara-metal', () => unir([
    pintar(new THREE.SphereGeometry(0.224, seg + 4, seg), '#15803D', T(0, 1.67, -0.02)),
    pintar(new THREE.BoxGeometry(0.23, 0.26, 0.11), '#94A3B8', T(0, 1.66, 0.16)),
    ...[-1, 1].map((s) => pintar(new THREE.BoxGeometry(0.06, 0.026, 0.025), '#111218', T(s * 0.058, 1.69, 0.215))),
    pintar(new THREE.BoxGeometry(0.12, 0.018, 0.022), '#475569', T(0, 1.59, 0.215)),
    ...capa('#15803D', 1.06),
  ]));

  // filosofo: túnica blanca, barba gris, corona de laurel
  pieza('filosofo', () => unir([
    ...cara({ cejas: '#CBD5E1', boca: false }),
    pintar(new THREE.ConeGeometry(0.145, 0.34, 8), '#CBD5E1', R(0, 1.46, 0.14, Math.PI + 0.15, 0, 0)),
    pintar(new THREE.TorusGeometry(0.205, 0.024, 5, seg + 4), '#22C55E', R(0, 1.77, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.CylinderGeometry(0.265, 0.38, 0.98, seg + 4), '#F8FAFC', T(0, 0.78, 0)),
    pintar(new THREE.BoxGeometry(0.13, 0.56, 0.04), '#EAB308', R(0.02, 1.22, 0.265, 0, 0, 0.55)),
  ]));

  // destapador: gorra, overol y destapacaños en la mano
  if (pieza('destapador', () => unir([
    ...cara(),
    pintar(new THREE.SphereGeometry(0.225, seg + 2, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), '#1E3A8A', T(0, 1.72, -0.01)),
    pintar(new THREE.CylinderGeometry(0.21, 0.21, 0.032, seg + 4), '#1E3A8A', R(0, 1.74, 0.13, 0.15, 0, 0, 1, 1, 0.8)),
    pintar(new THREE.BoxGeometry(0.36, 0.28, 0.05), '#1E3A8A', T(0, 1.24, 0.245)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.BoxGeometry(0.075, 0.22, 0.045), '#1E3A8A', T(s * 0.13, 1.38, 0.245)),
      pintar(new THREE.CylinderGeometry(0.03, 0.03, 0.024, 8), '#FACC15', R(s * 0.13, 1.3, 0.275, Math.PI / 2, 0, 0)),
    ]),
  ]))) {
    extra('destapador', unir([
      pintar(new THREE.CylinderGeometry(0.024, 0.024, 1.25, 6), '#B45309', R(0.04, -0.4, 0.14, 0.25, 0, 0)),
      pintar(new THREE.SphereGeometry(0.18, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.65), '#DC2626', R(0.04, 0.22, 0.3, 0.25, 0, 0, 1, 0.8, 1)),
    ]), vc, 'mano');
  }

  // cartero: gorra y camisa azul, bolso con cartas
  if (pieza('cartero', () => unir([
    ...cara(),
    pintar(new THREE.CylinderGeometry(0.215, 0.205, 0.1, seg + 4), '#1E3A8A', T(0, 1.8, 0)),
    pintar(new THREE.CylinderGeometry(0.2, 0.2, 0.03, seg + 4), '#111827', R(0, 1.75, 0.12, 0.15, 0, 0, 1, 1, 0.75)),
    // Bolso café al costado con cartas blancas + correa
    pintar(new THREE.BoxGeometry(0.17, 0.28, 0.32), '#92400E', T(-0.3, 0.96, 0.02)),
    pintar(new THREE.BoxGeometry(0.06, 0.17, 0.22), '#FFFFFF', R(-0.3, 1.11, 0.02, 0, 0, 0.15)),
    pintar(new THREE.BoxGeometry(0.06, 0.54, 0.03), '#78350F', R(-0.02, 1.22, 0.26, 0, 0, -0.58)),
  ]))) {
    extra('cartero', pintar(new THREE.BoxGeometry(0.22, 0.15, 0.02), '#FFFFFF', T(0.04, -0.62, 0.1)), vc, 'mano');
  }

  // heladero: gorro y camisa blancos con rayas rosadas, helado en la mano
  if (pieza('heladero', () => unir([
    ...cara(),
    pintar(new THREE.BoxGeometry(0.32, 0.14, 0.22), '#FFFFFF', T(0, 1.84, 0)),
    pintar(new THREE.BoxGeometry(0.33, 0.036, 0.23), '#F472B6', T(0, 1.78, 0)),
    // Rayas rosadas verticales en la camisa blanca
    ...[-1.1, -0.55, 0, 0.55, 1.1].map((a) =>
      pintar(new THREE.BoxGeometry(0.045, 0.42, 0.014), '#F472B6', R(Math.sin(a) * 0.262, 1.2, Math.cos(a) * 0.262, 0, a, 0)),
    ),
  ]))) {
    extra('heladero', unir([
      pintar(new THREE.ConeGeometry(0.11, 0.34, 8), '#D97706', R(0.04, -0.48, 0.14, Math.PI, 0, 0)),
      pintar(new THREE.SphereGeometry(0.12, 8, 6), '#F472B6', T(0.04, -0.27, 0.14)),
      pintar(new THREE.SphereGeometry(0.095, 8, 6), '#FEF9C3', T(0.04, -0.14, 0.14)),
    ]), vc, 'mano');
  }

  // taquero: gorro blanco, mandil blanco con franja verde y roja, taco en la mano
  if (pieza('taquero', () => unir([
    ...cara(),
    pintar(new THREE.CylinderGeometry(0.22, 0.2, 0.16, seg + 4), '#FFFFFF', T(0, 1.84, 0)),
    pintar(new THREE.CylinderGeometry(0.215, 0.215, 0.04, seg + 4), '#E2E8F0', T(0, 1.76, 0)),
    // Mandil blanco con franja verde y roja
    pintar(new THREE.BoxGeometry(0.46, 0.62, 0.05), '#FFFFFF', T(0, 1.02, 0.255)),
    pintar(new THREE.BoxGeometry(0.47, 0.055, 0.056), '#16A34A', T(0, 0.84, 0.258)),
    pintar(new THREE.BoxGeometry(0.47, 0.055, 0.056), '#DC2626', T(0, 0.785, 0.258)),
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.055, seg + 4), '#DC2626', T(0, 1.0, 0)),
  ]))) {
    extra('taquero', unir([
      pintar(new THREE.CylinderGeometry(0.18, 0.14, 0.028, 10), '#FFFFFF', T(0.02, -0.6, 0.18)),
      pintar(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8), '#F3D081', R(0.02, -0.55, 0.18, Math.PI / 2, 0, 0)),
      pintar(new THREE.BoxGeometry(0.058, 0.04, 0.15), '#7C3A1D', T(0.02, -0.515, 0.18)),
      pintar(new THREE.SphereGeometry(0.032, 6, 5), '#22C55E', T(0.02, -0.495, 0.19)),
    ]), vc, 'mano');
  }

  // =========================================================================
  // 4. ACCESORIOS
  // =========================================================================

  // bufanda-dorada: rodea bien el cuerpo del frijol (radio 0.34) bajo el visor (y ≈ 1.0)
  pieza('bufanda-dorada', () => unir([
    pintar(new THREE.TorusGeometry(0.365, 0.058, 7, seg + 8), '#FFD23F', R(0, 0.98, 0, Math.PI / 2, 0, 0)),
    pintar(new THREE.BoxGeometry(0.14, 0.44, 0.045), '#F59E0B', R(0.16, 0.76, 0.38, -0.1, 0, 0.08)),
    pintar(new THREE.BoxGeometry(0.14, 0.05, 0.05), '#FEF08A', R(0.18, 0.56, 0.36, -0.1, 0, 0.08)),
  ]));

  // guitarra: colgada al pecho
  pieza('guitarra', () => {
    const g = [
      pintar(new THREE.CylinderGeometry(0.18, 0.18, 0.055, 12), '#DC2626', R(-0.12, -0.02, 0, Math.PI / 2, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.13, 0.13, 0.055, 12), '#DC2626', R(0.08, 0.02, 0, Math.PI / 2, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.072, 0.072, 0.062, 10), '#F8FAFC', R(-0.04, -0.01, 0.005, Math.PI / 2, 0, 0)),
      pintar(new THREE.BoxGeometry(0.54, 0.058, 0.036), '#D97706', T(0.37, 0.05, 0)),
      pintar(new THREE.BoxGeometry(0.13, 0.09, 0.04), '#18181B', T(0.68, 0.05, 0)),
    ];
    const m = R(-0.04, 1.14, 0.3, 0, 0, 0.48);
    g.forEach((geo) => geo.applyMatrix4(m));
    return unir(g);
  });

  // bicicleta: al lado del dueño con modo 'mascota' (ruedas tocando y = 0, frente +z)
  pieza('bicicleta', () => {
    const p = [
      // Cuadro rojo
      pintar(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 6), '#EF4444', R(0, 0.56, 0.06, Math.PI / 2 - 0.15, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 6), '#EF4444', R(0, 0.52, -0.1, -0.25, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), '#EF4444', R(0, 0.44, 0.12, 0.85, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), '#EF4444', R(0, 0.34, -0.22, Math.PI / 2, 0, 0)),
      pintar(new THREE.CylinderGeometry(0.02, 0.02, 0.54, 6), '#CBD5E1', R(0, 0.56, 0.36, -0.22, 0, 0)),
      // Manubrio y asiento
      pintar(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), '#CBD5E1', R(0, 0.82, 0.3, 0, 0, Math.PI / 2)),
      pintar(new THREE.BoxGeometry(0.12, 0.055, 0.22), '#18181B', T(0, 0.76, -0.16)),
    ];
    for (const rz of [0.42, -0.42]) {
      p.push(
        pintar(new THREE.TorusGeometry(0.28, 0.032, 6, 14), '#18181B', R(0, 0.31, rz, 0, Math.PI / 2, 0)),
        pintar(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 6), '#CBD5E1', R(0, 0.31, rz, 0, 0, Math.PI / 2)),
        pintar(new THREE.BoxGeometry(0.012, 0.52, 0.016), '#94A3B8', T(0, 0.31, rz)),
        pintar(new THREE.BoxGeometry(0.012, 0.016, 0.52), '#94A3B8', T(0, 0.31, rz)),
      );
    }
    return unir(p);
  }, vc, 'mascota');

  // medico: cruz verde en el pecho y maletín en la mano
  if (pieza('medico', () => unir([
    pintar(new THREE.BoxGeometry(0.24, 0.24, 0.024), '#F8FAFC', T(0, 1.24, 0.256)),
    pintar(new THREE.BoxGeometry(0.055, 0.17, 0.022), '#16A34A', T(0, 1.24, 0.27)),
    pintar(new THREE.BoxGeometry(0.17, 0.055, 0.022), '#16A34A', T(0, 1.24, 0.27)),
  ]))) {
    extra('medico', unir([
      pintar(new THREE.BoxGeometry(0.1, 0.24, 0.32), '#F8FAFC', T(0.04, -0.74, 0.06)),
      pintar(new THREE.BoxGeometry(0.04, 0.055, 0.12), '#1E293B', T(0.04, -0.6, 0.06)),
      ...[-1, 1].flatMap((s) => [
        pintar(new THREE.BoxGeometry(0.014, 0.13, 0.042), '#16A34A', T(0.04 + s * 0.054, -0.74, 0.06)),
        pintar(new THREE.BoxGeometry(0.014, 0.042, 0.13), '#16A34A', T(0.04 + s * 0.054, -0.74, 0.06)),
      ]),
    ]), vc, 'mano');
  }

  // camisetas: camiseta-1, camiseta-9, camiseta-11, camiseta-19 (misma base que 7 y 10, colores distintos)
  const camiseta = (id, baseCol, cuelloCol, numCol, numStr, rayaCol = null) => {
    pieza(id, () => {
      const p = [
        pintar(new THREE.CylinderGeometry(0.266, 0.268, 0.45, seg + 4), baseCol, T(0, 1.2, 0)),
        pintar(new THREE.TorusGeometry(0.18, 0.022, 5, seg + 4), cuelloCol, R(0, 1.43, 0, Math.PI / 2, 0, 0)),
        pintar(new THREE.BoxGeometry(0.47, 0.47, 0.02), baseCol, T(0, 1.2, -0.398)),
      ];
      if (rayaCol) {
        for (const a of [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]) {
          p.push(pintar(new THREE.BoxGeometry(0.058, 0.448, 0.014), rayaCol,
            R(Math.sin(a) * 0.264, 1.2, Math.cos(a) * 0.264, 0, a, 0)));
        }
        for (const x of [-0.16, 0, 0.16]) {
          p.push(pintar(new THREE.BoxGeometry(0.075, 0.468, 0.006), rayaCol, T(x, 1.2, -0.409)));
        }
      }
      if (numStr.length === 1) {
        p.push(
          ...digito(numStr, 0, 1.21, 0.274, numCol, 0.085, 0.16, 1, 0.024),
          ...digito(numStr, 0, 1.21, -0.415, numCol, 0.12, 0.24, -1, 0.014),
        );
      } else {
        const [d0, d1] = numStr;
        const w0 = d0 === '1' ? 0.05 : 0.08, w1 = d1 === '1' ? 0.05 : 0.08;
        const bw0 = d0 === '1' ? 0.06 : 0.11, bw1 = d1 === '1' ? 0.06 : 0.11;
        p.push(
          ...digito(d0, -0.075, 1.21, 0.274, numCol, w0, 0.15, 1, 0.026),
          ...digito(d1, 0.04, 1.21, 0.274, numCol, w1, 0.15, 1, 0.026),
          ...digito(d0, 0.09, 1.21, -0.416, numCol, bw0, 0.22, -1, 0.014),
          ...digito(d1, -0.045, 1.21, -0.416, numCol, bw1, 0.22, -1, 0.014),
        );
      }
      return unir(p);
    });
  };
  camiseta('camiseta-1', '#16A34A', '#FACC15', '#FFFFFF', '1');
  camiseta('camiseta-9', '#FACC15', '#1E3A8A', '#1E3A8A', '9');
  camiseta('camiseta-11', '#2563EB', '#F8FAFC', '#FFFFFF', '11');
  camiseta('camiseta-19', '#DC2626', '#FACC15', '#FFFFFF', '19', '#1D4ED8');
}
