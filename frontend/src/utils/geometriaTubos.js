/**
 * Utilidades compartidas de geometría tubular, Cuello de Ganso (U) y rolado ($30.000 COP)
 * para Postes y Brazos. Espejo exacto de las reglas de backend en pricing_tubos.py.
 */

export const COSTO_ROLADO_TUBO = 30000;

export function formatearPulgadas(val) {
  const num = parseFloat(val);
  if (isNaN(num)) return '';

  const equivalencias = {
    0.5: '1/2"',
    0.875: '7/8"',
    1.0: '1"',
    1.25: '1 1/4"',
    1.5: '1 1/2"',
    2.0: '2"',
    2.5: '2 1/2"',
    3.0: '3"',
    4.0: '4"'
  };

  return equivalencias[num] || `${num}"`;
}

export function esTramoCuelloGanso(tramo = {}) {
  const tipo = String(tramo?.tipoCurva || tramo?.tipo_curva || '').trim().toLowerCase();
  return ['cuello_ganso', 'cuello_de_ganso', 'cuello_ganzo', 'u', 'ganzo', 'ganso'].includes(tipo);
}

export function obtenerAnguloTramo(tramo = {}, esBrazo = false) {
  const raw = tramo?.angulo;
  if (raw === undefined || raw === null || raw === '') {
    return esBrazo ? 0 : 90;
  }
  const num = Number(raw);
  return isNaN(num) ? (esBrazo ? 0 : 90) : num;
}

export function calcularDesarrolloTramo(tramo = {}) {
  const esCuelloGanso = esTramoCuelloGanso(tramo);

  if (esCuelloGanso) {
    const rawAltoRecto =
      tramo?.altoRectoCm !== undefined && tramo?.altoRectoCm !== ''
        ? tramo.altoRectoCm
        : (tramo?.alto_recto_cm !== undefined && tramo?.alto_recto_cm !== ''
          ? tramo.alto_recto_cm
          : (tramo?.alto ?? tramo?.longitud ?? 0));
    const rawAnchoCurva =
      tramo?.anchoCurvaCm !== undefined && tramo?.anchoCurvaCm !== ''
        ? tramo.anchoCurvaCm
        : (tramo?.ancho_curva_cm !== undefined && tramo?.ancho_curva_cm !== ''
          ? tramo.ancho_curva_cm
          : 30);
    const rawExtFinal =
      tramo?.extensionFinalCm !== undefined && tramo?.extensionFinalCm !== ''
        ? tramo.extensionFinalCm
        : (tramo?.extension_final_cm ?? 0);

    const altoRectoCm = Math.max(0, parseFloat(rawAltoRecto) || 0);
    const anchoCurvaCm = Math.max(0, parseFloat(rawAnchoCurva) || 0);
    const extensionFinalCm = Math.max(0, parseFloat(rawExtFinal) || 0);
    const arcoUCm = (Math.PI * anchoCurvaCm) / 2;
    const largoDesarrolladoCm = Number((altoRectoCm + arcoUCm + extensionFinalCm).toFixed(2));

    return {
      esCuelloGanso: true,
      altoRectoCm,
      anchoCurvaCm,
      arcoUCm: Number(arcoUCm.toFixed(2)),
      extensionFinalCm,
      largoDesarrolladoCm,
      largoDesarrolladoM: Number((largoDesarrolladoCm / 100).toFixed(3))
    };
  }

  const lon = Math.max(0, parseFloat(tramo?.alto ?? tramo?.longitud ?? tramo?.largo ?? 0) || 0);
  return {
    esCuelloGanso: false,
    altoRectoCm: lon,
    anchoCurvaCm: 0,
    arcoUCm: 0,
    extensionFinalCm: 0,
    largoDesarrolladoCm: Number(lon.toFixed(2)),
    largoDesarrolladoM: Number((lon / 100).toFixed(3))
  };
}

export function evaluarRoladoTramo(tramo = {}, esBrazo = false) {
  if (esTramoCuelloGanso(tramo)) {
    const dev = calcularDesarrolloTramo(tramo);
    return {
      requiereRolado: true,
      angulo: 180,
      motivo: `Cuello de ganso U (ancho ${dev.anchoCurvaCm} cm)`,
      costoRolado: COSTO_ROLADO_TUBO
    };
  }

  const ang = obtenerAnguloTramo(tramo, esBrazo);
  const angAbs = Math.abs(ang);
  const requiereRolado = angAbs > 1e-6 && Math.abs(angAbs - 90) > 1e-6;

  return {
    requiereRolado,
    angulo: ang,
    motivo: requiereRolado ? `${ang}°` : '',
    costoRolado: requiereRolado ? COSTO_ROLADO_TUBO : 0
  };
}

export function calcularRoladoTramos(tramos = [], esBrazo = false) {
  const itemsRolado = [];
  (Array.isArray(tramos) ? tramos : []).forEach((tramo, idx) => {
    const info = evaluarRoladoTramo(tramo, esBrazo);
    if (info.requiereRolado) {
      itemsRolado.push({
        id: `rolado_tramo_${idx + 1}`,
        nombre: `Rolado de tubo - Tramo ${idx + 1} (${info.motivo})`,
        cantidad: 1,
        precioUnitario: COSTO_ROLADO_TUBO,
        precio: COSTO_ROLADO_TUBO,
        total: COSTO_ROLADO_TUBO
      });
    }
  });

  const costoRoladoTotal = itemsRolado.reduce((acc, it) => acc + it.total, 0);
  return { itemsRolado, costoRoladoTotal };
}

export function calcularDesarrolloTotalTramos(tramos = []) {
  const totalCm = (Array.isArray(tramos) ? tramos : []).reduce(
    (acc, t) => acc + calcularDesarrolloTramo(t).largoDesarrolladoCm,
    0
  );
  return {
    totalCm: Number(totalCm.toFixed(2)),
    totalM: Number((totalCm / 100).toFixed(3))
  };
}
