import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { Modal, Campo, Girador } from './ui.jsx';
import { useSesion } from '../contexto/Sesion.jsx';
import { useToasts } from '../contexto/Toasts.jsx';

export default function LoginModal({ abierto, alCerrar, alEntrar }) {
  const { iniciarSesion } = useSesion();
  const toasts = useToasts();
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    if (!usuario.trim() || !contrasena) {
      setError('Escribe tu usuario y contraseña.');
      return;
    }
    setOcupado(true);
    setError('');
    try {
      await iniciarSesion(usuario.trim(), contrasena);
      toasts.exito('Sesión iniciada', 'Ya puedes crear, editar y eliminar registros.');
      setContrasena('');
      alEntrar();
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Iniciar sesión"
      descripcion="La consulta es pública. Para crear, editar o eliminar información se requiere una cuenta de administración."
      ancho={440}
    >
      <form onSubmit={enviar} className="formulario" noValidate>
        <div className="login__icono" aria-hidden="true">
          <LockKeyhole size={26} />
        </div>
        <Campo etiqueta="Usuario" requerido>
          {(id, aria) => (
            <input id={id} {...aria} autoComplete="username" value={usuario} onChange={(e) => setUsuario(e.target.value)} />
          )}
        </Campo>
        <Campo etiqueta="Contraseña" requerido error={error}>
          {(id, aria) => (
            <input id={id} {...aria} type="password" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
          )}
        </Campo>
        <button type="submit" className="boton boton--primario boton--bloque" disabled={ocupado}>
          {ocupado && <Girador />} Entrar
        </button>
      </form>
    </Modal>
  );
}
