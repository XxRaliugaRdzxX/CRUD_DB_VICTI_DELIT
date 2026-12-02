import { useEffect, useState } from 'react';
import { api } from './api.js';

/** Catálogos legibles para formularios y filtros, cargados una sola vez por sesión de página. */
let promesa = null;

export function recargarOpciones() {
  promesa = null;
}

export function useOpciones() {
  const [opciones, setOpciones] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!promesa) promesa = api('/opciones');
    let vivo = true;
    promesa
      .then((o) => vivo && setOpciones(o))
      .catch((e) => {
        promesa = null;
        if (vivo) setError(e);
      });
    return () => {
      vivo = false;
    };
  }, []);
  return { opciones, error };
}

/** Hijos de un nivel de la jerarquía del delito (tipos de un bien, subtipos de un tipo, etc.). */
export const hijos = (lista, padre) => (padre ? lista.filter((x) => String(x.padre) === String(padre)) : []);
