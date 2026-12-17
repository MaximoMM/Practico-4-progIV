import type { GraphqlContext } from '../contexto';
import * as catalogoServiceModule from '../../services/catalogo.service';
import * as pedidosServiceModule from '../../services/pedidos.service';

interface ServicioCatalogo {
  listar?: (args?: { disponible?: boolean }) => Promise<unknown[]>;
  obtenerTodos?: (args?: { disponible?: boolean }) => Promise<unknown[]>;
}

interface ServicioPedidos {
  obtenerPorId?: (id: string) => Promise<unknown>;
  buscarPorId?: (id: string) => Promise<unknown>;
}

function obtenerServicioCatalogo(): ServicioCatalogo {
  const mod = catalogoServiceModule as unknown as {
    catalogoService?: ServicioCatalogo;
    default?: ServicioCatalogo;
  };
  return mod.catalogoService ?? mod.default ?? (catalogoServiceModule as unknown as ServicioCatalogo);
}

function obtenerServicioPedidos(): ServicioPedidos {
  const mod = pedidosServiceModule as unknown as {
    pedidosService?: ServicioPedidos;
    default?: ServicioPedidos;
  };
  return mod.pedidosService ?? mod.default ?? (pedidosServiceModule as unknown as ServicioPedidos);
}

const catalogoService = obtenerServicioCatalogo();
const pedidosService = obtenerServicioPedidos();

export const baseResolvers = {
  Query: {
    saludGraphql: (): string => 'ok',

    versionGraphql: (): string => '1.0.0',

    productos: async (
      _parent: unknown,
      args: { disponible?: boolean }
    ) => {
      const fnListar = catalogoService.listar ?? catalogoService.obtenerTodos;
      if (!fnListar) return [];
      return fnListar.call(catalogoService, args);
    },

    producto: async (
      _parent: unknown,
      args: { id: string },
      ctx: GraphqlContext
    ) => {
      return ctx.loaders.productoPorId.load(String(args.id));
    },

    pedido: async (
      _parent: unknown,
      args: { id: string }
    ) => {
      const fnObtener = pedidosService.obtenerPorId ?? pedidosService.buscarPorId;
      if (!fnObtener) return null;
      return fnObtener.call(pedidosService, String(args.id));
    },

    yo: (
      _parent: unknown,
      _args: unknown,
      ctx: GraphqlContext
    ) => {
      return ctx.usuario;
    },
  },

  ItemPedido: {
    producto: async (
      parent: { productoId?: string | number; producto_id?: string | number },
      _args: unknown,
      ctx: GraphqlContext
    ) => {
      const rawId = parent.productoId ?? parent.producto_id;
      if (rawId === undefined || rawId === null) return null;
      return ctx.loaders.productoPorId.load(String(rawId));
    },
  },
};