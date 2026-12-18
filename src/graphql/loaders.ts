import DataLoader from 'dataloader';
import * as catalogoService from '../services/catalogo.service';

export interface ProductoRecord {
  id: string;
  nombre: string;
  precio: number;
  disponible: boolean;
}

export interface Loaders {
  productoPorId: DataLoader<string, ProductoRecord | null>;
}

function normalizarProducto(raw: unknown): ProductoRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.id === undefined || obj.id === null) return null;

  const disponible =
    typeof obj.activo === 'boolean'
      ? obj.activo
      : typeof obj.disponible === 'boolean'
        ? obj.disponible
        : Boolean(obj.activo ?? obj.disponible);

  return {
    id: String(obj.id),
    nombre: typeof obj.nombre === 'string' ? obj.nombre : '',
    precio: typeof obj.precio === 'number' ? obj.precio : Number(obj.precio ?? 0),
    disponible,
  };
}

export function crearLoaders(): Loaders {
  return {
    productoPorId: new DataLoader<string, ProductoRecord | null>(async (ids) => {
      const uniqueIds = [...new Set(ids.map((id) => String(id)))];
      const mapa = new Map<string, ProductoRecord | null>();

      const lotes = await catalogoService.obtenerPorIds(uniqueIds);
      for (const item of lotes) {
        const normalizado = normalizarProducto(item);
        if (normalizado) {
          mapa.set(normalizado.id, normalizado);
        }
      }

      return ids.map((id) => mapa.get(String(id)) ?? null);
    }),
  };
}