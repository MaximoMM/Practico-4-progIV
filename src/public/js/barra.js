import { consultar } from './graphql.js';

const INTERVALO_MS = 10_000;

const QUERY_PEDIDOS_POR_ESTADO = `
  query PedidosPorEstado($estado: EstadoPedido!) {
    pedidos(estado: $estado) {
      id
      estado
      mesa { id numero }
      items { cantidad producto { nombre } }
    }
  }
`;

const MUTATION_CAMBIAR_ESTADO = `
  mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
    cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
  }
`;

export async function cargarCola() {
  const elPendientes = document.getElementById('lista-pendientes');
  const elPreparacion = document.getElementById('lista-preparacion');
  const elError = document.getElementById('mensaje-error');
  const elEstado = document.getElementById('estado-actualizacion');

  const mostrarError = (texto) => {
    if (!elError) return;
    elError.textContent = texto;
    elError.hidden = !texto;
  };

  const avanzarEstado = async (id, estado, btn) => {
    try {
      await consultar(MUTATION_CAMBIAR_ESTADO, { id, estado });
      await cargarCola();
    } catch (err) {
      mostrarError(err.message);
      btn.disabled = false;
    }
  };

  const renderGrupo = (contenedor, pedidos, siguienteEstado, labelBtn, vacio) => {
    if (!contenedor) return;
    contenedor.replaceChildren();
    if (!pedidos.length) {
      const p = document.createElement('p');
      p.textContent = vacio;
      contenedor.appendChild(p);
      return;
    }
    for (const pedido of pedidos) {
      const card = document.createElement('article');
      const h3 = document.createElement('h3');
      const mesa = pedido.mesa?.numero ? `Mesa ${pedido.mesa.numero}` : 'Para llevar';
      h3.textContent = `Pedido #${pedido.id} — ${mesa}`;
      card.appendChild(h3);

      const ul = document.createElement('ul');
      for (const item of pedido.items ?? []) {
        const li = document.createElement('li');
        li.textContent = `${item.cantidad}x ${item.producto?.nombre ?? 'Producto'}`;
        ul.appendChild(li);
      }
      card.appendChild(ul);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = labelBtn;
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        await avanzarEstado(pedido.id, siguienteEstado, btn);
      });
      card.appendChild(btn);

      contenedor.appendChild(card);
    }
  };

  try {
    mostrarError('');
    const [resPend, resPrep] = await Promise.all([
      consultar(QUERY_PEDIDOS_POR_ESTADO, { estado: 'PENDIENTE' }),
      consultar(QUERY_PEDIDOS_POR_ESTADO, { estado: 'EN_PREPARACION' }),
    ]);

    renderGrupo(
      elPendientes,
      resPend?.pedidos ?? [],
      'EN_PREPARACION',
      'Pasar a preparación',
      'No hay pedidos pendientes.'
    );
    renderGrupo(
      elPreparacion,
      resPrep?.pedidos ?? [],
      'LISTO',
      'Marcar como listo',
      'No hay pedidos en preparación.'
    );

    if (elEstado) {
      elEstado.textContent = `Última actualización: ${new Date().toLocaleTimeString('es-AR')}`;
    }
  } catch (err) {
    mostrarError(err.message);
  }
}

cargarCola();
setInterval(cargarCola, INTERVALO_MS);
