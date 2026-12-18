import React, { useEffect, useRef, useImperativeHandle, forwardRef, useCallback, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';

import { construirTubos } from './visor/builders/tubosBuilder';
import { construirBases } from './visor/builders/basesBuilder';
import { construirPlatinas } from './visor/builders/platinasBuilder';
import { construirCoronas } from './visor/builders/coronasBuilder';
import { construirCuboPoste } from './visor/builders/cuboBuilder';
import { construirGabinete } from './visor/builders/gabineteBuilder';
import { buildBrazo } from './visor/builders/brazosBuilder';
import { construirPuerta } from './visor/builders/puertasBuilder';
import { buildTotem } from './visor/builders/totemBuilder';

const VisorM3 = forwardRef(({ 
  categoriaSel = 'postes', 
  params = {}, 
  tubos = [], 
  accesorios = [], 
  laminas = [], 
  bujes = [],
  cantidadesAcc = {} 
}, ref) => {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const gridRef = useRef(null);
  const controlsRef = useRef(null);
  const haInicializadoCamaraRef = useRef(false);
  const categoriaAnteriorRef = useRef(categoriaSel);
  const renderVersionRef = useRef(0);
  const [puertaCofreAbierta, setPuertaCofreAbierta] = useState(true);

  const renderizarEscena = useCallback((paramsTarget, cantidadesAccTarget = {}) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const renderVersionActual = ++renderVersionRef.current;

    // 1. Limpiar mallas previas
    const objetosAEliminar = [];
    scene.children.forEach((child) => {
      if (!child.isLight && child !== gridRef.current) {
        objetosAEliminar.push(child);
      }
    });

    objetosAEliminar.forEach((obj) => {
      scene.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((mat) => mat.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    // 2. Normalización de Categoría
    const catOriginal = String(paramsTarget?.categoria || paramsTarget?.categoriaSel || categoriaSel || '').toLowerCase();
    const cambioCategoria = categoriaAnteriorRef.current !== catOriginal;
    if (cambioCategoria) {
      categoriaAnteriorRef.current = catOriginal;
    }

    const esGabinete = catOriginal.includes('gabinete') || catOriginal.includes('gabinetes');
    const esBrazo = catOriginal.includes('brazo') || catOriginal.includes('brazos');
    const esTotem = catOriginal.includes('totem') || catOriginal.includes('totems') || catOriginal.includes('tótem');

    // 3. Normalización de Parámetros y detección de ROLADA / PTZ
    const listaAccSel = paramsTarget?.accesoriosSeleccionados || (paramsTarget?.accesorios_lista || []).map(a => a.id) || [];
    
    const tieneRolada = listaAccSel.some(accId => {
      const accObj = accesorios.find(a => String(a.id) === String(accId));
      return accObj && String(accObj.nombre || '').toLowerCase().includes('rolada');
    }) || paramsTarget?.rolada === true;

    const paramsNormalizados = {
      ...paramsTarget,
      alto: paramsTarget?.alto || paramsTarget?.detalles?.alto || paramsTarget?.alto_cm || (esTotem ? 150 : 100),
      ancho: paramsTarget?.ancho || paramsTarget?.detalles?.ancho || paramsTarget?.ancho_cm || (esTotem ? 25 : 50),
      fondo: paramsTarget?.fondo || paramsTarget?.detalles?.fondo || paramsTarget?.fondo_cm || (esTotem ? 15 : 30),
      tramos: paramsTarget?.tramos || paramsTarget?.detalles?.tramos || [],
      accesoriosSeleccionados: listaAccSel,
      esRolada: tieneRolada
    };

    // 4. Material genérico
    const colorPintura = paramsNormalizados?.colorPintura || paramsNormalizados?.pintura || '#2563eb';
    const matGenerico = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorPintura),
      metalness: 0.3,
      roughness: 0.4
    });

    const loader = new GLTFLoader();

    const paramsCompletos = {
      ...paramsNormalizados,
      accesorios,
      cantidadesAcc: cantidadesAccTarget,
      puertaAbierta: puertaCofreAbierta
    };

    if (esGabinete) {
      const { altoGabinete } = construirGabinete({
        loader,
        params: paramsCompletos,
        matGenerico,
        scene
      });

      if (paramsCompletos.tipoGabinete !== 'cofre_exteriores') {
        construirPuerta({
          loader,
          params: paramsCompletos,
          matGenerico,
          scene
        });
      }

      if (controlsRef.current && (!haInicializadoCamaraRef.current || cambioCategoria)) {
        const altoRef = altoGabinete || paramsNormalizados.alto || 100;
        const altoEnMetros = (altoRef < 10 ? altoRef * 100 : altoRef) / 100;
        const targetX = paramsCompletos.tipoGabinete === 'cofre_exteriores' ? 0 : 0.15;
        controlsRef.current.target.set(targetX, altoEnMetros / 2, 0);
      }
    } else if (esTotem) {
      const totemMesh = buildTotem(paramsCompletos, loader, matGenerico);
      scene.add(totemMesh);

      if (controlsRef.current && (!haInicializadoCamaraRef.current || cambioCategoria)) {
        const altoEnMetros = totemMesh?.userData?.altoTotemM || ((paramsNormalizados.alto || 150) / 100);
        controlsRef.current.target.set(0, altoEnMetros / 2, 0);
      }
    } else if (esBrazo) {
      // RENDERIZADO DE BRAZOS INDEPENDIENTES
      const valBujeInicial = 
        paramsCompletos.bujeInicial ?? 
        paramsCompletos.buje_inicial ?? 
        paramsCompletos.bujeInicialId ?? 
        paramsCompletos.buje_inicial_id ?? 
        paramsCompletos.conexionInicial ?? 
        paramsCompletos.conexion_inicial ?? 
        paramsCompletos.bujeBase ?? 
        paramsCompletos.buje_base ?? 
        paramsCompletos.base ?? 
        paramsCompletos.detalles?.bujeInicial ?? 
        paramsCompletos.detalles?.buje_inicial ?? 
        paramsCompletos.detalles?.conexion_inicial ?? 
        paramsCompletos.detalles?.base ?? 
        '';

      const valBujeFinal = 
        paramsCompletos.bujeFinal ?? 
        paramsCompletos.buje_final ?? 
        paramsCompletos.bujeFinalId ?? 
        paramsCompletos.buje_final_id ?? 
        paramsCompletos.conexionFinal ?? 
        paramsCompletos.conexion_final ?? 
        paramsCompletos.bujePunta ?? 
        paramsCompletos.buje_punta ?? 
        paramsCompletos.punta ?? 
        paramsCompletos.detalles?.bujeFinal ?? 
        paramsCompletos.detalles?.buje_final ?? 
        paramsCompletos.detalles?.conexion_final ?? 
        paramsCompletos.detalles?.punta ?? 
        '';

      const objBujeInicial = (typeof valBujeInicial === 'object' && valBujeInicial !== null)
        ? valBujeInicial
        : (accesorios.find(a => 
            String(a.id) === String(valBujeInicial) || 
            String(a.nombre || '').toLowerCase() === String(valBujeInicial).toLowerCase()
          ) || valBujeInicial);

      const objBujeFinal = (typeof valBujeFinal === 'object' && valBujeFinal !== null)
        ? valBujeFinal
        : (accesorios.find(a => 
            String(a.id) === String(valBujeFinal) || 
            String(a.nombre || '').toLowerCase() === String(valBujeFinal).toLowerCase()
          ) || valBujeFinal);

      const paramsBrazo = {
        ...paramsCompletos,
        bujeInicial: objBujeInicial,
        bujeFinal: objBujeFinal
      };

      const brazoMesh = buildBrazo(paramsBrazo, tubos, accesorios, loader);
      scene.add(brazoMesh);

      const bbox = new THREE.Box3().setFromObject(brazoMesh);
      const centro = new THREE.Vector3();
      bbox.getCenter(centro);

      if (controlsRef.current && (!haInicializadoCamaraRef.current || cambioCategoria)) {
        controlsRef.current.target.copy(centro);
      }
    } else {
      // POSTES
      const { obtenerPulgadasTubo, limitesTramos, grupoPoste } = construirTubos({ 
        loader, 
        params: paramsNormalizados, 
        tubos, 
        matGenerico, 
        scene 
      });

      const primerTramo = paramsNormalizados?.tramos?.[0] || {};
      const tuboObj0 = tubos.find(t => String(t.id) === String(primerTramo.tuboId));
      const textoTipoTubo = (primerTramo?.tipo || primerTramo?.forma || tuboObj0?.tipo || paramsNormalizados?.tipoTubo || '').toLowerCase();
      const esCuadrado = textoTipoTubo.includes('cuad') || paramsNormalizados?.esCuadrado === true;

      construirBases({ 
        loader, 
        laminas, 
        matGenerico, 
        scene, 
        obtenerPulgadasTubo,
        esCuadrado,
        params: paramsCompletos 
      });

      paramsNormalizados.accesoriosSeleccionados.forEach((accId) => {
        const accObj = accesorios.find(a => String(a.id) === String(accId));
        const nombreAcc = (accObj?.nombre || '').toLowerCase();
        
        const cantidadPedida = cantidadesAccTarget[accId] || paramsNormalizados?.cantidadesAcc?.[accId] || 1;
        const detalles = {
          ...(paramsNormalizados?.detallesAccesorios?.[accId] || {}),
          cantidad: cantidadPedida,
          ...accObj
        };

        if (nombreAcc.includes('platina')) {
          construirPlatinas({ 
            loader, 
            nombreAcc, 
            accesorios, 
            accesoriosSeleccionados: paramsNormalizados.accesoriosSeleccionados, 
            matGenerico, 
            scene, 
            obtenerPulgadasTubo,
            params: paramsNormalizados,
            laminas
          });
        }

        if (nombreAcc.includes('corona')) {
          construirCoronas({ 
            loader, 
            detalles, 
            params: paramsNormalizados, 
            limitesTramos,
            obtenerPulgadasTubo, 
            matGenerico, 
            scene, 
            esCuadrado 
          });
        }

        if (nombreAcc.includes('cubo')) {
          construirCuboPoste({ 
            loader, 
            limitesTramos, 
            matGenerico, 
            scene, 
            cantidad: cantidadPedida 
          });
        }
      });

      // Helper procedural para brazos estándar de catálogo sin GLB presente en /models
      const crearBrazoEstandarProcedural = (tipoClave, mat) => {
        const g = new THREE.Group();
        const rTubo = 0.022;
        const agregarPunta = (pos, dir) => {
          const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.008, 24), mat);
          fl.position.copy(pos);
          fl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          fl.castShadow = true;
          g.add(fl);
        };

        // Abrazadera/platina base pegada al poste
        const basePlaca = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.09), mat);
        basePlaca.position.set(0.006, 0, 0);
        basePlaca.castShadow = true;
        g.add(basePlaca);

        if (tipoClave === 'doble_y') {
          const p0 = new THREE.Vector3(0.01, 0, 0);
          const pFork = new THREE.Vector3(0.24, 0.08, 0);
          const pIzq = new THREE.Vector3(0.55, 0.16, -0.26);
          const pDer = new THREE.Vector3(0.55, 0.16, 0.26);

          const crearRama = (a, b) => {
            const pth = new THREE.CurvePath();
            pth.add(new THREE.LineCurve3(a, b));
            const m = new THREE.Mesh(new THREE.TubeGeometry(pth, 20, rTubo, 20, false), mat);
            m.castShadow = true;
            g.add(m);
          };
          crearRama(p0, pFork);
          crearRama(pFork, pIzq);
          crearRama(pFork, pDer);
          agregarPunta(pIzq, new THREE.Vector3().subVectors(pIzq, pFork));
          agregarPunta(pDer, new THREE.Vector3().subVectors(pDer, pFork));
        } else if (tipoClave === 'ganzo') {
          const pathU = new THREE.CurvePath();
          pathU.add(new THREE.LineCurve3(new THREE.Vector3(0.01, 0, 0), new THREE.Vector3(0.22, 0, 0)));
          pathU.add(new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(0.22, 0, 0),
            new THREE.Vector3(0.38, 0, 0),
            new THREE.Vector3(0.38, 0.18, 0)
          ));
          pathU.add(new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(0.38, 0.18, 0),
            new THREE.Vector3(0.38, 0.34, 0),
            new THREE.Vector3(0.52, 0.34, 0)
          ));
          pathU.add(new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(0.52, 0.34, 0),
            new THREE.Vector3(0.64, 0.34, 0),
            new THREE.Vector3(0.64, 0.20, 0)
          ));
          const m = new THREE.Mesh(new THREE.TubeGeometry(pathU, 64, rTubo, 20, false), mat);
          m.castShadow = true;
          g.add(m);
          agregarPunta(new THREE.Vector3(0.64, 0.20, 0), new THREE.Vector3(0, -1, 0));
        } else {
          // Brazo Recto Extensión (saliente horizontal + pequeño refuerzo diagonal)
          const p0 = new THREE.Vector3(0.01, 0, 0);
          const p1 = new THREE.Vector3(0.60, 0, 0);
          const pth = new THREE.CurvePath();
          pth.add(new THREE.LineCurve3(p0, p1));
          const m = new THREE.Mesh(new THREE.TubeGeometry(pth, 24, rTubo, 20, false), mat);
          m.castShadow = true;
          g.add(m);

          const pRef0 = new THREE.Vector3(0.01, -0.18, 0);
          const pRef1 = new THREE.Vector3(0.34, 0, 0);
          const pthRef = new THREE.CurvePath();
          pthRef.add(new THREE.LineCurve3(pRef0, pRef1));
          const mRef = new THREE.Mesh(new THREE.TubeGeometry(pthRef, 12, 0.009, 12, false), mat);
          mRef.castShadow = true;
          g.add(mRef);

          agregarPunta(p1, new THREE.Vector3(1, 0, 0));
        }

        return g;
      };

      const listaBrazos = paramsNormalizados.brazos || paramsNormalizados.brazosAdicionales || [];
      if (listaBrazos.length > 0) {
        let alturaDefectoM = 1.5;
        if (Array.isArray(limitesTramos) && limitesTramos.length > 0) {
          alturaDefectoM = limitesTramos[0]?.superior || limitesTramos[0]?.yMax || 1.5;
        }

        const resolverAnclajeEnPoste = (altM) => {
          if (Array.isArray(limitesTramos) && limitesTramos.length > 0) {
            const tramoEncontrado = limitesTramos.find(
              (tr) => altM >= tr.inferior - 0.01 && altM <= tr.superior + 0.01
            ) || limitesTramos[0];

            const radio = tramoEncontrado?.radioM || 0.038;
            const pIni = tramoEncontrado?.puntoInicio || new THREE.Vector3(0, tramoEncontrado?.inferior || 0, 0);
            const pFin = tramoEncontrado?.puntoFin || new THREE.Vector3(0, tramoEncontrado?.superior || altM, 0);
            const dy = pFin.y - pIni.y;
            let xCentro = pIni.x;
            if (Math.abs(dy) > 0.001 && tramoEncontrado?.tipoCurva !== 'cuello_ganso') {
              const t = Math.max(0, Math.min(1, (altM - pIni.y) / dy));
              xCentro = pIni.x + (pFin.x - pIni.x) * t;
            }
            return { xCentro, yAnclaje: altM, radio };
          }

          let radioPosteMetros = 0.038;
          try {
            if (typeof obtenerPulgadasTubo === 'function') {
              const med = obtenerPulgadasTubo(0);
              if (med) {
                radioPosteMetros = esCuadrado
                  ? (parseFloat(med) / 100) / 2
                  : (parseFloat(med) * 0.0254) / 2;
              }
            }
          } catch (e) {
            console.warn('No se pudo calcular el radio exacto, usando default:', e);
          }
          return { xCentro: 0, yAnclaje: altM, radio: radioPosteMetros };
        };

        listaBrazos.forEach((brazo) => {
          const alturaBrazoM = brazo.alturaAnclajeCm || brazo.alturaAnclaje || brazo.altura
            ? (parseFloat(brazo.alturaAnclajeCm ?? brazo.alturaAnclaje ?? brazo.altura) / 100)
            : alturaDefectoM;
          const rotDeg = parseFloat(brazo.rotacionDeg ?? brazo.rotacion ?? 0);
          const rotacionRad = (rotDeg * Math.PI) / 180;
          const { xCentro, yAnclaje, radio } = resolverAnclajeEnPoste(alturaBrazoM);
          const offsetExterior = radio + 0.005;

          const tieneTramosParametricos = Array.isArray(brazo.tramos) && brazo.tramos.length > 0;
          if (tieneTramosParametricos || (!brazo.archivo_glb && !brazo.archivoGlb && (brazo.tipoPerfil || brazo.forma || brazo.seccion))) {
            const tramosBrazoPoste = tieneTramosParametricos
              ? brazo.tramos
              : [{
                  id: 1,
                  alto: brazo.largo || brazo.longitud || 60,
                  longitud: brazo.largo || brazo.longitud || 60,
                  angulo: brazo.angulo ?? 90,
                  forma: brazo.forma || brazo.tipoPerfil || brazo.seccion || (esCuadrado ? 'cuadrado' : 'redondo'),
                  diametro: brazo.diametro || 2,
                  ancho_cm: brazo.ancho || brazo.ancho_cm || 4,
                  alto_cm: brazo.alto || brazo.alto_cm || 4,
                  medida: brazo.medida || brazo.nombre || ''
                }];

            const bIniId = brazo.bujeInicialId ?? brazo.buje_inicial_id ?? brazo.configuracion?.bujeInicialId;
            const bFinId = brazo.bujeFinalId ?? brazo.buje_final_id ?? brazo.configuracion?.bujeFinalId;
            const bujeInicialResuelto = brazo.bujeInicial || brazo.configuracion?.bujeInicial || (Array.isArray(bujes) ? bujes.find(b => String(b.id) === String(bIniId)) : null) || bIniId;
            const bujeFinalResuelto = brazo.bujeFinal || brazo.configuracion?.bujeFinal || (Array.isArray(bujes) ? bujes.find(b => String(b.id) === String(bFinId)) : null) || bFinId;

            const brazoParamGroup = buildBrazo(
              {
                ...brazo,
                ...(brazo.configuracion || {}),
                bujeInicial: bujeInicialResuelto,
                bujeFinal: bujeFinalResuelto,
                orientacion: 'suelo',
                colorPintura: paramsNormalizados.colorPintura,
                tramos: tramosBrazoPoste
              },
              tubos,
              accesorios,
              loader
            );

            brazoParamGroup.position.set(xCentro, yAnclaje, 0);
            brazoParamGroup.rotation.y = rotacionRad;
            brazoParamGroup.translateX(offsetExterior);
            scene.add(brazoParamGroup);
            return;
          }

          const textoBrazo = `${brazo.nombre || ''} ${brazo.codigo || ''} ${brazo.archivo_glb || brazo.archivoGlb || ''}`.toLowerCase();
          const tipoProcedural = textoBrazo.includes('doble') || textoBrazo.includes('tipo y') || textoBrazo.includes('dobley')
            ? 'doble_y'
            : (textoBrazo.includes('recto') || textoBrazo.includes('extension') || textoBrazo.includes('extensión'))
              ? 'recto'
              : (textoBrazo.includes('ganzo') || textoBrazo.includes('ganso') || textoBrazo.includes('ptz'))
                ? 'ganzo'
                : 'recto';

          const rawArchivo = String(brazo.archivo_glb || brazo.archivoGlb || '').trim();
          const nombreBase = rawArchivo.replace(/^\/models\//i, '');

          // Modelos estándar conocidos que no tienen archivo GLB físico se construyen directamente de forma procedural
          const glbConocidoInexistente = ['brazorecto.glb', 'brazodobley.glb'].includes(nombreBase.toLowerCase());
          if (!nombreBase || glbConocidoInexistente) {
            const brazoProc = crearBrazoEstandarProcedural(tipoProcedural, matGenerico);
            brazoProc.position.set(xCentro, yAnclaje, 0);
            brazoProc.rotation.y = rotacionRad;
            brazoProc.translateX(offsetExterior);
            scene.add(brazoProc);
            return;
          }

          let nombreArchivo = rawArchivo;
          if (!nombreArchivo.startsWith('/models/') && !nombreArchivo.startsWith('http')) {
            nombreArchivo = `/models/${nombreArchivo}`;
          }

          loader.load(
            encodeURI(nombreArchivo),
            (gltf) => {
              // Evitar condición de carrera si la escena ya se re-renderizó con otro brazo
              if (renderVersionRef.current !== renderVersionActual || !sceneRef.current) return;

              const brazoMesh = gltf.scene;
              brazoMesh.position.set(xCentro, yAnclaje, 0);
              brazoMesh.rotation.y = rotacionRad;
              brazoMesh.translateX(offsetExterior);

              brazoMesh.traverse((child) => {
                if (child.isMesh) {
                  child.material = matGenerico;
                  child.castShadow = true;
                  child.receiveShadow = true;
                }
              });

              scene.add(brazoMesh);
            },
            undefined,
            (err) => {
              if (renderVersionRef.current !== renderVersionActual || !sceneRef.current) return;
              console.warn(`GLB no disponible (${nombreArchivo}), usando geometría procedural (${tipoProcedural}):`, err);
              const brazoProc = crearBrazoEstandarProcedural(tipoProcedural, matGenerico);
              brazoProc.position.set(xCentro, yAnclaje, 0);
              brazoProc.rotation.y = rotacionRad;
              brazoProc.translateX(offsetExterior);
              scene.add(brazoProc);
            }
          );
        });
      }

      if (controlsRef.current && (!haInicializadoCamaraRef.current || cambioCategoria)) {
        if (grupoPoste) {
          const bbox = new THREE.Box3().setFromObject(grupoPoste);
          const centro = new THREE.Vector3();
          if (!bbox.isEmpty()) {
            bbox.getCenter(centro);
            controlsRef.current.target.copy(centro);
          } else {
            controlsRef.current.target.set(0, 0.75, 0);
          }
        } else {
          controlsRef.current.target.set(0, 0.1, 0);
        }
      }
    }

    haInicializadoCamaraRef.current = true;
  }, [tubos, accesorios, laminas, bujes, categoriaSel, puertaCofreAbierta]);

  useImperativeHandle(ref, () => ({
    getInstanciasThree: () => ({
      scene: sceneRef.current,
      camera: cameraRef.current,
      renderer: rendererRef.current,
      grid: gridRef.current
    }),

    cargarModeloItem: (item) => {
      return new Promise((resolve) => {
        if (!sceneRef.current || !rendererRef.current || !cameraRef.current) {
          resolve();
          return;
        }

        const extraParams = item.params || item.configuracion || item.detalles || {};
        const paramsItem = {
          ...extraParams,
          ...item,
          categoria: item.categoria || extraParams.categoria || '',
          tramos: item.tramos || extraParams.tramos || item.detalles?.tramos || [],
          accesoriosSeleccionados:
            item.accesoriosSeleccionados ||
            extraParams.accesoriosSeleccionados ||
            (item.accesorios_lista || item.accesoriosLista || []).map(a => a.id),
          colorPintura: item.colorPintura || extraParams.colorPintura || '#2563eb'
        };

        const cantidadesAccItem = item.cantidadesAcc || extraParams.cantidadesAcc || {};

        renderizarEscena(paramsItem, cantidadesAccItem);

        // Esperar a que los modelos/geometrías y dos frames de animación se completen
        setTimeout(() => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (sceneRef.current && cameraRef.current && rendererRef.current) {
                sceneRef.current.updateMatrixWorld(true);
                rendererRef.current.render(sceneRef.current, cameraRef.current);
              }
              resolve();
            });
          });
        }, 350);
      });
    }
  }), [renderizarEscena]);

  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth || 600;
    const height = containerRef.current.clientHeight || 400;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(2.0, 1.5, 2.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendererRef.current = renderer;

    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 1.2));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(5, 10, 5);
    scene.add(dirLight);

    const grid = new THREE.GridHelper(10, 20, 0x334155, 0x1e293b);
    gridRef.current = grid;
    scene.add(grid);

    let animationFrameId;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current) {
      renderizarEscena(params, cantidadesAcc);
    }
  }, [params, cantidadesAcc, categoriaSel, tubos, accesorios, laminas, renderizarEscena]);

  const esCofreExteriores =
    String(params?.categoria || categoriaSel || '').toLowerCase().includes('gabinete') &&
    params?.tipoGabinete === 'cofre_exteriores';

  return (
    <div className="w-full h-full min-h-[450px] relative rounded-xl overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />
      {esCofreExteriores && (
        <button
          type="button"
          onClick={() => setPuertaCofreAbierta(prev => !prev)}
          className="absolute top-3 right-3 z-10 bg-slate-900/80 hover:bg-slate-900 text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-slate-700 shadow-md backdrop-blur-sm transition flex items-center gap-1.5"
        >
          <span className={`w-2 h-2 rounded-full ${puertaCofreAbierta ? 'bg-orange-400' : 'bg-emerald-400'}`} />
          <span>{puertaCofreAbierta ? 'Cerrar Puerta' : 'Abrir Puerta (40°)'}</span>
        </button>
      )}
    </div>
  );
});

export default VisorM3;