import { consultar } from './graphql.js';

export const QUERY_YO = `query Yo { yo { id email rol } }`;
export const MUTATION_LOGIN = `mutation Login($email: String!, $password: String!) { login(email: $email, password: $password) { id email rol } }`;
export const MUTATION_LOGOUT = `mutation Logout { logout }`;
export const QUERY_USUARIOS = `query Usuarios { usuarios { id email rol } }`;
export const MUTATION_CAMBIAR_ROL = `mutation CambiarRol($usuarioId: ID!, $rol: RolUsuario!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id email rol } }`;
export const QUERY_REPORTE_ORIGEN = `query ReportePorOrigen { reportePorOrigen { origen cantidadPedidos total } }`;
export const MUTATION_PROBAR_CONEXION = `mutation ProbarConexion($objetivo: String!) { probarConexion(objetivo: $objetivo) }`;

export const obtenerUsuarioActual = async () => (await consultar(QUERY_YO))?.yo ?? null;
export const iniciarSesion = async (email, password) =>
  (await consultar(MUTATION_LOGIN, { email, password }))?.login;
export const cerrarSesion = async () => Boolean((await consultar(MUTATION_LOGOUT))?.logout);
export const listarUsuarios = async () => (await consultar(QUERY_USUARIOS))?.usuarios ?? [];
export const actualizarRolUsuario = async (usuarioId, rol) =>
  (await consultar(MUTATION_CAMBIAR_ROL, { usuarioId, rol }))?.cambiarRol;
export const obtenerReporteOrigen = async () =>
  (await consultar(QUERY_REPORTE_ORIGEN))?.reportePorOrigen ?? [];
export const probarConexionAdmin = async (objetivo) =>
  Boolean((await consultar(MUTATION_PROBAR_CONEXION, { objetivo }))?.probarConexion);
