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

const MAPA_TIPO_A_SERVICIO: Record<string, string> = {
  EXPRESO: 'espresso',
  ESPRESSO: 'espresso',
  FILTRADO: 'filtrado',
  PASTELERIA: 'pasteleria',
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

function traducirFiltro(
  filtro?: Record<string, unknown> | null,
): Record<string, unknown> | undefined {
  if (!filtro) return undefined;

  const resultado: Record<string, unknown> = {};

  if (typeof filtro.tipo === 'string' && filtro.tipo.trim()) {
    const clave = filtro.tipo.trim().toUpperCase();
    resultado.tipo = MAPA_TIPO_A_SERVICIO[clave] ?? filtro.tipo.trim().toLowerCase();
  }

  if (typeof filtro.origen === 'string' && filtro.origen.trim()) {
    resultado.variedad = filtro.origen.trim();
  }

  if (typeof filtro.texto === 'string' && filtro.texto.trim()) {
    resultado.q = filtro.texto.trim();
  }

  return Object.keys(resultado).length > 0 ? resultado : undefined;
}

function obtenerCatalogo(): ServicioCatalogo {
  const mod = catalogoServiceModule as unknown as {
    catalogoService?: ServicioCatalogo;
    default?: ServicioCatalogo;
  };
  return mod.catalogoService ?? mod.default ?? (catalogoServiceModule as unknown as ServicioCatalogo);
}

function mapearVariedad(obj: Record<string, unknown>) {
  if (obj.variedad && typeof obj.variedad === 'object') {
    const v = obj.variedad as Record<string, unknown>;
    return {
      nombre: String(v.nombre ?? ''),
      descripcion: String(v.descripcion ?? ''),
    };
  }
  if (typeof obj.variedad === 'string' && obj.variedad.trim()) {
    return {
      nombre: obj.variedad.trim(),
      descripcion: String(obj.descripcion ?? ''),
    };
  }
  return null;
}

function mapearProducto(r: unknown) {
  const obj = r as Record<string, unknown>;
  const disponible =
    typeof obj.activo === 'boolean'
      ? obj.activo
      : typeof obj.disponible === 'boolean'
        ? obj.disponible
        : Boolean(obj.activo ?? obj.disponible);

  const tamanioCrudo = obj.tamanio ?? obj.tamano;
  const gramosCrudo = obj.gramosCafe ?? obj.gramos;

  return {
    id: String(obj.id),
    tipo: normalizarTipoProducto(obj.tipo) as never,
    nombre: String(obj.nombre ?? ''),
    tamanio: tamanioCrudo ? String(tamanioCrudo) : null,
    gramosCafe:
      gramosCrudo !== undefined && gramosCrudo !== null
        ? Number(gramosCrudo)
        : null,
    variedad: mapearVariedad(obj),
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
      const filtroServicio = traducirFiltro(filtroArg);
      const rows = await servicio.listar(filtroServicio);
      let mapeados = rows.map(mapearProducto);

      if (
        filtroArg &&
        typeof filtroArg.precioMax === 'number' &&
        Number.isFinite(filtroArg.precioMax)
      ) {
        const precioMax = filtroArg.precioMax;
        mapeados = mapeados.filter((p) => p.precio <= precioMax);
      }

      return mapeados;
    },

    producto: async (_parent, args, ctx) => {
      const row = await ctx.loaders.productoPorId.load(String(args.id));
      if (!row) return null;
      return mapearProducto(row);
    },
  },
};