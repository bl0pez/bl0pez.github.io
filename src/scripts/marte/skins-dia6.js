// Skins y accesorios del Día 6 (especial 10.000) para la multitud (blopezdev.com/marte).
// Misma regla que el Día 5: geometría baja fundida con colores por vértice, sin texturas, una InstancedMesh por
// pieza (2-3 por id como mucho). Parecido solo por colores y accesorios: sin logos, sin letras, sin armas de fuego.

// skins de cuerpo completo: reemplazan al astronauta (no llevan traje, visor ni brazos del astronauta)
export const CUERPO_DIA6 = new Set(['simbionte', 'gigante-verde', 'raton-electrico']);

// skins sobre el astronauta que muestran la cara (se oculta el visor dorado)
export const SIN_VISOR_DIA6 = ['espadachin', 'ninja-naranja', 'heroe-azul', 'ranger-negro'];

export function trajesDia6(mkT) {
  return {
    espadachin: mkT('#18181B', '#18181B', '#1F5F35', '#F7C69E', true),
    'ninja-naranja': mkT('#F97316', '#F97316', '#18181B', '#F7C69E', true),
    'heroe-azul': mkT('#1D4ED8', '#1E3A8A', '#1D4ED8', '#1D4ED8', true),
    'ranger-negro': mkT('#18181B', '#18181B', '#18181B', '#F8FAFC', true),
  };
}

// Traje de un color pedido por persona (skins.json → "traje": "#RRGGBB"): tiñe las partes que en la skin base
// llevan el color principal del traje (p. ej. el ninja de azul oscuro o el guerrero de traje gris oscuro).
// Si la skin no tiene traje propio, tiñe todo el traje y conserva el acento de color.
export function trajesIndividualesDia6(THREE, mkT, skins, TRAJE) {
  const porIndice = new Map();
  skins.forEach((s, i) => {
    if (!s?.traje || !/^#[0-9a-f]{6}$/i.test(s.traje)) return;
    const base = TRAJE[s.skin];
    if (!base) { porIndice.set(i, mkT(s.traje, s.traje, s.traje)); return; }
    const t = new THREE.Color(s.traje);
    const igual = (col) => col.equals(base.c);
    porIndice.set(i, { c: t, p: igual(base.p) ? t : base.p, b: igual(base.b) ? t : base.b, g: base.g, sinAcento: base.sinAcento });
  });
  return porIndice;
}

export function registrarSkinsDia6({
  THREE, mergeGeometries, pintar, T, R, seg, pieza, extra, vc, skins,
}) {
  const unir = (lista) => {
    const noIdx = lista.some((g) => !g.index);
    return mergeGeometries(noIdx ? lista.map((g) => (g.index ? g.toNonIndexed() : g)) : lista);
  };
  const vcBrillo = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.35 });
  const fuego = new THREE.MeshStandardMaterial({ color: '#FF7A1A', emissive: '#FF4500', emissiveIntensity: 1.5, roughness: 0.3 });
  const fuego2 = new THREE.MeshStandardMaterial({ color: '#FDE047', emissive: '#FACC15', emissiveIntensity: 1.7, roughness: 0.25 });
  const chispa = new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#FDE047', emissiveIntensity: 2, roughness: 0.2 });
  const luzBlanca = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#E2E8F0', emissiveIntensity: 0.8, roughness: 0.2 });
  // parpadeo barato: solo cambia la intensidad del material compartido (1 vez por cuadro, sin tocar geometría)
  const parpadeo = (res, mats, base, amp, vel) => {
    if (!res) return;
    res.m.onBeforeRender = () => {
      const t = performance.now() * 0.001;
      mats.forEach((m, k) => { m.emissiveIntensity = base + Math.sin(t * vel + k * 1.7) * amp + Math.sin(t * vel * 2.3 + k) * amp * 0.4; });
    };
  };

  // cara humana sobre el casco (igual que en el Día 5: radio 0.21 > 0.20 del casco, ojos hacia +z)
  const cara = ({ piel = '#F5C29B', cejas = '#2D1E17', iris = '#141418', boca = true } = {}) => {
    const p = [
      pintar(new THREE.SphereGeometry(0.21, seg + 2, seg), piel, T(0, 1.66, 0)),
      pintar(new THREE.SphereGeometry(0.026, 7, 5), piel, T(0, 1.645, 0.218)),
    ];
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.SphereGeometry(0.042, 6, 5), piel, R(s * 0.21, 1.655, -0.01, 0, 0, 0, 0.55, 1, 0.8)),
        pintar(new THREE.SphereGeometry(0.036, 7, 5), '#FFFFFF', R(s * 0.068, 1.685, 0.196, 0, 0, 0, 0.95, 1.1, 0.45)),
        pintar(new THREE.SphereGeometry(0.02, 6, 5), iris, R(s * 0.068, 1.685, 0.207, 0, 0, 0, 0.95, 1.1, 0.45)),
        pintar(new THREE.BoxGeometry(0.056, 0.013, 0.016), cejas, R(s * 0.068, 1.732, 0.196, 0, 0, -s * 0.08)),
      );
    }
    if (boca) p.push(pintar(new THREE.BoxGeometry(0.068, 0.014, 0.016), '#7C2D12', T(0, 1.585, 0.202)));
    return p;
  };
  // capa larga detrás de la mochila
  const capa = (col, largo = 1.04) => [
    pintar(new THREE.BoxGeometry(0.56, 0.1, 0.32), col, T(0, 1.49, -0.26)),
    pintar(new THREE.BoxGeometry(0.58, largo, 0.04), col, R(0, 1.48 - largo * 0.5, -0.43, 0.09, 0, 0)),
  ];
  // mechones en punta alrededor de la cabeza
  const mechones = (col, lista, r = 0.068, h = 0.2) => lista.map(([x, y, z, rx, rz]) =>
    pintar(new THREE.ConeGeometry(r, h, 5), col, R(x, y, z, rx, 0, rz)));

  // =========================================================================
  // 1. SKINS DE CUERPO COMPLETO
  // =========================================================================

  // simbionte: negro brillante y musculoso, ojos blancos angulosos, sonrisa de dientes, araña blanca, zarcillos
  if (pieza('simbionte', () => {
    const N = '#0B0E14', B = '#F1F5F9';
    const p = [
      // muslos (las pantorrillas van con el paso)
      ...[-1, 1].map((s) => pintar(new THREE.CapsuleGeometry(0.13, 0.3, 3, seg), N, T(s * 0.17, 0.68, 0.01))),
      // cadera, torso en V, pecho y hombros
      pintar(new THREE.CapsuleGeometry(0.24, 0.2, 3, seg + 2), N, R(0, 1.06, 0, 0, 0, 0, 1.05, 1, 0.82)),
      pintar(new THREE.SphereGeometry(0.34, seg + 4, seg), N, R(0, 1.44, 0.02, 0, 0, 0, 1.26, 0.92, 0.82)),
      ...[-1, 1].flatMap((s) => [
        pintar(new THREE.SphereGeometry(0.17, seg, 8), N, R(s * 0.4, 1.56, 0, 0, 0, 0, 1, 0.9, 0.9)),
        // brazos musculosos colgando
        pintar(new THREE.CapsuleGeometry(0.115, 0.28, 3, seg), N, R(s * 0.46, 1.3, 0.01, 0, 0, s * 0.12)),
        pintar(new THREE.CapsuleGeometry(0.1, 0.28, 3, seg), N, R(s * 0.5, 0.98, 0.05, -0.15, 0, s * 0.06)),
        pintar(new THREE.SphereGeometry(0.105, 8, 6), N, T(s * 0.51, 0.8, 0.08)),
      ]),
      // cabeza
      pintar(new THREE.SphereGeometry(0.21, seg + 4, seg), N, R(0, 1.88, 0.05, 0, 0, 0, 0.96, 1.08, 1.04)),
    ];
    // araña blanca grande en pecho y espalda
    for (const z of [0.3, -0.3]) {
      const zz = z > 0 ? 0.315 : -0.3;
      p.push(
        pintar(new THREE.SphereGeometry(0.066, 8, 6), B, R(0, 1.46, zz, 0, 0, 0, 0.85, 1.45, 0.3)),
        pintar(new THREE.SphereGeometry(0.042, 7, 5), B, R(0, 1.58, zz, 0, 0, 0, 0.95, 0.95, 0.3)),
      );
      for (const s of [-1, 1]) {
        for (const [px, py, rz, l] of [[0.14, 1.61, 0.42, 0.2], [0.17, 1.51, 0.12, 0.22], [0.16, 1.4, -0.25, 0.21], [0.13, 1.3, -0.58, 0.19]]) {
          p.push(pintar(new THREE.BoxGeometry(l, 0.024, 0.022), B, R(s * px, py, zz, 0, 0, s * rz)));
        }
      }
    }
    // sonrisa de dientes blancos (no da miedo: da respeto)
    for (let k = -3; k <= 3; k++) {
      const a = k * 0.22;
      p.push(pintar(new THREE.ConeGeometry(0.017, 0.046, 4), B,
        R(Math.sin(a) * 0.13, 1.82 + Math.abs(k) * 0.011, 0.245 + (Math.cos(a) - 1) * 0.09, Math.PI, 0, -k * 0.07)));
    }
    // zarcillos negros en la espalda
    for (let k = 0; k < 6; k++) {
      const s = k % 2 ? 1 : -1, nv = Math.floor(k / 2);
      p.push(
        pintar(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 6), N, R(s * (0.2 + nv * 0.07), 1.6 - nv * 0.14, -0.36, -0.45, 0, -s * 0.75)),
        pintar(new THREE.ConeGeometry(0.03, 0.42, 6), N, R(s * (0.42 + nv * 0.07), 1.78 - nv * 0.14, -0.5, -0.2, 0, -s * 0.35)),
      );
    }
    return unir(p);
  }, vcBrillo)) {
    // ojos blancos grandes y angulosos (brillan un poco de noche)
    extra('simbionte', unir([-1, 1].map((s) =>
      new THREE.SphereGeometry(0.07, 10, 8).applyMatrix4(R(s * 0.085, 1.94, 0.225, 0, s * 0.28, s * 0.44, 1.48, 0.56, 0.3)))), luzBlanca);
    extra('simbionte', pintar(new THREE.CapsuleGeometry(0.105, 0.3, 3, seg), '#0B0E14', T(0, -0.25, 0)), vcBrillo, 'pierna', true);
  }

  // gigante-verde: 2,4 m, musculoso, pelo negro desordenado, pantalón morado roto, descalzo, caja enorme al hombro
  if (pieza('gigante-verde', () => {
    const V = '#2FA84F', P = '#6D28D9', PE = '#111218';
    const p = [
      // muslos con pantalón morado y jirones a media pierna
      ...[-1, 1].flatMap((s) => [
        pintar(new THREE.CapsuleGeometry(0.2, 0.32, 3, seg), P, T(s * 0.24, 0.8, 0)),
        ...[0, 1, 2, 3].map((j) => pintar(new THREE.ConeGeometry(0.07, 0.15, 4), P,
          R(s * 0.24 + Math.cos(j * 1.57) * 0.15, 0.52, Math.sin(j * 1.57) * 0.15, Math.PI, 0, 0))),
      ]),
      pintar(new THREE.BoxGeometry(0.84, 0.3, 0.52), P, T(0, 1.1, 0)),
      // torso masivo
      pintar(new THREE.SphereGeometry(0.46, seg + 4, seg), V, R(0, 1.52, 0, 0, 0, 0, 1.24, 0.96, 0.8)),
      pintar(new THREE.SphereGeometry(0.52, seg + 4, seg), V, R(0, 1.82, 0.02, 0, 0, 0, 1.28, 0.78, 0.82)),
      ...[-1, 1].map((s) => pintar(new THREE.SphereGeometry(0.25, seg, 8), V, R(s * 0.24, 1.82, 0.18, 0, 0, 0, 1.05, 0.82, 0.72))),
      // cabeza cuadrada, ojos, cejas y sonrisa confiada
      pintar(new THREE.BoxGeometry(0.36, 0.38, 0.36), V, T(0, 2.25, 0.06)),
      pintar(new THREE.SphereGeometry(0.22, seg + 2, seg), V, R(0, 2.27, 0.06, 0, 0, 0, 1.02, 1.06, 1)),
      pintar(new THREE.BoxGeometry(0.14, 0.036, 0.024), '#FFFFFF', T(0, 2.17, 0.25)),
      // pelo negro desordenado
      pintar(new THREE.SphereGeometry(0.23, seg + 2, 7), PE, R(0, 2.39, 0.04, 0, 0, 0, 1.08, 0.65, 1.06)),
      ...mechones(PE, [[-0.12, 2.49, 0.14, 0.3, 0.35], [0, 2.51, 0.12, 0.2, 0], [0.12, 2.49, 0.14, 0.3, -0.35], [-0.14, 2.45, -0.04, -0.4, 0.45], [0.14, 2.45, -0.04, -0.4, -0.45]], 0.08, 0.18),
    ];
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.SphereGeometry(0.044, 8, 6), '#FFFFFF', R(s * 0.08, 2.29, 0.24, 0, 0, 0, 1, 0.85, 0.45)),
        pintar(new THREE.SphereGeometry(0.022, 6, 5), PE, T(s * 0.08, 2.29, 0.262)),
        pintar(new THREE.BoxGeometry(0.095, 0.032, 0.03), PE, R(s * 0.08, 2.345, 0.25, 0, 0, -s * 0.18)),
        // hombros y brazo izquierdo colgando; el derecho sube a sujetar la caja
        pintar(new THREE.SphereGeometry(0.23, seg, 8), V, T(s * 0.62, 1.9, 0)),
      );
    }
    p.push(
      pintar(new THREE.CapsuleGeometry(0.175, 0.3, 3, seg), V, R(-0.68, 1.6, 0, 0, 0, -0.18)),
      pintar(new THREE.CapsuleGeometry(0.155, 0.32, 3, seg), V, R(-0.74, 1.2, 0.04, -0.2, 0, -0.1)),
      pintar(new THREE.SphereGeometry(0.17, 8, 6), V, T(-0.76, 0.98, 0.08)),
      pintar(new THREE.CapsuleGeometry(0.175, 0.3, 3, seg), V, R(0.86, 2.08, 0, 0, 0, 1.0)),
      pintar(new THREE.CapsuleGeometry(0.155, 0.3, 3, seg), V, R(0.88, 2.42, 0.02, 0, 0, -0.35)),
      // caja de suministros enorme al hombro derecho (gris con banda naranja y cantos oscuros)
      pintar(new THREE.BoxGeometry(0.84, 0.62, 0.62), '#CBD5E1', R(0.64, 2.5, -0.02, 0, 0.15, -0.08)),
      pintar(new THREE.BoxGeometry(0.86, 0.1, 0.64), '#F97316', R(0.64, 2.5, -0.02, 0, 0.15, -0.08)),
      ...[-0.34, 0.34].map((dx) => pintar(new THREE.BoxGeometry(0.1, 0.64, 0.64), '#334155',
        R(0.64 + dx * Math.cos(0.08), 2.5 - dx * Math.sin(0.08), -0.02 - dx * Math.sin(0.15), 0, 0.15, -0.08))),
    );
    return unir(p);
  })) {
    // pantorrillas verdes y pies grandes descalzos (con el paso)
    extra('gigante-verde', unir([
      pintar(new THREE.CapsuleGeometry(0.14, 0.22, 3, seg), '#2FA84F', T(0, -0.2, 0)),
      pintar(new THREE.BoxGeometry(0.24, 0.12, 0.38), '#2FA84F', T(0, -0.44, 0.08)),
    ]), vc, 'pierna', true);
  }

  // raton-electrico: ratón amarillo bípedo de 1,1 m, orejas largas de punta negra, mejillas rojas, cola en zigzag
  if (pieza('raton-electrico', () => {
    const A = '#FACC15', N = '#111218', C = '#78350F';
    const p = [
      pintar(new THREE.SphereGeometry(0.23, seg + 4, seg), A, R(0, 0.48, 0, 0, 0, 0, 1, 1.28, 0.94)),
      pintar(new THREE.BoxGeometry(0.24, 0.055, 0.04), C, T(0, 0.56, -0.2)),
      pintar(new THREE.BoxGeometry(0.22, 0.055, 0.04), C, T(0, 0.44, -0.21)),
      pintar(new THREE.SphereGeometry(0.195, seg + 4, seg), A, R(0, 0.84, 0.02, 0, 0, 0, 1.06, 0.96, 0.96)),
      pintar(new THREE.SphereGeometry(0.018, 6, 5), N, T(0, 0.83, 0.212)),
      // cola en zigzag
      pintar(new THREE.BoxGeometry(0.055, 0.18, 0.035), C, R(0, 0.42, -0.25, -0.35, 0, 0.35)),
      pintar(new THREE.BoxGeometry(0.075, 0.22, 0.035), A, R(0.08, 0.56, -0.31, -0.3, 0, -0.45)),
      pintar(new THREE.BoxGeometry(0.11, 0.28, 0.04), A, R(0.02, 0.74, -0.38, -0.25, 0, 0.38)),
    ];
    for (const s of [-1, 1]) {
      const ox = s * 0.11 + s * Math.sin(0.38) * 0.1, oy = 0.98 + Math.cos(0.38) * 0.1;
      p.push(
        // orejas largas con punta negra
        pintar(new THREE.CylinderGeometry(0.04, 0.052, 0.22, 7), A, R(ox, oy, 0.01, 0, 0, -s * 0.38)),
        pintar(new THREE.ConeGeometry(0.042, 0.13, 7), N, R(s * 0.11 + s * Math.sin(0.38) * 0.27, 0.98 + Math.cos(0.38) * 0.27, 0.01, 0, 0, -s * 0.38)),
        // ojos con brillo y mejillas rojas
        pintar(new THREE.SphereGeometry(0.038, 8, 6), N, T(s * 0.072, 0.87, 0.188)),
        pintar(new THREE.SphereGeometry(0.014, 5, 4), '#FFFFFF', T(s * 0.078, 0.884, 0.22)),
        pintar(new THREE.SphereGeometry(0.046, 8, 6), '#EF4444', R(s * 0.125, 0.8, 0.168, 0, 0, 0, 1, 1, 0.45)),
        // bracitos cortos
        pintar(new THREE.CapsuleGeometry(0.048, 0.16, 3, 6), A, R(s * 0.22, 0.5, 0.1, -0.35, 0, s * 0.22)),
      );
    }
    return unir(p);
  })) {
    extra('raton-electrico', unir([
      pintar(new THREE.CylinderGeometry(0.055, 0.05, 0.22, 7), '#FACC15', T(0, -0.32, 0)),
      pintar(new THREE.BoxGeometry(0.12, 0.08, 0.2), '#FACC15', T(0, -0.46, 0.04)),
    ]), vc, 'pierna', true);
    // chispas eléctricas junto a las mejillas y la cola
    parpadeo(extra('raton-electrico', unir([[-0.24, 0.8, 0.16], [0.24, 0.8, 0.16], [0.1, 0.9, -0.42]].map(([x, y, z]) =>
      new THREE.BoxGeometry(0.05, 0.05, 0.05).applyMatrix4(R(x, y, z, 0.5, 0.7, 0.4)))), chispa), [chispa], 1.9, 1.2, 15);
  }

  // =========================================================================
  // 2. SKINS SOBRE EL ASTRONAUTA
  // =========================================================================

  // espadachin: cazador de demonios. Uniforme negro, haori a cuadros verde y negro, pelo rojizo oscuro con
  // cicatriz en la frente, aretes de placa y espada japonesa con llamas (la de Basti)
  if (pieza('espadachin', () => {
    const PELO = '#5C1A1A', VER = '#1F7A43', NEG = '#141418';
    const p = [
      ...cara({ iris: '#7F1D1D', cejas: '#450A0A' }),
      pintar(new THREE.SphereGeometry(0.218, seg + 2, 7, 0, Math.PI * 2, 0, 1.5), PELO, T(0, 1.7, -0.03)),
      ...mechones(PELO, [[0, 1.88, -0.02, -0.25, 0], [-0.12, 1.85, 0.03, 0.1, 0.55], [0.12, 1.85, 0.03, 0.1, -0.55],
        [-0.15, 1.77, -0.08, -0.4, 0.85], [0.15, 1.77, -0.08, -0.4, -0.85], [0, 1.84, -0.15, -0.85, 0], [-0.07, 1.83, 0.12, 0.55, 0.25]]),
      // cicatriz en la frente (lado izquierdo)
      pintar(new THREE.BoxGeometry(0.06, 0.044, 0.016), '#991B1B', R(-0.075, 1.77, 0.188, -0.3, 0, 0.22)),
      // cinturón blanco
      pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.085, seg + 4), '#F8FAFC', T(0, 0.98, 0)),
    ];
    // aretes colgantes de placa (blancos con un punto rojo)
    for (const s of [-1, 1]) {
      p.push(
        pintar(new THREE.BoxGeometry(0.014, 0.1, 0.05), '#F8FAFC', T(s * 0.222, 1.55, 0.01)),
        pintar(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 8), '#DC2626', R(s * 0.23, 1.57, 0.01, 0, 0, Math.PI / 2)),
      );
    }
    // haori abierto a cuadros: dos solapas al frente, la espalda sobre la mochila y los costados
    const cuadro = (x, y, z, w, h, d, k) => pintar(new THREE.BoxGeometry(w, h, d), k % 2 ? NEG : VER, T(x, y, z));
    for (let f = 0; f < 4; f++) {
      const y = 1.38 - f * 0.15;
      for (const s of [-1, 1]) {
        p.push(cuadro(s * 0.21, y, 0.2, 0.09, 0.15, 0.03, f + (s > 0 ? 1 : 0)));
        p.push(cuadro(s * 0.135, y, 0.235, 0.07, 0.15, 0.03, f + (s > 0 ? 0 : 1)));
        p.push(pintar(new THREE.BoxGeometry(0.03, 0.15, 0.2), (f + (s > 0 ? 1 : 0)) % 2 ? NEG : VER, T(s * 0.262, y, 0.02)));
      }
      for (let c = 0; c < 4; c++) p.push(cuadro(-0.18 + c * 0.12, y, -0.4, 0.12, 0.15, 0.03, f + c));
    }
    p.push(pintar(new THREE.BoxGeometry(0.5, 0.06, 0.32), VER, T(0, 1.47, -0.25)));
    return unir(p);
  })) {
    // espada en la mano derecha, apuntando hacia adelante y un poco arriba
    const dir = R(0.03, -0.64, 0.06, 1.2, 0, 0);
    const enEspada = (geo, y) => geo.translate(0, y, 0).applyMatrix4(dir);
    extra('espadachin', unir([
      pintar(enEspada(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 6), -0.06), '#111827'),
      pintar(enEspada(new THREE.CylinderGeometry(0.066, 0.066, 0.022, 10), 0.08), '#334155'),
      pintar(enEspada(new THREE.BoxGeometry(0.024, 0.92, 0.05), 0.56), '#E2E8F0'),
    ]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.2 }), 'mano');
    // llamas que envuelven la hoja (dos tonos, parpadean)
    const llamas = (desde) => unir(Array.from({ length: 4 }, (_, k) => {
      const i = k * 2 + desde, f = i / 7;
      return enEspada(new THREE.ConeGeometry(0.055 + (1 - f) * 0.03, 0.22 + (i % 2) * 0.08, 6)
        .translate(Math.sin(i * 2.1) * 0.035, 0, Math.cos(i * 2.1) * 0.035), 0.2 + f * 0.74);
    }));
    parpadeo(extra('espadachin', llamas(0), fuego, 'mano'), [fuego], 1.6, 0.45, 11);
    parpadeo(extra('espadachin', llamas(1), fuego2, 'mano'), [fuego2], 1.9, 0.5, 13);
  }

  // ninja-naranja: traje naranja y negro (o el color de "traje"), pelo amarillo en puntas, banda con placa lisa
  pieza('ninja-naranja', () => {
    const PELO = '#FACC15', BANDA = '#1E3A8A', NEG = '#18181B';
    return unir([
      ...cara({ iris: '#2563EB', cejas: '#D97706' }),
      pintar(new THREE.SphereGeometry(0.212, seg + 2, 7, 0, Math.PI * 2, 0, 1.35), PELO, T(0, 1.72, -0.02)),
      ...mechones(PELO, [[0, 1.94, 0.04, 0.15, 0], [-0.12, 1.91, 0.06, 0.22, 0.45], [0.12, 1.91, 0.06, 0.22, -0.45],
        [-0.15, 1.86, -0.06, -0.3, 0.65], [0.15, 1.86, -0.06, -0.3, -0.65], [0, 1.9, -0.12, -0.45, 0]], 0.072, 0.22),
      // banda en la frente con placa metálica lisa (sin símbolo) y lazos atrás
      pintar(new THREE.CylinderGeometry(0.214, 0.214, 0.066, seg + 4), BANDA, T(0, 1.755, 0)),
      pintar(new THREE.BoxGeometry(0.15, 0.056, 0.024), '#CBD5E1', T(0, 1.755, 0.212)),
      pintar(new THREE.BoxGeometry(0.045, 0.22, 0.015), BANDA, R(-0.04, 1.66, -0.23, 0.25, 0, 0.18)),
      pintar(new THREE.BoxGeometry(0.045, 0.2, 0.015), BANDA, R(0.04, 1.67, -0.23, 0.25, 0, -0.18)),
      // hombros negros, cuello claro y cinturón negro
      pintar(new THREE.BoxGeometry(0.52, 0.14, 0.36), NEG, T(0, 1.4, 0)),
      pintar(new THREE.CylinderGeometry(0.17, 0.19, 0.1, seg + 4), '#F8FAFC', T(0, 1.49, 0)),
      pintar(new THREE.CylinderGeometry(0.262, 0.262, 0.08, seg + 4), NEG, T(0, 0.98, 0)),
    ]);
  });

  // heroe-azul: superhéroe de traje azul con capa roja y cinturón amarillo (pecho liso, sin emblema)
  pieza('heroe-azul', () => unir([
    ...cara({ cejas: '#111218', iris: '#1D4ED8' }),
    pintar(new THREE.SphereGeometry(0.216, seg + 2, 7, 0, Math.PI * 2, 0, 1.25), '#111218', T(0, 1.69, -0.02)),
    pintar(new THREE.TorusGeometry(0.03, 0.01, 4, 8), '#111218', R(0.02, 1.81, 0.2, -0.4, 0, 0)),
    pintar(new THREE.CylinderGeometry(0.262, 0.262, 0.07, seg + 4), '#FACC15', T(0, 0.98, 0)),
    ...capa('#DC2626', 1.08),
  ]));

  // ranger-negro: como el guerrero de casco rojo, pero negro (rombos blancos en el pecho, sin letras)
  pieza('ranger-negro', () => unir([
    pintar(new THREE.SphereGeometry(0.214, seg + 4, seg), '#22252B', T(0, 1.66, 0)),
    pintar(new THREE.CylinderGeometry(0.22, 0.22, 0.11, seg + 4, 1, false, -1.15, 2.3), '#05070B', T(0, 1.685, 0.008)),
    pintar(new THREE.CylinderGeometry(0.223, 0.223, 0.012, seg + 4, 1, false, -1.2, 2.4), '#CBD5E1', T(0, 1.745, 0.008)),
    pintar(new THREE.BoxGeometry(0.145, 0.08, 0.05), '#CBD5E1', T(0, 1.575, 0.195)),
    pintar(new THREE.CylinderGeometry(0.264, 0.264, 0.08, seg + 4), '#F8FAFC', T(0, 0.98, 0)),
    pintar(new THREE.BoxGeometry(0.12, 0.1, 0.04), '#CBD5E1', T(0, 0.98, 0.265)),
    ...[-0.14, 0, 0.14].map((x) => pintar(new THREE.BoxGeometry(0.09, 0.09, 0.024), '#F8FAFC', R(x, 1.28, 0.258, 0, 0, Math.PI / 4))),
  ]));

  // =========================================================================
  // 3. ACCESORIOS
  // =========================================================================

  // chaleco-tactico: chaleco verde oscuro con bolsillos y correas (sin armas)
  pieza('chaleco-tactico', () => unir([
    pintar(new THREE.CylinderGeometry(0.268, 0.272, 0.46, seg + 4), '#3F4A3C', T(0, 1.2, 0)),
    ...[-0.13, 0, 0.13].map((x) => pintar(new THREE.BoxGeometry(0.1, 0.12, 0.05), '#2F3A2D', T(x, 1.1, 0.27))),
    ...[-0.1, 0.1].map((x) => pintar(new THREE.BoxGeometry(0.11, 0.09, 0.045), '#2F3A2D', T(x, 1.3, 0.262))),
    ...[-1, 1].map((s) => pintar(new THREE.BoxGeometry(0.08, 0.06, 0.3), '#3F4A3C', T(s * 0.16, 1.43, 0))),
    pintar(new THREE.BoxGeometry(0.5, 0.05, 0.02), '#2F3A2D', T(0, 1.2, -0.39)),
  ]));

  // agua-bendita: frasco de agua bendita y bolsita de sal colgando del cinturón (Dalia)
  pieza('agua-bendita', () => unir([
    pintar(new THREE.CylinderGeometry(0.045, 0.05, 0.13, 8), '#9FD3F5', T(0.2, 0.88, 0.17)),
    pintar(new THREE.CylinderGeometry(0.022, 0.03, 0.04, 6), '#9FD3F5', T(0.2, 0.965, 0.17)),
    pintar(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 6), '#F8FAFC', T(0.2, 1.0, 0.17)),
    pintar(new THREE.SphereGeometry(0.06, 8, 6), '#F4F1EA', R(-0.2, 0.88, 0.17, 0, 0, 0, 1, 1.15, 0.85)),
    pintar(new THREE.CylinderGeometry(0.018, 0.03, 0.05, 6), '#F4F1EA', T(-0.2, 0.96, 0.17)),
    pintar(new THREE.TorusGeometry(0.022, 0.006, 4, 8), '#B45309', R(-0.2, 0.945, 0.17, Math.PI / 2, 0, 0)),
  ]));

  // plano: rollo de planos azul en la mano (arquitecto de la obra)
  pieza('plano', () => unir([
    pintar(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 8), '#2563EB', R(0, -0.66, 0.08, Math.PI / 2, 0, 0)),
    ...[-0.12, 0.12].map((z) => pintar(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 8), '#F8FAFC', R(0, -0.66, 0.08 + z, Math.PI / 2, 0, 0))),
  ]), vc, 'mano');

  // mascotas (caminan a la derecha del dueño)
  const patas4 = (lx, lz, h, r, col) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) =>
    pintar(new THREE.CylinderGeometry(r, r * 0.9, h, 6), col, T(sx * lx, h * 0.5, sz * lz))));

  // perro-salchicha: largo, bajito y gordito, café con panza canela
  pieza('perro-salchicha', () => unir([
    ...patas4(0.07, 0.2, 0.1, 0.03, '#5C3215'),
    pintar(new THREE.CapsuleGeometry(0.115, 0.36, 3, 8), '#7C4321', R(0, 0.17, 0, Math.PI / 2, 0, 0, 1.12, 1, 0.96)),
    pintar(new THREE.SphereGeometry(0.11, 8, 6), '#B67242', R(0, 0.13, 0.01, 0, 0, 0, 1.05, 0.7, 1.9)),
    pintar(new THREE.SphereGeometry(0.095, 8, 6), '#7C4321', T(0, 0.27, 0.3)),
    pintar(new THREE.CapsuleGeometry(0.05, 0.1, 3, 6), '#7C4321', R(0, 0.25, 0.41, Math.PI / 2, 0, 0)),
    pintar(new THREE.SphereGeometry(0.024, 6, 4), '#1A1614', T(0, 0.26, 0.49)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.CapsuleGeometry(0.04, 0.12, 3, 5), '#4A2511', R(s * 0.09, 0.22, 0.28, 0, 0, s * 0.15, 0.6, 1, 1.2)),
      pintar(new THREE.SphereGeometry(0.016, 6, 4), '#141418', T(s * 0.04, 0.3, 0.385)),
    ]),
    pintar(new THREE.CapsuleGeometry(0.02, 0.14, 3, 5), '#7C4321', R(0, 0.24, -0.33, -0.7, 0, 0)),
    pintar(new THREE.TorusGeometry(0.085, 0.016, 5, 8), '#D62828', R(0, 0.24, 0.24, 1.1, 0, 0)),
  ]), vc, 'mascota');

  // perrita-malenita: perrita chica, blanca y peluda, con moño y collar rosados (la de @malee_crrz)
  pieza('perrita-malenita', () => unir([
    ...patas4(0.06, 0.1, 0.14, 0.026, '#F6F4EF'),
    pintar(new THREE.SphereGeometry(0.115, 9, 7), '#FFFFFF', R(0, 0.22, -0.01, 0, 0, 0, 0.95, 0.9, 1.3)),
    pintar(new THREE.SphereGeometry(0.095, 9, 7), '#FFFFFF', T(0, 0.34, 0.14)),
    pintar(new THREE.SphereGeometry(0.045, 7, 5), '#F6F4EF', R(0, 0.32, 0.225, 0, 0, 0, 1, 0.8, 0.9)),
    pintar(new THREE.SphereGeometry(0.018, 6, 4), '#18181C', T(0, 0.335, 0.27)),
    ...[-1, 1].flatMap((s) => [
      pintar(new THREE.SphereGeometry(0.045, 7, 5), '#F1EEE8', R(s * 0.085, 0.33, 0.12, 0, 0, 0, 0.7, 1.3, 0.8)),
      pintar(new THREE.SphereGeometry(0.016, 6, 4), '#141418', T(s * 0.038, 0.36, 0.215)),
      // moño rosado sobre la cabeza
      pintar(new THREE.ConeGeometry(0.035, 0.06, 4), '#F472B6', R(s * 0.035, 0.44, 0.12, 0, 0, s * Math.PI / 2)),
    ]),
    pintar(new THREE.SphereGeometry(0.018, 6, 4), '#EC4899', T(0, 0.44, 0.12)),
    pintar(new THREE.TorusGeometry(0.07, 0.014, 5, 8), '#F472B6', R(0, 0.28, 0.1, 1.1, 0, 0)),
    pintar(new THREE.SphereGeometry(0.04, 7, 5), '#FFFFFF', T(0, 0.3, -0.16)),
  ]), vc, 'mascota');

  void skins;
}
