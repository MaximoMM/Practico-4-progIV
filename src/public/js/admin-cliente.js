import { consultar } from './graphql.js';

export const OPERACIONES_ADMIN = {
  yo: `
    query Yo {
      yo {
        id
        usuario
        rol
      }
    }
  `,
  login: `
    mutation Login($usuario: String!, $contrasena: String!) {
      login(usuario: $usuario, contrasena: $contrasena) {
        id
        usuario
        rol
      }
    }
  `,
  logout: `
    mutation Logout {
      logout
    }
  `,
  usuarios: `
    query Usuarios {
      usuarios {
        id
        usuario
        rol
      }
    }
  `,
  cambiarRol: `
    mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
      cambiarRol(usuarioId: $usuarioId, rol: $rol) {
        id
        usuario
        rol
      }
    }
  `,
  reportePorOrigen: `
    query ReportePorOrigen($desde: String, $hasta: String) {
      reportePorOrigen(desde: $desde, hasta: $hasta) {
        origen
        unidades
        facturado
      }
    }
  `,
  probarConexion: `
    mutation ProbarConexion($host: String!) {
      probarConexion(host: $host)
    }
  `,
};

export async function obtenerUsuarioActual() {
  const data = await consultar(OPERACIONES_ADMIN.yo);
  return data?.yo ?? null;
}

export async function iniciarSesion(usuario, contrasena) {
  const data = await consultar(OPERACIONES_ADMIN.login, { usuario, contrasena });
  return data?.login;
}

export async function cerrarSesion() {
  const data = await consultar(OPERACIONES_ADMIN.logout);
  return Boolean(data?.logout);
}

export async function listarUsuarios() {
  const data = await consultar(OPERACIONES_ADMIN.usuarios);
  return data?.usuarios ?? [];
}

export async function actualizarRolUsuario(usuarioId, rol) {
  const data = await consultar(OPERACIONES_ADMIN.cambiarRol, { usuarioId, rol });
  return data?.cambiarRol;
}

export async function obtenerReporteOrigen({ desde = null, hasta = null } = {}) {
  const data = await consultar(OPERACIONES_ADMIN.reportePorOrigen, { desde, hasta });
  return data?.reportePorOrigen ?? [];
}

export async function probarConexionAdmin(host) {
  const data = await consultar(OPERACIONES_ADMIN.probarConexion, { host });
  return Boolean(data?.probarConexion);
}