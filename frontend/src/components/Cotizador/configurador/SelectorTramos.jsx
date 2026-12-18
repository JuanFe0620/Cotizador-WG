import React from 'react';
import { Plus, Trash2, RotateCw, ArrowUpRight, ArrowRight, ArrowDownRight, ArrowUp, ArrowDown, Ruler } from 'lucide-react';
import {
  formatearPulgadas,
  esTramoCuelloGanso,
  obtenerAnguloTramo,
  calcularDesarrolloTramo,
  evaluarRoladoTramo,
  calcularDesarrolloTotalTramos,
  COSTO_ROLADO_TUBO
} from '../../../utils/geometriaTubos';

export default function SelectorTramos({ 
  params = {}, 
  setParams, 
  tubos = [], 
  categoriaSel = 'postes',
  modoCliente = false
}) {
  const tramos = params.tramos || [];
  const esBrazo = categoriaSel === 'brazos' || params.categoria === 'brazos';
  const esBrazoEnT = esBrazo && (params.tipoBrazo === 'T' || params.tipoBrazo === 'T_BILATERAL');
  const conPieDeAmigo = Boolean(params.conPieDeAmigo);

  const obtenerTubosFiltrados = (formaTramo) => {
    const formaBuscada = (formaTramo || 'redondo').toLowerCase();

    return tubos.filter(t => {
      const formaTubo = (t.forma || '').toLowerCase();
      const coincideForma = formaBuscada === 'cuadrado'
        ? (formaTubo === 'cuadrado' || formaTubo === 'rectangular')
        : formaTubo === formaBuscada;
      const perteneceCategoria = !categoriaSel || (t.categorias && t.categorias.includes(categoriaSel));

      return coincideForma && perteneceCategoria;
    });
  };

  const actualizarTramo = (id, campo, valor) => {
    setParams(prev => {
      const nuevosTramos = (prev.tramos || []).map(t => {
        if (t.id === id) {
          const tramoActualizado = { ...t, [campo]: valor };
          
          if (campo === 'alto' || campo === 'longitud') {
            const numVal = valor === '' ? '' : Number(valor);
            tramoActualizado.alto = numVal;
            tramoActualizado.longitud = numVal;
            if (esTramoCuelloGanso(tramoActualizado)) {
              tramoActualizado.altoRectoCm = numVal;
            }
          }

          if (campo === 'altoRectoCm') {
            const numVal = valor === '' ? '' : Number(valor);
            tramoActualizado.altoRectoCm = numVal;
            tramoActualizado.alto = numVal;
            tramoActualizado.longitud = numVal;
          }

          if (campo === 'anchoCurvaCm') {
            tramoActualizado.anchoCurvaCm = valor === '' ? '' : Number(valor);
          }

          if (campo === 'extensionFinalCm') {
            tramoActualizado.extensionFinalCm = valor === '' ? '' : Number(valor);
          }

          if (campo === 'tipoCurva') {
            tramoActualizado.tipoCurva = valor;
            if (valor === 'cuello_ganso') {
              const altoBase = t.altoRectoCm ?? t.alto ?? t.longitud ?? 150;
              tramoActualizado.altoRectoCm = altoBase;
              tramoActualizado.alto = altoBase;
              tramoActualizado.longitud = altoBase;
              tramoActualizado.anchoCurvaCm = t.anchoCurvaCm ?? 30;
              tramoActualizado.extensionFinalCm = t.extensionFinalCm ?? 0;
            } else if (t.angulo === undefined || t.angulo === null || t.angulo === '') {
              tramoActualizado.angulo = esBrazo ? 0 : 90;
            }
          }
          
          if (campo === 'angulo') {
            tramoActualizado.angulo = valor === '' ? '' : Number(valor);
          }

          if (campo === 'forma') {
            const nuevaForma = String(valor || 'redondo').toLowerCase();
            tramoActualizado.forma = nuevaForma;
            tramoActualizado.tipo = nuevaForma;
            tramoActualizado.tipoPerfil = nuevaForma;
            tramoActualizado.seccion = nuevaForma;

            const opcionesForma = obtenerTubosFiltrados(nuevaForma);
            const tuboActual = opcionesForma.find(tb => String(tb.id) === String(t.tuboId));
            const tuboRef = tuboActual || opcionesForma[0] || null;

            if (tuboRef) {
              const diametroPulg = parseFloat(tuboRef.diametro_pulg || tuboRef.diametro || 2.0);
              const anchoCm = parseFloat(tuboRef.ancho_cm || 4.0);
              const altoCm = parseFloat(tuboRef.alto_cm || anchoCm || 4.0);
              tramoActualizado.tuboId = tuboRef.id;
              tramoActualizado.diametro = diametroPulg;
              tramoActualizado.diametro_pulg = diametroPulg;
              tramoActualizado.ancho_cm = anchoCm;
              tramoActualizado.alto_cm = altoCm;
              tramoActualizado.calibre = tuboRef.calibre || '';
              tramoActualizado.tuboNombre = `${tuboRef.material || ''} ${tuboRef.calibre || ''} ${
                nuevaForma === 'cuadrado' ? `${anchoCm}x${altoCm} cm` : `${diametroPulg}"`
              }`.trim();
            } else {
              tramoActualizado.tuboId = '';
              if (nuevaForma === 'cuadrado') {
                tramoActualizado.ancho_cm = parseFloat(t.ancho_cm) || 4.0;
                tramoActualizado.alto_cm = parseFloat(t.alto_cm) || 4.0;
              } else {
                tramoActualizado.diametro = parseFloat(t.diametro_pulg || t.diametro) || 2.0;
                tramoActualizado.diametro_pulg = parseFloat(t.diametro_pulg || t.diametro) || 2.0;
              }
            }
          }

          return tramoActualizado;
        }
        return t;
      });
      return { ...prev, tramos: nuevosTramos };
    });
  };

  const seleccionarTubo = (idTramo, tuboId) => {
    const tuboObj = tubos.find(t => String(t.id) === String(tuboId));

    setParams(prev => {
      const nuevosTramos = (prev.tramos || []).map(t => {
        if (t.id === idTramo) {
          if (!tuboObj) {
            return { ...t, tuboId: '' };
          }

          const formaReal = (tuboObj.forma || t.forma || 'redondo').toLowerCase();
          const diametroPulg = parseFloat(tuboObj.diametro_pulg || tuboObj.diametro || 2.0);
          const anchoCm = parseFloat(tuboObj.ancho_cm || 4.0);
          const altoCm = parseFloat(tuboObj.alto_cm || anchoCm || 4.0);

          return {
            ...t,
            tuboId: tuboObj.id,
            forma: formaReal,
            tipo: formaReal,
            tipoPerfil: formaReal,
            seccion: formaReal,
            diametro: diametroPulg,
            diametro_pulg: diametroPulg,
            ancho_cm: anchoCm,
            alto_cm: altoCm,
            calibre: tuboObj.calibre || t.calibre || '',
            tuboNombre: `${tuboObj.material || ''} ${tuboObj.calibre || ''} ${
              formaReal === 'cuadrado' ? `${anchoCm}x${altoCm} cm` : `${diametroPulg}"`
            }`.trim()
          };
        }
        return t;
      });
      return { ...prev, tramos: nuevosTramos };
    });
  };

  const seleccionarTuboBrazo = (tuboId) => {
    const tuboObj = tubos.find(t => String(t.id) === String(tuboId));

    setParams(prev => {
      const tramosActuales = prev.tramos || [];
      if (!tuboObj) {
        return {
          ...prev,
          tuboId: '',
          tramos: tramosActuales.map(t => ({ ...t, tuboId: '' }))
        };
      }

      const formaReal = (tuboObj.forma || prev.forma || tramosActuales[0]?.forma || 'redondo').toLowerCase();
      const diametroPulg = parseFloat(tuboObj.diametro_pulg || tuboObj.diametro || 2.0);
      const anchoCm = parseFloat(tuboObj.ancho_cm || 4.0);
      const altoCm = parseFloat(tuboObj.alto_cm || anchoCm || 4.0);
      const calibreVal = tuboObj.calibre || '';
      const tuboNombreVal = `${tuboObj.material || ''} ${calibreVal} ${
        formaReal === 'cuadrado' ? `${anchoCm}x${altoCm} cm` : `${diametroPulg}"`
      }`.trim();

      const propsTubo = {
        tuboId: tuboObj.id,
        forma: formaReal,
        tipo: formaReal,
        tipoPerfil: formaReal,
        seccion: formaReal,
        diametro: diametroPulg,
        diametro_pulg: diametroPulg,
        ancho_cm: anchoCm,
        alto_cm: altoCm,
        calibre: calibreVal,
        tuboNombre: tuboNombreVal
      };

      return {
        ...prev,
        ...propsTubo,
        tramos: tramosActuales.map(t => ({ ...t, ...propsTubo }))
      };
    });
  };

  const cambiarFormaBrazo = (nuevaForma) => {
    const formaLimpia = String(nuevaForma || 'redondo').toLowerCase();
    const opcionesForma = obtenerTubosFiltrados(formaLimpia);

    setParams(prev => {
      const tramosActuales = prev.tramos || [];
      const idActual = prev.tuboId || tramosActuales[0]?.tuboId;
      const tuboActual = opcionesForma.find(tb => String(tb.id) === String(idActual));
      const tuboRef = tuboActual || opcionesForma[0] || null;

      let propsTubo;
      if (tuboRef) {
        const diametroPulg = parseFloat(tuboRef.diametro_pulg || tuboRef.diametro || 2.0);
        const anchoCm = parseFloat(tuboRef.ancho_cm || 4.0);
        const altoCm = parseFloat(tuboRef.alto_cm || anchoCm || 4.0);
        const calibreVal = tuboRef.calibre || '';
        propsTubo = {
          tuboId: tuboRef.id,
          forma: formaLimpia,
          tipo: formaLimpia,
          tipoPerfil: formaLimpia,
          seccion: formaLimpia,
          diametro: diametroPulg,
          diametro_pulg: diametroPulg,
          ancho_cm: anchoCm,
          alto_cm: altoCm,
          calibre: calibreVal,
          tuboNombre: `${tuboRef.material || ''} ${calibreVal} ${
            formaLimpia === 'cuadrado' ? `${anchoCm}x${altoCm} cm` : `${diametroPulg}"`
          }`.trim()
        };
      } else {
        propsTubo = {
          tuboId: '',
          forma: formaLimpia,
          tipo: formaLimpia,
          tipoPerfil: formaLimpia,
          seccion: formaLimpia,
          ancho_cm: parseFloat(prev.ancho_cm || tramosActuales[0]?.ancho_cm) || 4.0,
          alto_cm: parseFloat(prev.alto_cm || tramosActuales[0]?.alto_cm) || 4.0,
          diametro: parseFloat(prev.diametro_pulg || prev.diametro || tramosActuales[0]?.diametro) || 2.0,
          diametro_pulg: parseFloat(prev.diametro_pulg || prev.diametro || tramosActuales[0]?.diametro_pulg) || 2.0
        };
      }

      return {
        ...prev,
        ...propsTubo,
        tramos: tramosActuales.map(t => ({ ...t, ...propsTubo }))
      };
    });
  };

  const agregarTramo = () => {
    const ultimoTramo = tramos[tramos.length - 1] || tramos[0] || {};
    const formaHeredada = (esBrazo ? (params.forma || ultimoTramo.forma) : ultimoTramo.forma) || ultimoTramo.tipo || 'redondo';
    const altoDefecto = esBrazo ? 40 : 150;
    const anguloDefecto = esBrazo ? 0 : 90;
    const nuevo = {
      id: Date.now(),
      alto: altoDefecto,
      longitud: altoDefecto,
      angulo: anguloDefecto,
      tipoCurva: 'angulo',
      altoRectoCm: altoDefecto,
      anchoCurvaCm: 30,
      extensionFinalCm: 0,
      tuboId: (esBrazo ? (params.tuboId || ultimoTramo.tuboId) : ultimoTramo.tuboId) || '',
      forma: formaHeredada,
      tipo: formaHeredada,
      tipoPerfil: formaHeredada,
      seccion: formaHeredada,
      diametro: (esBrazo ? (params.diametro ?? ultimoTramo.diametro) : ultimoTramo.diametro) ?? 2.0,
      diametro_pulg: (esBrazo ? (params.diametro_pulg ?? ultimoTramo.diametro_pulg) : ultimoTramo.diametro_pulg) ?? 2.0,
      ancho_cm: (esBrazo ? (params.ancho_cm ?? ultimoTramo.ancho_cm) : ultimoTramo.ancho_cm) ?? 4.0,
      alto_cm: (esBrazo ? (params.alto_cm ?? ultimoTramo.alto_cm) : ultimoTramo.alto_cm) ?? 4.0,
      calibre: (esBrazo ? (params.calibre ?? ultimoTramo.calibre) : ultimoTramo.calibre) || '',
      tuboNombre: (esBrazo ? (params.tuboNombre ?? ultimoTramo.tuboNombre) : ultimoTramo.tuboNombre) || ''
    };
    setParams(prev => ({ ...prev, tramos: [...(prev.tramos || []), nuevo] }));
  };

  const eliminarTramo = (id) => {
    if (tramos.length <= 1) return;
    setParams(prev => ({
      ...prev,
      tramos: (prev.tramos || []).filter(t => t.id !== id)
    }));
  };

  return (
    <div className="space-y-4">
      {/* UBICACIÓN Y TIPO DEL BRAZO */}
      {esBrazo && (
        <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 space-y-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
              Ubicación del Brazo
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs font-medium">
              <button
                type="button"
                onClick={() => setParams(prev => ({ ...prev, orientacion: 'suspendido' }))}
                className={`p-2 rounded-lg border text-center transition ${
                  params.orientacion !== 'suelo'
                    ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Suspendido (Pared/Poste)
              </button>
              <button
                type="button"
                onClick={() => setParams(prev => ({ ...prev, orientacion: 'suelo' }))}
                className={`p-2 rounded-lg border text-center transition ${
                  params.orientacion === 'suelo'
                    ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Sobre el Suelo
              </button>
            </div>
          </div>

          {/* Selector de Tipo de Brazo: Simple / En L vs Brazo en T */}
          <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
              Tipo de Brazo
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs font-medium">
              <button
                type="button"
                onClick={() => setParams(prev => ({ ...prev, tipoBrazo: 'SIMPLE_L' }))}
                className={`p-2 rounded-lg border text-center transition ${
                  !esBrazoEnT
                    ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Simple / En L
              </button>
              <button
                type="button"
                onClick={() => setParams(prev => ({
                  ...prev,
                  tipoBrazo: 'T',
                  longitudTravesanoT: prev.longitudTravesanoT || 50
                }))}
                className={`p-2 rounded-lg border text-center transition ${
                  esBrazoEnT
                    ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Brazo en T (Doble Cámara)
              </button>
            </div>
          </div>

          {/* Ancho del Travesaño cuando está en modo Brazo en T */}
          {esBrazoEnT && (
            <div className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-semibold text-slate-600">
                  Ancho del Travesaño en T (cm):
                </label>
                <input
                  type="number"
                  min="20"
                  max="180"
                  value={params.longitudTravesanoT ?? 50}
                  onChange={e => setParams(prev => ({
                    ...prev,
                    longitudTravesanoT: e.target.value === '' ? '' : Number(e.target.value)
                  }))}
                  className="w-20 text-right bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-slate-800 font-mono text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <input
                type="range"
                min="20"
                max="150"
                step="5"
                value={params.longitudTravesanoT ?? 50}
                onChange={e => setParams(prev => ({
                  ...prev,
                  longitudTravesanoT: Number(e.target.value)
                }))}
                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>
          )}

          {/* Switch / Checkbox simple para Pie de Amigo */}
          <label className="flex items-center gap-2 cursor-pointer select-none bg-white p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 transition">
            <input
              type="checkbox"
              checked={conPieDeAmigo}
              onChange={e => setParams(prev => ({
                ...prev,
                conPieDeAmigo: e.target.checked
              }))}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-0"
            />
            <span className="text-[11px] font-bold text-slate-700">
              Incluir Pie de Amigo (Varilla de Refuerzo)
            </span>
          </label>

          {/* Selector único de Tubo / Calibre / Diámetro para todo el brazo */}
          {(() => {
            const formaBrazo = (params.forma || tramos[0]?.forma || 'redondo').toLowerCase();
            const tuboIdBrazo = params.tuboId || tramos[0]?.tuboId || '';
            const tubosOpcionesBrazo = obtenerTubosFiltrados(formaBrazo);

            return (
              <div className="pt-2 border-t border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Tipo de Tubo / Calibre / Diámetro
                  </label>
                  <select
                    value={formaBrazo}
                    onChange={e => cambiarFormaBrazo(e.target.value)}
                    className="bg-white text-slate-700 text-[10px] rounded-lg px-2 py-1 border border-slate-300 outline-none font-medium cursor-pointer focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="redondo">Tubo Redondo</option>
                    <option value="cuadrado">Tubo Cuadrado</option>
                  </select>
                </div>

                <select
                  value={tuboIdBrazo}
                  onChange={e => seleccionarTuboBrazo(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-800 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">
                    -- Selecciona Tubo {formaBrazo === 'cuadrado' ? 'cuadrado' : 'redondo'} (todo el brazo) --
                  </option>
                  {tubosOpcionesBrazo.map(t => {
                    const precio = Number(t.precio_tira_6m || t.precio || 0);
                    const precioFormat = precio.toLocaleString('es-CO');

                    const medidaTxt = t.forma === 'cuadrado'
                      ? `${t.ancho_cm || 4}x${t.alto_cm || 4} cm`
                      : `Ø ${formatearPulgadas(t.diametro_pulg)}`;

                    return (
                      <option key={t.id} value={t.id}>
                        {t.material ? `${t.material} - ` : ''}{t.calibre ? `${t.calibre} - ` : ''}{medidaTxt}{!modoCliente ? ` - ($${precioFormat}/tira)` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            );
          })()}
        </div>
      )}

      {/* LISTA DE TRAMOS */}
      <div className="space-y-3">
        {tramos.map((tramo, idx) => {
          const tubosOpciones = obtenerTubosFiltrados(tramo.forma);
          const esCuelloGanso = !esBrazo && esTramoCuelloGanso(tramo);
          const anguloVal = obtenerAnguloTramo(tramo, esBrazo);
          const devTramo = calcularDesarrolloTramo(tramo);
          const roladoInfo = evaluarRoladoTramo(tramo, esBrazo);

          return (
            <div 
              key={tramo.id} 
              className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3 relative shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-600 text-[11px] uppercase tracking-wider">
                  {esBrazo ? `Tramo Vectorial ${idx + 1}` : `Tramo ${idx + 1}`}
                </span>

                <div className="flex items-center gap-2">
                  {!esBrazo && (
                    <select
                      value={tramo.forma || 'redondo'}
                      onChange={e => actualizarTramo(tramo.id, 'forma', e.target.value)}
                      className="bg-white text-slate-700 text-[10px] rounded-lg px-2 py-1 border border-slate-300 outline-none font-medium cursor-pointer focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="redondo">Tubo Redondo</option>
                      <option value="cuadrado">Tubo Cuadrado</option>
                    </select>
                  )}

                  {tramos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => eliminarTramo(tramo.id)}
                      className="text-red-500 hover:text-red-700 p-1 rounded-lg hover:bg-red-50 transition"
                      title="Eliminar tramo"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Selector de Tubo (solo para Postes; en Brazos es único en la cabecera) */}
              {!esBrazo && (
                <div>
                  <select
                    value={tramo.tuboId || ''}
                    onChange={e => seleccionarTubo(tramo.id, e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-800 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">
                      -- Selecciona Tubo {tramo.forma === 'cuadrado' ? 'cuadrado' : 'redondo'} --
                    </option>
                    {tubosOpciones.map(t => {
                      const precio = Number(t.precio_tira_6m || t.precio || 0);
                      const precioFormat = precio.toLocaleString('es-CO');

                      let medidaTxt = t.forma === 'cuadrado' 
                        ? `${t.ancho_cm || 4}x${t.alto_cm || 4} cm` 
                        : `Ø ${formatearPulgadas(t.diametro_pulg)}`;

                      return (
                        <option key={t.id} value={t.id}>
                          {t.material ? `${t.material} - ` : ''}{t.calibre ? `${t.calibre} - ` : ''}{medidaTxt}{!modoCliente ? ` - ($${precioFormat}/tira)` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Selector de Tipo de Curva en Postes: Ángulo Vectorial vs Cuello de ganso (U) */}
              {!esBrazo && (
                <div className="pt-1 border-t border-slate-200/60 space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Tipo de Tramo / Curva
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => actualizarTramo(tramo.id, 'tipoCurva', 'angulo')}
                      className={`p-1.5 rounded-lg text-[10px] font-semibold border transition text-center ${
                        !esCuelloGanso
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Recto / Inclinado (°)
                    </button>
                    <button
                      type="button"
                      onClick={() => actualizarTramo(tramo.id, 'tipoCurva', 'cuello_ganso')}
                      className={`p-1.5 rounded-lg text-[10px] font-semibold border transition text-center ${
                        esCuelloGanso
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Cuello de ganso (U)
                    </button>
                  </div>
                </div>
              )}

              {esCuelloGanso ? (
                /* CONTROLES PARAMÉTRICOS CUELLO DE GANSO (U) */
                <div className="pt-2 border-t border-indigo-200/70 space-y-2.5 bg-indigo-50/50 p-2.5 rounded-lg border border-indigo-100">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-slate-700">
                        Alto recto antes de la curva (cm):
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="600"
                        value={tramo.altoRectoCm ?? tramo.alto ?? ''}
                        onChange={e => actualizarTramo(tramo.id, 'altoRectoCm', e.target.value)}
                        className="w-20 text-right bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-800 font-mono text-xs outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                      />
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="400"
                      step="5"
                      value={tramo.altoRectoCm ?? tramo.alto ?? 150}
                      onChange={e => actualizarTramo(tramo.id, 'altoRectoCm', e.target.value)}
                      className="w-full h-1.5 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-slate-700">
                        Ancho de la curva / U (cm):
                      </label>
                      <input
                        type="number"
                        min="8"
                        max="150"
                        value={tramo.anchoCurvaCm ?? 30}
                        onChange={e => actualizarTramo(tramo.id, 'anchoCurvaCm', e.target.value)}
                        className="w-20 text-right bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-800 font-mono text-xs outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                      />
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="120"
                      step="2"
                      value={tramo.anchoCurvaCm ?? 30}
                      onChange={e => actualizarTramo(tramo.id, 'anchoCurvaCm', e.target.value)}
                      className="w-full h-1.5 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-slate-700">
                        Extensión final en bajada (cm):
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="400"
                        value={tramo.extensionFinalCm ?? 0}
                        onChange={e => actualizarTramo(tramo.id, 'extensionFinalCm', e.target.value)}
                        className="w-20 text-right bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-800 font-mono text-xs outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                      />
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="200"
                      step="5"
                      value={tramo.extensionFinalCm === '' || tramo.extensionFinalCm === undefined ? 0 : tramo.extensionFinalCm}
                      onChange={e => actualizarTramo(tramo.id, 'extensionFinalCm', e.target.value)}
                      className="w-full h-1.5 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                  </div>

                  <div className="bg-white border border-indigo-200 rounded-lg p-2 text-[10px] text-indigo-900 space-y-0.5">
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1">
                        <Ruler size={11} className="text-indigo-600" />
                        Largo total desarrollado:
                      </span>
                      <span className="font-mono text-indigo-700">
                        {devTramo.largoDesarrolladoCm} cm ({devTramo.largoDesarrolladoM} m)
                      </span>
                    </div>
                    <p className="text-[9px] text-slate-500 font-mono">
                      Recto {devTramo.altoRectoCm} + Curva U (π×{devTramo.anchoCurvaCm}/2 = {devTramo.arcoUCm}) + Bajada {devTramo.extensionFinalCm} cm
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Longitud */}
                  <div className="pt-1 border-t border-slate-200/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-slate-600">
                        Longitud del Tramo (cm):
                      </label>
                      <input
                        type="number"
                        value={tramo.alto ?? tramo.longitud ?? ''}
                        onChange={e => actualizarTramo(tramo.id, 'alto', e.target.value)}
                        className="w-20 text-right bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-800 font-mono text-xs outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                      />
                    </div>
                    <input
                      type="range"
                      min="10"
                      max={esBrazo ? '250' : '600'}
                      step="5"
                      value={tramo.alto ?? tramo.longitud ?? (esBrazo ? 40 : 150)}
                      onChange={e => actualizarTramo(tramo.id, 'alto', e.target.value)}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>

                  {/* Ángulo (habilitado igual en Postes y Brazos) */}
                  <div className="pt-2 border-t border-slate-200/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-slate-600 flex items-center gap-1">
                        <RotateCw size={11} className="text-amber-500" /> Dirección / Ángulo (°):
                      </label>
                      <input
                        type="number"
                        value={tramo.angulo !== undefined && tramo.angulo !== null ? tramo.angulo : anguloVal}
                        onChange={e => actualizarTramo(tramo.id, 'angulo', e.target.value)}
                        className="w-20 text-right bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-800 font-mono text-xs outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                      />
                    </div>

                    <div className="grid grid-cols-5 gap-1">
                      <button
                        type="button"
                        onClick={() => actualizarTramo(tramo.id, 'angulo', 90)}
                        className={`p-1.5 rounded text-[10px] flex flex-col items-center justify-center gap-0.5 border transition ${
                          anguloVal === 90 ? 'bg-amber-500 text-white border-amber-600 font-bold' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <ArrowUp size={12} />
                        <span>90° Arriba</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => actualizarTramo(tramo.id, 'angulo', 45)}
                        className={`p-1.5 rounded text-[10px] flex flex-col items-center justify-center gap-0.5 border transition ${
                          anguloVal === 45 ? 'bg-amber-500 text-white border-amber-600 font-bold' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <ArrowUpRight size={12} />
                        <span>45°</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => actualizarTramo(tramo.id, 'angulo', 0)}
                        className={`p-1.5 rounded text-[10px] flex flex-col items-center justify-center gap-0.5 border transition ${
                          anguloVal === 0 ? 'bg-amber-500 text-white border-amber-600 font-bold' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <ArrowRight size={12} />
                        <span>0° Recto</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => actualizarTramo(tramo.id, 'angulo', -45)}
                        className={`p-1.5 rounded text-[10px] flex flex-col items-center justify-center gap-0.5 border transition ${
                          anguloVal === -45 ? 'bg-amber-500 text-white border-amber-600 font-bold' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <ArrowDownRight size={12} />
                        <span>-45°</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => actualizarTramo(tramo.id, 'angulo', -90)}
                        className={`p-1.5 rounded text-[10px] flex flex-col items-center justify-center gap-0.5 border transition ${
                          anguloVal === -90 ? 'bg-amber-500 text-white border-amber-600 font-bold' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <ArrowDown size={12} />
                        <span>-90° Abajo</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Aviso automático de Rolado ($30.000 COP) */}
              {roladoInfo.requiereRolado && (
                <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-[10px] text-amber-800 font-semibold">
                  <span>Rolado de tubo ({roladoInfo.motivo})</span>
                  {!modoCliente && (
                    <span className="font-mono font-bold text-amber-900">
                      + ${COSTO_ROLADO_TUBO.toLocaleString('es-CO')}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Resumen en tiempo real del desarrollo total del poste */}
      {!esBrazo && tramos.length > 0 && (() => {
        const tot = calcularDesarrolloTotalTramos(tramos);
        const cantRolados = tramos.filter(t => evaluarRoladoTramo(t, false).requiereRolado).length;
        return (
          <div className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-[10px] text-slate-700 space-y-1">
            <div className="flex items-center justify-between font-bold">
              <span>Desarrollo total tubería ({tramos.length} {tramos.length === 1 ? 'tramo' : 'tramos'}):</span>
              <span className="font-mono text-blue-700">{tot.totalCm} cm ({tot.totalM} m)</span>
            </div>
            {cantRolados > 0 && (
              <div className="flex items-center justify-between text-amber-700 font-semibold">
                <span>Rolado automático ({cantRolados} {cantRolados === 1 ? 'tubo' : 'tubos'}):</span>
                {!modoCliente && (
                  <span className="font-mono">+ ${(cantRolados * COSTO_ROLADO_TUBO).toLocaleString('es-CO')} COP</span>
                )}
              </div>
            )}
          </div>
        );
      })()}

      <button
        type="button"
        onClick={agregarTramo}
        className="w-full py-2 border-2 border-dashed border-slate-300 hover:border-blue-500 hover:text-blue-600 text-slate-500 font-medium rounded-xl flex items-center justify-center gap-1.5 transition text-[11px] bg-white hover:bg-blue-50/50"
      >
        <Plus size={14} />
        {esBrazo ? 'Agregar siguiente tramo articulado' : 'Agregar otro tramo independiente'}
      </button>
    </div>
  );
}
