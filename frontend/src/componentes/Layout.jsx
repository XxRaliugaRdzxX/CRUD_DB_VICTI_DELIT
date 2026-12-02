import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpenText, ChartNoAxesCombined, Siren, Users, Library, Network, Menu, X, LogIn, LogOut, ShieldCheck,
} from 'lucide-react';
import { useSesion } from '../contexto/Sesion.jsx';
import LoginModal from './LoginModal.jsx';

export const TITULO = 'Software estadístico de víctimas y hechos delictivos en Querétaro, México';

export const SECCIONES = [
  { ruta: '/', titulo: 'Historia', descripcion: 'Querétaro contado con datos', icono: BookOpenText, grupo: 'Comprender' },
  { ruta: '/estadisticas', titulo: 'Estadísticas', descripcion: 'Tablero interactivo', icono: ChartNoAxesCombined, grupo: 'Comprender' },
  { ruta: '/delitos', titulo: 'Delitos', descripcion: 'Hechos delictivos por mes', icono: Siren, grupo: 'Administrar' },
  { ruta: '/victimas', titulo: 'Víctimas', descripcion: 'Víctimas por perfil y mes', icono: Users, grupo: 'Administrar' },
  { ruta: '/catalogos', titulo: 'Catálogos', descripcion: 'Tablas de referencia', icono: Library, grupo: 'Administrar' },
  { ruta: '/modelo', titulo: 'Modelo de datos', descripcion: 'Del dataset a la base', icono: Network, grupo: 'Diseño de la base' },
];

export default function Layout() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { autenticado, usuario, cerrarSesion, pedirLogin, setPedirLogin } = useSesion();
  const [loginAbierto, setLoginAbierto] = useState(false);
  const { pathname } = useLocation();
  const actual = SECCIONES.find((s) => s.ruta === pathname) || SECCIONES[0];

  useEffect(() => {
    setMenuAbierto(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    document.title = `${actual.titulo} · Software estadístico de víctimas y hechos delictivos`;
  }, [actual]);

  useEffect(() => {
    if (pedirLogin) setLoginAbierto(true);
  }, [pedirLogin]);

  const grupos = [...new Set(SECCIONES.map((s) => s.grupo))];

  return (
    <div className={`app ${menuAbierto ? 'app--menu' : ''}`}>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <aside className="lateral" aria-label="Navegación principal">
        <div className="lateral__marca">
          <span className="lateral__logo">
            <img src="/logo.jpeg" alt="Logotipo: paloma sobre el mapa de México" width="64" height="64" />
          </span>
          <p className="lateral__titulo">{TITULO}</p>
        </div>
        <nav className="lateral__nav">
          {grupos.map((g) => (
            <div key={g} className="lateral__grupo">
              <p className="lateral__grupo-titulo">{g}</p>
              <ul>
                {SECCIONES.filter((s) => s.grupo === g).map((s) => (
                  <li key={s.ruta}>
                    <NavLink to={s.ruta} end className={({ isActive }) => `lateral__enlace ${isActive ? 'activo' : ''}`}>
                      <s.icono size={19} aria-hidden="true" />
                      <span>
                        {s.titulo}
                        <small>{s.descripcion}</small>
                      </span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="lateral__pie">
          <p>Fuente: SESNSP, Registro Nacional de Incidencia Delictiva (RNID) 2026, enero a octubre.</p>
        </div>
      </aside>
      <button type="button" className="velo" aria-hidden={!menuAbierto} tabIndex={-1} onClick={() => setMenuAbierto(false)} />

      <div className="principal">
        <header className="superior">
          <button
            type="button"
            className="boton-icono superior__menu"
            onClick={() => setMenuAbierto((v) => !v)}
            aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuAbierto}
          >
            {menuAbierto ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="superior__titulos">
            <p className="superior__miga">{actual.grupo}</p>
            <h1>{actual.titulo}</h1>
          </div>
          <div className="superior__sesion">
            {autenticado ? (
              <>
                <span className="insignia insignia--ocre" title="Puedes crear, editar y eliminar">
                  <ShieldCheck size={15} aria-hidden="true" /> {usuario || 'Administrador'}
                </span>
                <button type="button" className="boton boton--fantasma" onClick={() => cerrarSesion()}>
                  <LogOut size={16} aria-hidden="true" /> <span className="ocultar-movil">Salir</span>
                </button>
              </>
            ) : (
              <button type="button" className="boton boton--primario" onClick={() => setLoginAbierto(true)}>
                <LogIn size={16} aria-hidden="true" /> <span className="ocultar-movil">Iniciar sesión</span>
              </button>
            )}
          </div>
        </header>
        <main id="contenido" className="contenido" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <LoginModal
        abierto={loginAbierto}
        alCerrar={() => {
          setLoginAbierto(false);
          setPedirLogin(null);
        }}
        alEntrar={() => {
          setLoginAbierto(false);
          const accion = pedirLogin;
          setPedirLogin(null);
          if (accion) setTimeout(accion, 50);
        }}
      />
    </div>
  );
}
