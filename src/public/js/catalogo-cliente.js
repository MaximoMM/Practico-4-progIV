import { consultar } from './graphql.js';

export const QUERY_CATALOGO = `
  query Catalogo($categoria: String, $busqueda: String) {
    productos(categoria: $categoria, busqueda: $busqueda) {
      id
      nombre
      categoria
      precio
      disponible
      imagenUrl
    }
  }
`;

export const MUTATION_CREAR_PEDIDO = `
  mutation CrearPedido($input: CrearPedidoInput!) {
    crearPedido(input: $input) {
      id
      estado
      total
    }
  }
`;

export const MUTATION_CREAR_RESENA = `
  mutation CrearResena($input: CrearResenaInput!) {
    crearResena(input: $input) {
      id
      texto
      puntaje
    }
  }
`;

export async function obtenerCatalogo({ categoria = null, busqueda = null } = {}) {
  const data = await consultar(QUERY_CATALOGO, { categoria, busqueda });
  return data?.productos ?? [];
}

export async function enviarPedido(carrito, mesaId = null) {
  const copiaCarrito = carrito.map((item) => ({ ...item }));
  try {
    const items = copiaCarrito.map(({ productoId, cantidad }) => ({ productoId, cantidad }));
    const data = await consultar(MUTATION_CREAR_PEDIDO, {
      input: { mesaId: mesaId || null, items },
    });
    return {
      ok: true,
      pedido: data.crearPedido,
      carrito: [],
      mensaje: `Pedido #${data.crearPedido.id} confirmado.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err,
      carrito: copiaCarrito,
      mensaje: err.message,
    };
  }
}

export async function enviarResena(input) {
  const data = await consultar(MUTATION_CREAR_RESENA, { input });
  return data.crearResena;
}
