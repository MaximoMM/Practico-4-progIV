/* =============================================================================
   Cafetería Origen — lógica del sitio público (GraphQL)
   ============================================================================= */
import { consultar } from './graphql.js';

(function () {
  'use strict';

  var API = '/api';
  var CARRITO_KEY = 'origen.carrito';
  var csrfTokenCache = null;

  var estado = {
    tipo: '',
    variedad: '',
    q: '',
    carrito: cargarCarrito(),
  };

  /* ---------------------------------------------------------------- utils */
  function $(sel) { return document.querySelector(sel); }

  function money(valor) {
    var n = Number(valor || 0);
    return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  function crearElemento(tag, clase, texto) {
    var el = document.createElement(tag);
    if (clase) el.className = clase;
    if (texto !== undefined && texto !== null) el.textContent = String(texto);
    return el;
  }

  function limpiarNodo(nodo) {
    while (nodo.firstChild) {
      nodo.removeChild(nodo.firstChild);
    }
  }

  function obtenerCsrf() {
    if (csrfTokenCache) return Promise.resolve(csrfTokenCache);
    return fetch(API + '/csrf-token', { credentials: 'same-origin' })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        csrfTokenCache = data.token || data.csrfToken || '';
        return csrfTokenCache;
      })
      .catch(function () { return ''; });
  }

  function guardarCarrito() {
    try {
      localStorage.setItem(CARRITO_KEY, JSON.stringify(estado.carrito));
    } catch (e) { /* almacenamiento no disponible */ }
  }

  function cargarCarrito() {
    try {
      return JSON.parse(localStorage.getItem(CARRITO_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function mensajeErrorGraphQL(err, fallback) {
    if (!err) return fallback || 'error desconocido';
    var code = err.code || (err.extensions && err.extensions.code);
    if (code) return err.message + ' (' + code + ')';
    return err.message || fallback || 'error desconocido';
  }

  function nombreVariedad(producto) {
    if (!producto || !producto.variedad) return '';
    if (typeof producto.variedad === 'string') return producto.variedad;
    return producto.variedad.nombre || '';
  }

  /* -------------------------------------------------------------- catálogo */
  function filtrarProductos(lista) {
    var tipo = (estado.tipo || '').toLowerCase();
    var variedad = (estado.variedad || '').toLowerCase();
    var q = (estado.q || '').trim().toLowerCase();

    return lista.filter(function (p) {
      var varNombre = nombreVariedad(p);
      if (tipo && String(p.tipo || '').toLowerCase() !== tipo) return false;
      if (variedad && varNombre.toLowerCase() !== variedad) return false;
      if (q) {
        var texto = [p.nombre, p.tipo, varNombre, p.tamanio, p.descripcion]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (texto.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function cargarProductos() {
    var query =
      'query Catalogo {' +
      '  productos {' +
      '    id nombre precio tipo tamanio' +
      '    variedad { nombre }' +
      '  }' +
      '}';

    return consultar(query, {}, 'Catalogo')
      .then(function (data) {
        var todos = (data && data.productos) || [];
        todos.forEach(function (p) { window.__productos[p.id] = p; });
        var filtrados = filtrarProductos(todos);
        renderProductos(filtrados);
        renderResultado({ q: estado.q }, filtrados.length);
      })
      .catch(function (err) {
        renderErrorProductos(mensajeErrorGraphQL(err));
      });
  }

  function renderProductos(productos) {
    var grid = $('#productos-grid');
    limpiarNodo(grid);

    if (!productos || productos.length === 0) {
      grid.appendChild(crearElemento('p', 'empty', 'No encontramos productos con esos filtros.'));
      return;
    }

    productos.forEach(function (p) {
      window.__productos[p.id] = p;

      var card = crearElemento('article', 'product-card');

      var top = crearElemento('div', 'product-top');
      top.appendChild(crearElemento('h3', 'product-name', p.nombre));
      top.appendChild(crearElemento('span', 'product-price', money(p.precio)));

      var tags = crearElemento('div', 'product-tags');
      tags.appendChild(crearElemento('span', 'tag', p.tipo));

      var varNombre = nombreVariedad(p);
      if (varNombre) tags.appendChild(crearElemento('span', 'tag tag-origen', varNombre));
      if (p.tamanio) tags.appendChild(crearElemento('span', 'tag', p.tamanio));

      card.appendChild(top);
      card.appendChild(tags);

      if (p.descripcion) {
        card.appendChild(crearElemento('p', 'product-desc', p.descripcion));
      }

      var btn = crearElemento('button', 'btn btn-ghost btn-agregar', 'Agregar');
      btn.setAttribute('data-id', String(p.id));
      card.appendChild(btn);

      grid.appendChild(card);
    });
  }

  function renderResultado(filtros, total) {
    var el = $('#resultado-busqueda');

    if (filtros && filtros.q) {
      var strong = document.createElement('strong');
      strong.textContent = filtros.q;

      el.textContent = 'Resultados para ';
      el.appendChild(strong);
      el.appendChild(document.createTextNode(' — ' + total + ' producto(s)'));
    } else {
      el.textContent = total + ' producto(s) en el menú';
    }
  }

  function renderErrorProductos(mensaje) {
    var grid = $('#productos-grid');
    limpiarNodo(grid);
    grid.appendChild(
      crearElemento('p', 'empty', 'No se pudo cargar el menú: ' + (mensaje || 'error desconocido'))
    );
  }

  /* --------------------------------------------------------------- carrito */
  function agregarAlCarrito(productoId) {
    var existente = null;
    for (var i = 0; i < estado.carrito.length; i++) {
      if (String(estado.carrito[i].id) === String(productoId)) existente = estado.carrito[i];
    }
    if (existente) {
      existente.cantidad += 1;
    } else {
      estado.carrito.push({
        id: productoId,
        nombre: window.__productos[productoId] ? window.__productos[productoId].nombre : 'Producto',
        precio: window.__productos[productoId] ? window.__productos[productoId].precio : 0,
        cantidad: 1,
      });
    }
    guardarCarrito();
    renderCarrito();
  }

  function cambiarCantidad(indice, delta) {
    var item = estado.carrito[indice];
    if (!item) return;
    item.cantidad += delta;
    if (item.cantidad <= 0) estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function quitarDelCarrito(indice) {
    estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function renderCarrito() {
    var cont = $('#carrito');
    var lista = $('#resumen-carrito');
    var total = 0;

    limpiarNodo(cont);
    limpiarNodo(lista);

    if (estado.carrito.length === 0) {
      cont.appendChild(crearElemento('p', 'empty', 'El carrito está vacío.'));
      $('#resumen-total').textContent = money(0);
      return;
    }

    estado.carrito.forEach(function (item, i) {
      var subtotal = item.precio * item.cantidad;
      total += subtotal;

      var row = crearElemento('div', 'cart-item');

      var info = document.createElement('div');
      info.appendChild(crearElemento('div', 'cart-item-name', item.nombre));
      info.appendChild(crearElemento('div', 'cart-item-meta', money(item.precio) + ' c/u'));

      var qty = crearElemento('div', 'qty-control');
      var btnMenos = crearElemento('button', null, '−');
      btnMenos.type = 'button';
      btnMenos.setAttribute('data-acc', 'menos');
      btnMenos.setAttribute('data-i', String(i));

      var spanCant = crearElemento('span', null, String(item.cantidad));

      var btnMas = crearElemento('button', null, '+');
      btnMas.type = 'button';
      btnMas.setAttribute('data-acc', 'mas');
      btnMas.setAttribute('data-i', String(i));

      qty.appendChild(btnMenos);
      qty.appendChild(spanCant);
      qty.appendChild(btnMas);

      var acciones = document.createElement('div');
      acciones.appendChild(crearElemento('div', 'cart-item-price', money(subtotal)));
      var btnQuitar = crearElemento('button', 'link-danger', 'Quitar');
      btnQuitar.type = 'button';
      btnQuitar.setAttribute('data-acc', 'quitar');
      btnQuitar.setAttribute('data-i', String(i));
      acciones.appendChild(btnQuitar);

      row.appendChild(info);
      row.appendChild(qty);
      row.appendChild(acciones);
      cont.appendChild(row);

      var li = document.createElement('li');
      li.appendChild(crearElemento('span', null, item.nombre + ' × ' + item.cantidad));
      li.appendChild(crearElemento('span', null, money(subtotal)));
      lista.appendChild(li);
    });

    $('#resumen-total').textContent = money(total);
  }

  /* ---------------------------------------------------------------- pedidos */
  function enviarPedido(evento) {
    evento.preventDefault();
    var feedback = $('#pedido-feedback');
    feedback.className = 'form-feedback';
    feedback.textContent = 'Enviando…';

    var mesaRaw = String(($('#pedido-mesa') && $('#pedido-mesa').value) || '').trim();
    var mesaNum = mesaRaw ? Number.parseInt(mesaRaw, 10) : NaN;
    var clienteInput = $('#pedido-cliente');
    var cliente = String((clienteInput && clienteInput.value) || '').trim();

    var mutation =
      'mutation CrearPedido($input: NuevoPedidoInput!) {' +
      '  crearPedido(input: $input) {' +
      '    id total' +
      '    mesa { id numero }' +
      '  }' +
      '}';

    var input = {
      items: estado.carrito.map(function (item) {
        return { productoId: String(item.id), cantidad: Number(item.cantidad) };
      }),
    };
    if (!Number.isNaN(mesaNum) && mesaNum > 0) {
      input.mesaId = mesaNum;
    }
    if (cliente) {
      input.cliente = cliente;
    }

    obtenerCsrf()
      .then(function () {
        return consultar(mutation, { input: input }, 'CrearPedido');
      })
      .then(function (data) {
        var pedido = data && data.crearPedido;
        var numMesa = pedido && pedido.mesa ? pedido.mesa.numero : mesaRaw;
        feedback.className = 'form-feedback is-ok';
        feedback.textContent =
          '¡Pedido #' + pedido.id + ' recibido! Total ' + money(pedido.total) +
          (numMesa ? '. Te atendemos en la mesa ' + numMesa + '.' : '.');
        estado.carrito = [];
        guardarCarrito();
        renderCarrito();
        $('#form-pedido').reset();
      })
      .catch(function (err) {
        feedback.className = 'form-feedback is-error';
        feedback.textContent = 'No pudimos enviar el pedido: ' + mensajeErrorGraphQL(err);
      });
  }

  /* ---------------------------------------------------------------- reseñas */
  function cargarResenas() {
    var query = 'query Resenas { resenas { id autor texto puntaje } }';

    return consultar(query, {}, 'Resenas')
      .then(function (data) {
        var lista = (data && data.resenas) || [];
        var cont = $('#lista-resenas');
        limpiarNodo(cont);

        if (lista.length === 0) {
          cont.appendChild(crearElemento('p', 'empty', 'Todavía no hay reseñas. ¡Sé el primero!'));
          return;
        }

        lista.forEach(function (c) {
          var valorPuntaje = c.calificacion != null
            ? c.calificacion
            : (c.puntaje != null ? c.puntaje : (c.estrellas != null ? c.estrellas : c.rating));
          var estrellas = '';
          var cantidadEstrellas = Math.max(0, Math.min(5, Number(valorPuntaje || 0)));
          for (var i = 0; i < cantidadEstrellas; i++) estrellas += '★';

          var article = crearElemento('article', 'review');
          var head = crearElemento('div', 'review-head');
          head.appendChild(crearElemento('span', 'review-author', c.autor || ''));
          if (estrellas) head.appendChild(crearElemento('span', 'review-stars', estrellas));

          article.appendChild(head);
          article.appendChild(crearElemento('p', 'review-text', c.texto || ''));
          cont.appendChild(article);
        });
      })
      .catch(function () {
        var cont = $('#lista-resenas');
        limpiarNodo(cont);
        cont.appendChild(crearElemento('p', 'empty', 'Todavía no hay reseñas. ¡Sé el primero!'));
      });
  }

  function enviarResena(evento) {
    evento.preventDefault();
    var feedback = $('#resena-feedback');
    feedback.className = 'form-feedback';
    feedback.textContent = 'Publicando…';

    var mutation =
      'mutation CrearResena($texto: String!,$puntaje: Int!) {' +
      '  crearResena(texto: $texto, puntaje:$puntaje) { id }' +
      '}';

    var variables = {
      texto: $('#resena-texto').value,
      puntaje: Number($('#resena-calificacion').value),
    };

    obtenerCsrf()
      .then(function () {
        return consultar(mutation, variables, 'CrearResena');
      })
      .then(function () {
        feedback.className = 'form-feedback is-ok';
        feedback.textContent = '¡Gracias por tu reseña!';
        $('#form-resena').reset();
        cargarResenas();
      })
      .catch(function (err) {
        feedback.className = 'form-feedback is-error';
        feedback.textContent = 'No se pudo publicar: ' + mensajeErrorGraphQL(err);
      });
  }

  /* ------------------------------------------------------------- listeners */
  function init() {
    window.__productos = {};
    obtenerCsrf();

    document.querySelectorAll('.chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('is-active'); });
        chip.classList.add('is-active');
        estado.tipo = chip.getAttribute('data-tipo');
        cargarProductos();
      });
    });

    $('#filtro-variedad').addEventListener('change', function (e) {
      estado.variedad = e.target.value;
      cargarProductos();
    });

    var temporizador = null;
    $('#filtro-busqueda').addEventListener('input', function (e) {
      estado.q = e.target.value;
      clearTimeout(temporizador);
      temporizador = setTimeout(cargarProductos, 250);
    });

    $('#productos-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('.btn-agregar');
      if (!btn) return;
      agregarAlCarrito(btn.getAttribute('data-id'));
    });

    $('#carrito').addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var i = Number(btn.getAttribute('data-i'));
      var accion = btn.getAttribute('data-acc');
      if (accion === 'mas') cambiarCantidad(i, 1);
      else if (accion === 'menos') cambiarCantidad(i, -1);
      else if (accion === 'quitar') quitarDelCarrito(i);
    });

    $('#form-pedido').addEventListener('submit', enviarPedido);
    $('#form-resena').addEventListener('submit', enviarResena);

    cargarProductos();
    cargarResenas();
    renderCarrito();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();