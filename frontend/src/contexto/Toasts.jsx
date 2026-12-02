import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

const Ctx = createContext(null);

const ICONOS = { exito: CheckCircle2, error: XCircle, aviso: AlertTriangle, info: Info };

export function ProveedorToasts({ children }) {
  const [toasts, setToasts] = useState([]);
  const sig = useRef(0);

  const cerrar = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const mostrar = useCallback(
    (tipo, titulo, mensaje, duracion = tipo === 'error' || tipo === 'aviso' ? 7000 : 4200) => {
      sig.current += 1;
      const id = sig.current;
      setToasts((t) => [...t.slice(-3), { id, tipo, titulo, mensaje }]);
      setTimeout(() => cerrar(id), duracion);
    },
    [cerrar],
  );

  const valor = useMemo(
    () => ({
      exito: (titulo, mensaje) => mostrar('exito', titulo, mensaje),
      error: (titulo, mensaje) => mostrar('error', titulo, mensaje),
      aviso: (titulo, mensaje) => mostrar('aviso', titulo, mensaje),
      info: (titulo, mensaje) => mostrar('info', titulo, mensaje),
    }),
    [mostrar],
  );

  return (
    <Ctx.Provider value={valor}>
      {children}
      <div className="toasts" role="region" aria-label="Notificaciones" aria-live="polite">
        {toasts.map((t) => {
          const Icono = ICONOS[t.tipo];
          return (
            <div key={t.id} className={`toast toast--${t.tipo}`} role={t.tipo === 'error' ? 'alert' : 'status'}>
              <Icono size={20} aria-hidden="true" className="toast__icono" />
              <div className="toast__texto">
                <strong>{t.titulo}</strong>
                {t.mensaje && <p>{t.mensaje}</p>}
              </div>
              <button type="button" className="toast__cerrar" onClick={() => cerrar(t.id)} aria-label="Cerrar notificación">
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export const useToasts = () => useContext(Ctx);
