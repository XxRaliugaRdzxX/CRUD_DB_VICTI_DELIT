import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import './estilos.css';
import Layout from './componentes/Layout.jsx';
import { ProveedorToasts } from './contexto/Toasts.jsx';
import { ProveedorSesion } from './contexto/Sesion.jsx';
import { EsqueletoGrafica } from './componentes/ui.jsx';

const Historia = lazy(() => import('./paginas/Historia.jsx'));
const Estadisticas = lazy(() => import('./paginas/Estadisticas.jsx'));
const Hechos = lazy(() => import('./paginas/Hechos.jsx'));
const Catalogos = lazy(() => import('./paginas/Catalogos.jsx'));
const Modelo = lazy(() => import('./paginas/Modelo.jsx'));

const Cargando = () => (
  <div className="pagina">
    <EsqueletoGrafica alto={420} />
  </div>
);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ProveedorToasts>
      <ProveedorSesion>
        <BrowserRouter>
          <Suspense fallback={<Cargando />}>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Historia />} />
                <Route path="estadisticas" element={<Estadisticas />} />
                <Route path="delitos" element={<Hechos tipo="delitos" key="delitos" />} />
                <Route path="victimas" element={<Hechos tipo="victimas" key="victimas" />} />
                <Route path="catalogos" element={<Catalogos />} />
                <Route path="modelo" element={<Modelo />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ProveedorSesion>
    </ProveedorToasts>
  </StrictMode>,
);
