import DataLoader from 'dataloader';
import * as catalogoServiceModule from '../services/catalogo.service';

export interface ProductoRecord {
  id: string;
  nombre: string;
  precio: number;
  disponible: boolean;
}

export interface Loaders {
  productoPorId: DataLoader<string, ProductoRecord | null>;
}

interface ServicioCatalogoCompatible {
  obtenerPorIds?: (ids: string[]) => Promise<unknown[]>;
  obtenerPorId?: (id: string) => Promise<unknown>;
  buscarPorId?: (id: string) => Promise<unknown>;
}

function resolverServicioCatalogo(): ServicioCatalogoCompatible {
  const mod = catalogoServiceModule as unknown as {
    catalogoService?: ServicioCatalogoCompatible;
    default?: ServicioCatalogoCompatible;
  };
  return mod.catalogoService ?? mod.default ?? (catalogoServiceModule as unknown as ServicioCatalogoCompatible);
}

function normalizarProducto(raw: unknown): ProductoRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.id === undefined || obj.id === null) return null;

  return {
    id: String(obj.id),
    nombre: typeof obj.nombre === 'string' ? obj.nombre : '',
    precio: typeof obj.precio === 'number' ? obj.precio : Number(obj.precio ?? 0),
    disponible: typeof obj.disponible === 'boolean' ? obj.disponible : Boolean(obj.disponible),
  };
}

export function crearLoaders(): Loaders {
  const servicio = resolverServicioCatalogo();

  return {
    productoPorId: new DataLoader<string, ProductoRecord | null>(async (ids) => {
      const uniqueIds = [...new Set(ids.map((id) => String(id)))];
      const mapa = new Map<string, ProductoRecord | null>();

      if (typeof servicio.obtenerPorIds === 'function') {
        const lotes = await servicio.obtenerPorIds(uniqueIds);
        for (const item of lotes) {
          const normalizado = normalizarProducto(item);
          if (normalizado) {
            mapa.set(normalizado.id, normalizado);
          }
        }
      } else {
        const buscarIndividual = servicio.obtenerPorId ?? servicio.buscarPorId;
        const registros = buscarIndividual
          ? await Promise.all(uniqueIds.map((id) => buscarIndividual.call(servicio, id)))
          : uniqueIds.map(() => null);

        uniqueIds.forEach((id, idx) => {
          mapa.set(id, normalizarProducto(registros[idx]));
        });
      }

      return ids.map((id) => mapa.get(String(id)) ?? null);
    }),
  };
}