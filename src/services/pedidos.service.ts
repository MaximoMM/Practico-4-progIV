import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import {
  ErrorValidacion,
  ESTADOS_PEDIDO_PERMITIDOS,
  validarEntero,
  validarListaBlanca,
  validarTexto,
} from '../validacion';
import type { Pedido, PedidoConItems, PedidoItem, Producto } from '../tipos';

export interface ItemPedido {
  productoId: number | string;
  cantidad: number;
}

export interface NuevoPedido {
  mesa?: string | number | null;
  mesaId?: number | string | null;
  cliente?: string;
  items: ItemPedido[];
}

type Id = number | string;

const MAX_ITEMS_PEDIDO = 30;
const MAX_CANTIDAD_ITEM = 50;

export async function crear({
  mesa,
  mesaId,
  cliente,
  items,
}: NuevoPedido): Promise<PedidoConItems | null> {
  const fuenteMesa =
    mesa !== undefined && mesa !== null && String(mesa).trim() !== '' ? mesa : mesaId;
  const mesaNormalizada =
    typeof fuenteMesa === 'number' || typeof fuenteMesa === 'string'
      ? String(fuenteMesa).trim()
      : '';
  const mesaValida = validarTexto(mesaNormalizada, 1, 20, 'mesa');

  const clienteNormalizado =
    typeof cliente === 'string' && cliente.trim() !== '' ? cliente.trim() : 'Mostrador';
  const clienteValido = validarTexto(clienteNormalizado, 1, 80, 'cliente');

  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_ITEMS_PEDIDO) {
    throw new ErrorValidacion(
      `El pedido debe contener entre 1 y ${MAX_ITEMS_PEDIDO} items.`,
    );
  }

  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') {
      throw new ErrorValidacion('Cada item del pedido debe ser un objeto válido.');
    }

    const productoId = validarEntero(item.productoId, 1, 1_000_000, 'productoId', true);
    const cantidad = validarEntero(item.cantidad, 1, MAX_CANTIDAD_ITEM, 'cantidad');

    const producto = await buscarProducto(productoId);
    if (!producto) {
      throw new ErrorValidacion('Uno de los productos seleccionados no existe.', 400);
    }

    const precioUnitario = calcularPrecio(producto);
    filas.push({
      productoId: producto.id,
      cantidad,
      precioUnitario,
    });
  }

  const total = filas.reduce(
    (acc, f) => acc + f.precioUnitario * f.cantidad,
    0,
  );

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total)
     VALUES ($1, $2, 'PENDIENTE', $3)
     RETURNING *`,
    [mesaValida, clienteValido, total],
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario],
    );
  }

  return obtenerConItems(pedido.id);
}

async function buscarProducto(productoId: number): Promise<Producto | undefined> {
  const { rows } = await db.query<Producto>(
    'SELECT * FROM productos WHERE id = $1 AND activo = true',
    [productoId],
  );
  return rows[0];
}

export async function listar(mesa?: string): Promise<Pedido[]> {
  let sql = 'SELECT * FROM pedidos';
  const valores: unknown[] = [];

  if (mesa !== undefined && mesa !== '') {
    const mesaValida = validarTexto(mesa, 1, 20, 'mesa');
    sql += ' WHERE mesa = $1';
    valores.push(mesaValida);
  }

  sql += ' ORDER BY id DESC';

  const { rows } = await db.query<Pedido>(sql, valores);
  return rows;
}

export async function listarPorCliente(cliente: string): Promise<Pedido[]> {
  const clienteValido = validarTexto(cliente, 1, 80, 'cliente');
  const { rows } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE cliente = $1 ORDER BY id DESC',
    [clienteValido],
  );
  return rows;
}

export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const idValido = validarEntero(id, 1, 1_000_000_000, 'id', true);

  const { rows: pedidos } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [idValido],
  );
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1`,
    [idValido],
  );

  return { ...pedido, items };
}

export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
  const idValido = validarEntero(id, 1, 1_000_000_000, 'id', true);
  const estadoNormalizado = String(estado).trim().toUpperCase();
  const estadoValido = validarListaBlanca(
    estadoNormalizado,
    ESTADOS_PEDIDO_PERMITIDOS,
    'estado',
  );

  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estadoValido, idValido],
  );
  return rows[0] || null;
}

export const pedidosService = {
  obtenerPorId: (id: string) => obtenerConItems(id),
  listar: async (filtro?: { mesaId?: number; estado?: string }) => {
    const mesaFiltro = filtro?.mesaId !== undefined ? String(filtro.mesaId) : undefined;
    const rows = await listar(mesaFiltro);
    if (!filtro?.estado) return rows;
    return rows.filter((r) => String(r.estado) === String(filtro.estado));
  },
  crear: (input: NuevoPedido) => crear(input),
  cambiarEstado: (id: string, estado: string) => cambiarEstado(id, estado),
};