import type { Resolvers } from '../generated/types';
import * as catalogoServiceModule from '../../services/catalogo.service';

interface ServicioCatalogo {
  listar?: (filtro?: Record<string, unknown>) => Promise<unknown[]>;
}

type TipoProductoGraphQL = 'EXPRESO' | 'FILTRADO' | 'PASTELERIA';

const MAPA_TIPO_PRODUCTO: Record<string, TipoProductoGraphQL> = {
  espresso: 'EXPRESO',
  expreso: 'EXPRESO',
  filtrado: 'FILTRADO',
  pasteleria: 'PASTELERIA',
  pastelería: 'PASTELERIA',
};

function normalizarTipoProducto(tipo: unknown): TipoProductoGraphQL {
  if (typeof tipo === 'string') {
    const clave = tipo.trim().toLowerCase();
    if (clave in MAPA_TIPO_PRODUCTO) {
      return MAPA_TIPO_PRODUCTO[clave];
    }
  }
  return 'EXPRESO';
}

function obtenerCatalogo(): ServicioCatalogo {
  const mod = catalogoServiceModule as unknown as {
    catalogoService?: ServicioCatalogo;
    default?: ServicioCatalogo;
  };
  return mod.catalogoService ?? mod.default ?? (catalogoServiceModule as unknown as ServicioCatalogo);
}

function mapearProducto(r: unknown) {
  const obj = r as Record<string, unknown>;
  const disponible =
    typeof obj.activo === 'boolean'
      ? obj.activo
      : typeof obj.disponible === 'boolean'
        ? obj.disponible
        : Boolean(obj.activo ?? obj.disponible);

  return {
    id: String(obj.id),
    tipo: normalizarTipoProducto(obj.tipo) as never,
    nombre: String(obj.nombre ?? ''),
    tamanio: obj.tamanio ? String(obj.tamanio) : null,
    gramosCafe:
      obj.gramosCafe !== undefined && obj.gramosCafe !== null
        ? Number(obj.gramosCafe)
        : null,
    variedad:
      obj.variedad && typeof obj.variedad === 'object'
        ? {
            nombre: String((obj.variedad as Record<string, unknown>).nombre ?? ''),
            descripcion: String((obj.variedad as Record<string, unknown>).descripcion ?? ''),
          }
        : null,
    precio: Number(obj.precio ?? 0),
    disponible,
  };
}

export const productoResolvers: Resolvers = {
  Query: {
    productos: async (_parent, args) => {
      const servicio = obtenerCatalogo();
      if (!servicio.listar) return [];
      const filtroArg = (args as { filtro?: Record<string, unknown> | null }).filtro ?? undefined;
      const rows = await servicio.listar(filtroArg);
      return rows.map(mapearProducto);
    },

    producto: async (_parent, args, ctx) => {
      const row = await ctx.loaders.productoPorId.load(String(args.id));
      if (!row) return null;
      return mapearProducto(row);
    },
  },
};