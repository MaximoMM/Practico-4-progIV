import { consultar } from './graphql.js';

export const OPERACIONES_CATALOGO = {
  catalogo: `
    query Catalogo($filtro: FiltroProductos) {
      productos(filtro: $filtro) {
        id
        tipo
        nombre
        tamanio
        gramosCafe
        precio
        variedad {
          nombre
          descripcion
        }
      }
    }
  `,
  crearPedido: `
    mutation CrearPedido($input: NuevoPedidoInput!) {
      crearPedido(input: $input) {
        id
        estado
        total
      }
    }
  `,
  crearResena: `
    mutation CrearResena($texto: String!, $puntaje: Int!) {
      crearResena(texto: $texto, puntaje: $puntaje) {
        id
        autor
        texto
        puntaje
        creadaEn
      }
    }
  `,
};

function clonarCarrito(carrito) {
  return (carrito ?? []).map((item) => ({ ...item }));
}

function mapearItemsInput(carrito) {
  return carrito.map(({ productoId, cantidad }) => ({ productoId, cantidad }));
}

export async function obtenerCatalogo(filtro = null) {
  const variables = filtro && Object.keys(filtro).length ? { filtro } : {};
  const data = await consultar(OPERACIONES_CATALOGO.catalogo, variables);
  return data?.productos ?? [];
}

export async function enviarPedido(carrito, mesaId = null) {
  const copiaCarrito = clonarCarrito(carrito);
  const input = {
    mesaId: mesaId || null,
    items: mapearItemsInput(copiaCarrito),
  };

  try {
    const data = await consultar(OPERACIONES_CATALOGO.crearPedido, { input });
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

export async function enviarResena({ texto, puntaje }) {
  const data = await consultar(OPERACIONES_CATALOGO.crearResena, { texto, puntaje });
  return data.crearResena;
}