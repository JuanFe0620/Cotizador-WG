import * as THREE from 'three';
import { crearTuboPrismaticoContinuo, extraerPerfilYDimensionesTubo } from './brazosBuilder.js';
import {
  esTramoCuelloGanso,
  obtenerAnguloTramo,
  calcularDesarrolloTramo
} from '../../../../utils/geometriaTubos.js';

/**
 * Curva analítica exacta para la semicircunferencia superior de una U invertida (Cuello de Ganso).
 * Empieza en pInicio con tangente +Y (0, 1, 0), alcanza su ápice en (x + R, y + R, z),
 * y termina en (x + 2R, y, z) con tangente -Y (0, -1, 0).
 */
class ArcoSemicircularUCurve3 extends THREE.Curve {
  constructor(pInicio, radioM) {
    super();
    this.pInicio = pInicio.clone();
    this.radioM = Math.max(radioM, 0.02);
  }

  getPoint(t, optionalTarget = new THREE.Vector3()) {
    const theta = Math.PI * (1 - t); // pi -> 0
    const cx = this.pInicio.x + this.radioM;
    const cy = this.pInicio.y;
    const cz = this.pInicio.z;
    const x = cx + this.radioM * Math.cos(theta);
    const y = cy + this.radioM * Math.sin(theta);
    return optionalTarget.set(x, y, cz);
  }
}

function agregarTapaTubo(grupo, posicion, direccion, perfil, matGenerico) {
  const dirNorm = direccion.clone().normalize();
  if (dirNorm.lengthSq() < 1e-6) return;

  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirNorm);
  const espesorTapa = 0.002;
  const geo = perfil.esPrismatico
    ? new THREE.BoxGeometry(perfil.anchoM, espesorTapa, perfil.profundidadM)
    : new THREE.CylinderGeometry(perfil.radioM, perfil.radioM, espesorTapa, 24);

  const mesh = new THREE.Mesh(geo, matGenerico);
  mesh.position.copy(posicion);
  mesh.quaternion.copy(quat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { esTubo: true };
  grupo.add(mesh);
}

function agregarCollarReduccion(grupo, posicion, direccion, perfilAnterior, perfilActual, matGenerico) {
  const dirNorm = direccion.clone().normalize();
  if (dirNorm.lengthSq() < 1e-6) return;

  const radioMax = Math.max(perfilAnterior.radioM, perfilActual.radioM);
  const radioMin = Math.min(perfilAnterior.radioM, perfilActual.radioM);
  if (Math.abs(radioMax - radioMin) < 0.002) return;

  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirNorm);
  const altoCollar = Math.min(0.025, Math.max(0.01, (radioMax - radioMin) * 1.1));

  const geo = (perfilAnterior.esPrismatico || perfilActual.esPrismatico)
    ? new THREE.BoxGeometry(
        Math.max(perfilAnterior.anchoM, perfilActual.anchoM) + 0.004,
        altoCollar,
        Math.max(perfilAnterior.profundidadM, perfilActual.profundidadM) + 0.004
      )
    : new THREE.CylinderGeometry(
        perfilActual.radioM + 0.002,
        perfilAnterior.radioM + 0.002,
        altoCollar,
        28
      );

  const mesh = new THREE.Mesh(geo, matGenerico);
  mesh.position.copy(posicion);
  mesh.quaternion.copy(quat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { esTubo: true };
  grupo.add(mesh);
}

function crearMallaDesdePath(path, perfil, matGenerico, segmentos = 64) {
  const geo = perfil.esPrismatico
    ? crearTuboPrismaticoContinuo(path, segmentos, perfil.anchoM, perfil.profundidadM)
    : new THREE.TubeGeometry(path, segmentos, perfil.radioM, 24, false);

  const mesh = new THREE.Mesh(geo, matGenerico);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { esTubo: true };
  return mesh;
}

export function construirTubos({ params, tubos = [], matGenerico, scene }) {
  const tramos = (Array.isArray(params?.tramos) && params.tramos.length > 0)
    ? params.tramos
    : [{ alto: 150, angulo: 90, tipoCurva: 'angulo' }];

  const limitesTramos = [];
  const grupoPoste = new THREE.Group();
  grupoPoste.name = 'PosteMultiTramoGroup';

  const obtenerMedidaReal = (tramo, tuboObj, esCuadrado = false) => {
    if (esCuadrado) {
      if (tramo?.ancho_cm) return parseFloat(tramo.ancho_cm);
      if (tuboObj?.ancho_cm) return parseFloat(tuboObj.ancho_cm);
    } else {
      if (tramo?.diametro_pulg) return parseFloat(tramo.diametro_pulg);
      if (tuboObj?.diametro_pulg) return parseFloat(tuboObj.diametro_pulg);
    }

    if (tramo?.diametro) return parseFloat(tramo.diametro);
    if (tuboObj?.diametro) return parseFloat(tuboObj.diametro);

    const textoMedida = String(tuboObj?.medida || tuboObj?.nombre || tramo?.medida || tramo?.nombre || '');

    const matchDimensiones = textoMedida.match(/(\d+(\.\d+)?)\s*x\s*(\d+(\.\d+)?)/i);
    if (matchDimensiones) {
      return parseFloat(matchDimensiones[1]);
    }

    if (textoMedida.includes('/')) {
      const partes = textoMedida.match(/(\d+)?\s*(\d+)\/(\d+)/);
      if (partes) {
        const entero = partes[1] ? parseFloat(partes[1]) : 0;
        const num = parseFloat(partes[2]);
        const den = parseFloat(partes[3]);
        return entero + (num / den);
      }
    }

    const match = textoMedida.match(/(\d+(\.\d+)?)/);
    return match ? parseFloat(match[1]) : 3;
  };

  const obtenerPulgadasTubo = (tramoIdx = 0) => {
    const tramo = tramos[tramoIdx] || tramos[0];
    const tuboObj = tubos.find(t => String(t.id) === String(tramo?.tuboId));
    const forma = (tramo?.forma || tramo?.tipo || tuboObj?.forma || '').toLowerCase();
    const esCuadrado = forma.includes('cuad') || forma.includes('rect');
    return obtenerMedidaReal(tramo, tuboObj, esCuadrado);
  };

  let puntoActual = new THREE.Vector3(0, 0, 0);
  let dirAnterior = new THREE.Vector3(0, 1, 0);
  let perfilAnterior = null;

  tramos.forEach((tramo, idx) => {
    const tuboObj = tubos.find(t => String(t.id) === String(tramo?.tuboId));
    const forma = (tramo?.forma || tramo?.tipo || tuboObj?.forma || '').toLowerCase();
    const esCuadrado = forma.includes('cuad') || forma.includes('rect');
    const valorNumerico = obtenerMedidaReal(tramo, tuboObj, esCuadrado);

    const perfil = extraerPerfilYDimensionesTubo(tramo, tubos, params);
    const diametroM = perfil.diametroM;
    const radioM = perfil.radioM;

    const esU = esTramoCuelloGanso(tramo);
    const dev = calcularDesarrolloTramo(tramo);
    const puntoInicio = puntoActual.clone();
    const dirInicio = dirAnterior.clone();

    if (idx > 0 && perfilAnterior) {
      agregarCollarReduccion(grupoPoste, puntoInicio, dirAnterior, perfilAnterior, perfil, matGenerico);
    }

    const path = new THREE.CurvePath();
    let puntoFin = puntoInicio.clone();
    let dirFin = dirAnterior.clone();
    let yMinTramo = puntoInicio.y;
    let yMaxTramo = puntoInicio.y;
    let anguloTramo = 90;

    if (esU) {
      // --- CUELLO DE GANSO (U) PARAMÉTRICO ---
      const altoRectoM = Math.max(0.05, dev.altoRectoCm / 100);
      const anchoCurvaM = Math.max(0.06, dev.anchoCurvaCm / 100);
      const radioUM = anchoCurvaM / 2;
      const extFinalM = Math.max(0, dev.extensionFinalCm / 100);
      const dirArriba = new THREE.Vector3(0, 1, 0);

      let pBaseU = puntoInicio.clone();

      // Si el tramo anterior no venía vertical, suavizamos la entrada hacia vertical
      if (idx > 0 && dirAnterior.angleTo(dirArriba) > 0.02) {
        const rTrans = Math.min(Math.max(radioM * 3, 0.08), altoRectoM * 0.35);
        const pCtrl = puntoInicio.clone().addScaledVector(dirAnterior, rTrans);
        const pFinCurva = pCtrl.clone().addScaledVector(dirArriba, rTrans);
        const curvaTrans = new THREE.QuadraticBezierCurve3(puntoInicio.clone(), pCtrl, pFinCurva);
        const lonCurva = curvaTrans.getLength();
        path.add(curvaTrans);

        const restoRecto = Math.max(0.02, altoRectoM - lonCurva);
        pBaseU = pFinCurva.clone().addScaledVector(dirArriba, restoRecto);
        path.add(new THREE.LineCurve3(pFinCurva, pBaseU));
      } else {
        pBaseU = puntoInicio.clone().add(new THREE.Vector3(0, altoRectoM, 0));
        path.add(new THREE.LineCurve3(puntoInicio.clone(), pBaseU));
      }

      // Semicircunferencia exacta de radio R = anchoCurva / 2
      const arcoU = new ArcoSemicircularUCurve3(pBaseU, radioUM);
      path.add(arcoU);

      const pFinArco = new THREE.Vector3(pBaseU.x + anchoCurvaM, pBaseU.y, pBaseU.z);
      puntoFin = pFinArco.clone();
      dirFin = new THREE.Vector3(0, -1, 0);

      if (extFinalM > 0.001) {
        puntoFin = pFinArco.clone().add(new THREE.Vector3(0, -extFinalM, 0));
        path.add(new THREE.LineCurve3(pFinArco, puntoFin));
      }

      yMinTramo = Math.min(puntoInicio.y, puntoFin.y);
      yMaxTramo = Math.max(puntoInicio.y, pBaseU.y + radioUM);
      anguloTramo = 180;

      const segmentosU = extFinalM > 0.001 ? 120 : 96;
      const mallaU = crearMallaDesdePath(path, perfil, matGenerico, segmentosU);
      grupoPoste.add(mallaU);
    } else {
      // --- TRAMO VECTORIAL (ÁNGULO EN PLANO FRONTAL X-Y, IDÉNTICO A BRAZOS) ---
      anguloTramo = obtenerAnguloTramo(tramo, false);
      const rad = (anguloTramo * Math.PI) / 180;
      const dirActual = new THREE.Vector3(Math.cos(rad), Math.sin(rad), 0).normalize();
      const lonM = Math.max(0.05, (parseFloat(tramo?.alto ?? tramo?.longitud ?? 150) || 150) / 100);

      const angCambio = idx > 0 ? dirAnterior.angleTo(dirActual) : 0;

      if (idx > 0 && angCambio > 0.015 && angCambio < Math.PI - 0.015) {
        // Codo suave en el empalme saliendo tangente al tramo anterior
        const rCurva = Math.min(Math.max(radioM * 3.5, 0.08), lonM * 0.35);
        const pCtrl = puntoInicio.clone().addScaledVector(dirAnterior, rCurva);
        const pFinCurva = pCtrl.clone().addScaledVector(dirActual, rCurva);
        const curvaCodo = new THREE.QuadraticBezierCurve3(puntoInicio.clone(), pCtrl, pFinCurva);
        const lonCurva = curvaCodo.getLength();
        const lonRestante = Math.max(0.01, lonM - lonCurva);

        puntoFin = pFinCurva.clone().addScaledVector(dirActual, lonRestante);
        path.add(curvaCodo);
        path.add(new THREE.LineCurve3(pFinCurva, puntoFin));

        const mallaCurva = crearMallaDesdePath(path, perfil, matGenerico, 64);
        grupoPoste.add(mallaCurva);
      } else {
        // Segmento recto limpio
        puntoFin = puntoInicio.clone().addScaledVector(dirActual, lonM);
        path.add(new THREE.LineCurve3(puntoInicio.clone(), puntoFin));

        const mallaRecta = crearMallaDesdePath(path, perfil, matGenerico, 16);
        grupoPoste.add(mallaRecta);
      }

      dirFin = dirActual.clone();
      yMinTramo = Math.min(puntoInicio.y, puntoFin.y);
      yMaxTramo = Math.max(puntoInicio.y, puntoFin.y);
    }

    // Tapas limpias en los extremos (inicio del tramo 0 y fin del último tramo)
    if (idx === 0) {
      agregarTapaTubo(grupoPoste, puntoInicio, dirInicio, perfil, matGenerico);
    }
    if (idx === tramos.length - 1) {
      agregarTapaTubo(grupoPoste, puntoFin, dirFin, perfil, matGenerico);
    }

    limitesTramos.push({
      inferior: yMinTramo,
      superior: yMaxTramo,
      yMax: yMaxTramo,
      puntoInicio: puntoInicio.clone(),
      puntoFin: puntoFin.clone(),
      dirInicio: dirInicio.clone(),
      dirFin: dirFin.clone(),
      diametroM,
      radioM,
      esCuadrado,
      valorOriginal: valorNumerico,
      tipoCurva: esU ? 'cuello_ganso' : 'angulo',
      angulo: anguloTramo,
      altoRectoCm: dev.altoRectoCm,
      anchoCurvaCm: dev.anchoCurvaCm,
      arcoUCm: dev.arcoUCm,
      extensionFinalCm: dev.extensionFinalCm,
      largoDesarrolladoCm: dev.largoDesarrolladoCm
    });

    puntoActual = puntoFin.clone();
    dirAnterior = dirFin.clone();
    perfilAnterior = perfil;
  });

  // Compatibilidad con bandera heredada params.esCuelloGanzo (solo si ningún tramo ya es cuello_ganso)
  const yaTieneTramoU = limitesTramos.some(t => t.tipoCurva === 'cuello_ganso');
  const esCuelloGanzoLegacy = !yaTieneTramoU && (params?.esCuelloGanzo || params?.remateGanzo || params?.tipoRemate === 'ptz_ganzo');
  if (esCuelloGanzoLegacy && limitesTramos.length > 0) {
    const ultimo = limitesTramos[limitesTramos.length - 1];
    const radioGanzoM = (parseFloat(params?.radioGanzoCm) || 15) / 100;
    const pStart = ultimo.puntoFin.clone();
    const arcoLegacy = new ArcoSemicircularUCurve3(pStart, radioGanzoM);
    const pathLegacy = new THREE.CurvePath();
    pathLegacy.add(arcoLegacy);
    const ganzoGeo = new THREE.TubeGeometry(pathLegacy, 48, ultimo.radioM, 24, false);
    const ganzoMesh = new THREE.Mesh(ganzoGeo, matGenerico);
    ganzoMesh.castShadow = true;
    ganzoMesh.receiveShadow = true;
    grupoPoste.add(ganzoMesh);
  }

  scene.add(grupoPoste);

  return {
    obtenerPulgadasTubo,
    limitesTramos,
    grupoPoste,
    promesaCarga: Promise.resolve([grupoPoste])
  };
}
