import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, configurarSesion, sesionGuardada } from '../api.js';
import { useToasts } from './Toasts.jsx';

const Ctx = createContext(null);

export function ProveedorSesion({ children }) {
  const toasts = useToasts();
  const [token, setToken] = useState(() => sesionGuardada.leer());
  const [usuario, setUsuario] = useState(null);
  const [pedirLogin, setPedirLogin] = useState(null); // callback a ejecutar tras iniciar sesión

  const cerrarSesion = useCallback((expirada = false) => {
    sesionGuardada.guardar(null);
    configurarSesion(null);
    setToken(null);
    setUsuario(null);
    if (expirada) toasts.aviso('Sesión expirada', 'Vuelve a iniciar sesión para seguir editando.');
  }, [toasts]);

  useEffect(() => {
    configurarSesion(token, () => cerrarSesion(true));
    if (!token) return;
    api('/auth/yo').then((d) => setUsuario(d.usuario)).catch(() => {});
  }, [token, cerrarSesion]);

  const iniciarSesion = useCallback(async (u, c) => {
    const d = await api('/auth/login', { metodo: 'POST', cuerpo: { usuario: u, contrasena: c } });
    sesionGuardada.guardar(d.token);
    configurarSesion(d.token);
    setToken(d.token);
    setUsuario(d.usuario);
    return d;
  }, []);

  /** Ejecuta `accion` si hay sesión; si no, abre el login y la ejecuta al entrar. */
  const conSesion = useCallback(
    (accion) => {
      if (token) accion();
      else setPedirLogin(() => accion);
    },
    [token],
  );

  const valor = useMemo(
    () => ({ token, usuario, autenticado: !!token, iniciarSesion, cerrarSesion, conSesion, pedirLogin, setPedirLogin }),
    [token, usuario, iniciarSesion, cerrarSesion, conSesion, pedirLogin],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const useSesion = () => useContext(Ctx);
