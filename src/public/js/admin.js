/* =============================================================================
   Cafetería Origen — lógica del panel de administración (GraphQL)
   ============================================================================= */
import { consultar } from './graphql.js';

(function () {
  'use strict';

  var ESTADOS_PEDIDO = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO'];
  var ROLES_USUARIO = ['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'];
  var MSG_NO_DISPONIBLE = 'Esta operación no está disponible en la API GraphQL actual.';

  var usuario = null;

  var QUERY_YO =
    'query Yo {' +
    '  yo { id usuario rol }' +
    '}';

  var MUTATION_LOGIN =
    'mutation Login($usuario: String!, $contrasena: String!) {' +
    '  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }' +
    '}';

  var MUTATION_LOGOUT =
    'mutation Logout {' +
    '  logout' +
    '}';

  var QUERY_PEDIDOS =
    'query Pedidos {' +
    '  pedidos {' +
    '    id' +
    '    estado' +
    '    total' +
    '    creadoEn' +
    '    mesa { id numero }' +
    '    items {' +
    '      cantidad' +
    '      subtotal' +
    '      producto { id nombre tipo }' +
    '    }' +
    '  }' +
    '}';

  var MUTATION_CAMBIAR_ESTADO_PEDIDO =
    'mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {' +
    '  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }' +
    '}';

  var QUERY_PRODUCTOS =
    'query Productos {' +
    '  productos {' +
    '    id' +
    '    tipo' +
    '    nombre' +
    '    tamanio' +
    '    gramosCafe' +
    '    precio' +
    '    variedad { nombre descripcion }' +
    '  }' +
    '}';

  var QUERY_REPORTE_ORIGEN =
    'query ReportePorOrigen($desde: String, $hasta: String) {' +
    '  reportePorOrigen(desde: $desde, hasta: $hasta) {' +
    '    origen' +
    '    unidades' +
    '    facturado' +
    '  }' +
    '}';

  var QUERY_USUARIOS =
    'query Usuarios {' +
    '  usuarios { id usuario rol }' +
    '}';

  var MUTATION_CAMBIAR_ROL =
    'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {' +
    '  cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol }' +
    '}';

  var MUTATION_PROBAR_CONEXION =
    'mutation ProbarConexion($host: String!) {' +
    '  probarConexion(host: $host)' +
    '}';

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function money(valor) {
    return Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  function textoSeguro(valor) {
    return valor == null ? '' : String(valor);
  }

  function crearElemento(tag, clase, texto) {
    var el = document.createElement(tag);
    if (clase) el.className = clase;
    if (texto !== undefined && texto !== null) el.textContent = textoSeguro(texto);
    return el;
  }

  function limpiarNodo(nodo) {
    while (nodo.firstChild) {
      nodo.removeChild(nodo.firstChild);
    }
  }

  function feedback(el, mensaje, ok) {
    el.className = 'form-feedback ' + (ok ? 'is-ok' : 'is-error');
    el.textContent = mensaje;
  }

  function mensajeErrorGraphQL(err, fallback) {
    if (!err) return fallback || 'error desconocido';
    var code = err.code || (err.extensions && err.extensions.code);
    if (code) return err.message + ' (' + code + ')';
    return err.message || fallback || 'error desconocido';
  }

  function formatearFecha(valor) {
    if (!valor) return '—';
    var fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return textoSeguro(valor);
    return fecha.toLocaleString('es-AR');
  }

  function mostrarMensajeEnTabla(tabla, mensaje) {
    limpiarNodo(tabla);
    tabla.appendChild(crearElemento('p', 'empty', mensaje));
  }

  function claseEstadoPedido(estado) {
    var limpio = String(estado || '').toLowerCase();
    if (ESTADOS_PEDIDO.indexOf(String(estado || '')) === -1) return 'badge';
    return 'badge badge-' + limpio;
  }

  /* ------------------------------------------------------------------ login */
  function iniciarSesion(evento) {
    evento.preventDefault();
    var caja = $('#login-feedback');
    caja.className = 'form-feedback';
    caja.textContent = 'Ingresando…';

    consultar(
      MUTATION_LOGIN,
      {
        usuario: $('#login-usuario').value,
        contrasena: $('#login-password').value,
      },
      'Login'
    )
      .then(function (data) {
        usuario = data.login;
        caja.textContent = '';
        mostrarPanel();
      })
      .catch(function (err) {
        feedback(caja, 'No pudimos iniciar sesión: ' + mensajeErrorGraphQL(err), false);
      });
  }

  function cerrarSesion() {
    consultar(MUTATION_LOGOUT, {}, 'Logout')
      .then(function () {
        usuario = null;
        $('#vista-login').hidden = false;
        $('#vista-panel').hidden = true;
        $('#admin-user').textContent = '';
      })
      .catch(function (err) {
        alert('No se pudo cerrar sesión: ' + mensajeErrorGraphQL(err));
      });
  }

  function mostrarPanel() {
    $('#vista-login').hidden = true;
    $('#vista-panel').hidden = false;

    var userEl = $('#admin-user');
    limpiarNodo(userEl);
    userEl.appendChild(document.createTextNode('Sesión de '));
    userEl.appendChild(crearElemento('strong', null, usuario.usuario || ''));
    userEl.appendChild(document.createTextNode(' · rol: '));
    userEl.appendChild(crearElemento('strong', null, usuario.rol || ''));

    $('#panel-bienvenida').textContent = 'Hola, ' + (usuario.usuario || '');
    cargarTodo();
  }

  function cargarTodo() {
    cargarPedidos();
    cargarProductos();
    cargarUsuarios();
  }

  function renderKpis(contenedor, kpis) {
    limpiarNodo(contenedor);
    kpis.forEach(function (k) {
      var box = crearElemento('div', 'kpi');
      box.appendChild(crearElemento('div', 'kpi-label', k.label));
      box.appendChild(crearElemento('div', 'kpi-value', textoSeguro(k.value)));
      contenedor.appendChild(box);
    });
  }

  /* ------------------------------------------------------ resumen y reportes */
  function renderResumenDesdePedidos(pedidos) {
    var validos = pedidos.filter(function (p) { return p.estado !== 'CANCELADO'; });
    var facturado = 0;
    var porProducto = {};
    var porTipo = {};

    validos.forEach(function (p) {
      facturado += Number(p.total || 0);
      (p.items || []).forEach(function (item) {
        var cant = Number(item.cantidad || 0);
        var prod = item.producto || {};
        var nombre = prod.nombre || 'Producto';
        var tipo = prod.tipo || 'OTRO';
        porProducto[nombre] = (porProducto[nombre] || 0) + cant;
        porTipo[tipo] = (porTipo[tipo] || 0) + cant;
      });
    });

    var masVendidoNombre = null;
    var masVendidoUnidades = 0;
    Object.keys(porProducto).forEach(function (nombre) {
      if (porProducto[nombre] > masVendidoUnidades) {
        masVendidoNombre = nombre;
        masVendidoUnidades = porProducto[nombre];
      }
    });

    var ticketPromedio = validos.length > 0 ? Math.round(facturado / validos.length) : 0;
    var unidadesPorTipo = Object.keys(porTipo)
      .map(function (k) { return k + ': ' + porTipo[k]; })
      .join(' · ') || '—';

    renderKpis($('#kpis'), [
      { label: 'Facturación total', value: money(facturado) },
      { label: 'Pedidos registrados', value: validos.length },
      { label: 'Producto más vendido', value: masVendidoNombre || '—' },
      { label: 'Unidades por tipo', value: unidadesPorTipo },
    ]);

    renderKpis($('#kpis-reportes'), [
      { label: 'Facturación', value: money(facturado) },
      { label: 'Pedidos', value: validos.length },
      { label: 'Ticket promedio', value: money(ticketPromedio) },
      {
        label: 'Más vendido',
        value: masVendidoNombre ? masVendidoNombre + ' (' + masVendidoUnidades + ')' : '—',
      },
    ]);
  }

  function renderKpisVacios() {
    var vacios = [
      { label: 'Facturación total', value: '—' },
      { label: 'Pedidos registrados', value: '—' },
      { label: 'Producto más vendido', value: '—' },
      { label: 'Unidades por tipo', value: '—' },
    ];
    renderKpis($('#kpis'), vacios);
    renderKpis($('#kpis-reportes'), [
      { label: 'Facturación', value: '—' },
      { label: 'Pedidos', value: '—' },
      { label: 'Ticket promedio', value: '—' },
      { label: 'Más vendido', value: '—' },
    ]);
  }

  /* --------------------------------------------------------------- pedidos */
  function renderTablaPedidos(tabla, filas, conAcciones) {
    limpiarNodo(tabla);

    if (!filas || filas.length === 0) {
      tabla.appendChild(crearElemento('p', 'empty', 'No hay pedidos.'));
      return;
    }

    var thead = document.createElement('thead');
    var trHead = document.createElement('tr');
    ['#', 'Mesa', 'Estado', 'Total', 'Fecha'].forEach(function (col, idx) {
      trHead.appendChild(crearElemento('th', idx === 3 ? 'num' : null, col));
    });
    if (conAcciones) trHead.appendChild(crearElemento('th', null, 'Acciones'));
    thead.appendChild(trHead);

    var tbody = document.createElement('tbody');
    filas.forEach(function (p) {
      var tr = document.createElement('tr');
      tr.appendChild(crearElemento('td', null, p.id));
      tr.appendChild(crearElemento('td', null, p.mesa ? p.mesa.numero : '—'));

      var tdEstado = document.createElement('td');
      tdEstado.appendChild(crearElemento('span', claseEstadoPedido(p.estado), p.estado));
      tr.appendChild(tdEstado);

      tr.appendChild(crearElemento('td', 'num', money(p.total)));
      tr.appendChild(crearElemento('td', null, formatearFecha(p.creadoEn)));

      if (conAcciones) {
        var tdAcc = document.createElement('td');
        var sel = crearElemento('select', 'sel-estado');
        sel.setAttribute('data-pedido', String(p.id));
        ESTADOS_PEDIDO.forEach(function (e) {
          var opt = crearElemento('option', null, e);
          opt.value = e;
          if (e === p.estado) opt.selected = true;
          sel.appendChild(opt);
        });
        tdAcc.appendChild(sel);
        tr.appendChild(tdAcc);
      }

      tbody.appendChild(tr);
    });

    tabla.appendChild(thead);
    tabla.appendChild(tbody);
  }

  function cargarPedidos() {
    return consultar(QUERY_PEDIDOS, {}, 'Pedidos')
      .then(function (data) {
        var pedidos = (data && data.pedidos) || [];
        renderTablaPedidos($('#tabla-pedidos'), pedidos, true);
        renderTablaPedidos($('#tabla-ultimos'), pedidos.slice(0, 5), false);
        renderResumenDesdePedidos(pedidos);
      })
      .catch(function (err) {
        var msg = 'No se pudieron cargar los pedidos: ' + mensajeErrorGraphQL(err);
        mostrarMensajeEnTabla($('#tabla-pedidos'), msg);
        mostrarMensajeEnTabla($('#tabla-ultimos'), msg);
        renderKpisVacios();
      });
  }

  function cambiarEstado(evento) {
    var select = evento.target.closest('.sel-estado');
    if (!select) return;
    var id = select.getAttribute('data-pedido');

    consultar(
      MUTATION_CAMBIAR_ESTADO_PEDIDO,
      { id: String(id), estado: select.value },
      'CambiarEstadoPedido'
    )
      .catch(function (err) {
        alert('No se pudo cambiar el estado: ' + mensajeErrorGraphQL(err));
      })
      .finally(function () {
        cargarPedidos();
      });
  }

  /* ------------------------------------------------------------- productos */
  function cargarProductos() {
    return consultar(QUERY_PRODUCTOS, {}, 'Productos')
      .then(function (data) {
        var productos = (data && data.productos) || [];
        var tabla = $('#tabla-productos');
        limpiarNodo(tabla);

        if (productos.length === 0) {
          tabla.appendChild(crearElemento('p', 'empty', 'No hay productos cargados.'));
          return;
        }

        var thead = document.createElement('thead');
        var trHead = document.createElement('tr');
        ['#', 'Nombre', 'Tipo', 'Origen', 'Precio', 'Acciones'].forEach(function (col, idx) {
          trHead.appendChild(crearElemento('th', idx === 4 ? 'num' : null, col));
        });
        thead.appendChild(trHead);

        var tbody = document.createElement('tbody');
        productos.forEach(function (p) {
          var tr = document.createElement('tr');
          tr.appendChild(crearElemento('td', null, p.id));
          tr.appendChild(crearElemento('td', null, p.nombre));
          tr.appendChild(crearElemento('td', null, p.tipo));
          tr.appendChild(crearElemento('td', null, p.variedad ? p.variedad.nombre : '—'));
          tr.appendChild(crearElemento('td', 'num', money(p.precio)));
          tr.appendChild(crearElemento('td', 'muted small', 'Solo lectura'));
          tbody.appendChild(tr);
        });

        tabla.appendChild(thead);
        tabla.appendChild(tbody);
      })
      .catch(function (err) {
        mostrarMensajeEnTabla(
          $('#tabla-productos'),
          'No se pudo cargar el catálogo: ' + mensajeErrorGraphQL(err)
        );
      });
  }

  function guardarProducto(evento) {
    evento.preventDefault();
    feedback($('#producto-feedback'), MSG_NO_DISPONIBLE, false);
  }

  function limpiarFormularioProducto() {
    $('#form-producto').reset();
    $('#producto-id').value = '';
    $('#producto-feedback').textContent = '';
  }

  /* ---------------------------------------------------------------- upload */
  function subirArchivo(evento) {
    evento.preventDefault();
    feedback($('#upload-feedback'), MSG_NO_DISPONIBLE, false);
  }

  /* -------------------------------------------------------------- reportes */
  function consultarVentas() {
    var caja = $('#reporte-feedback');
    var filtro = String($('#reporte-variedad').value || '').trim().toLowerCase();
    var tabla = $('#tabla-ventas');

    caja.className = 'form-feedback';
    caja.textContent = 'Consultando…';

    return consultar(QUERY_REPORTE_ORIGEN, {}, 'ReportePorOrigen')
      .then(function (data) {
        var filas = ((data && data.reportePorOrigen) || []).filter(function (v) {
          if (!filtro) return true;
          return String(v.origen || '').toLowerCase().indexOf(filtro) !== -1;
        });

        limpiarNodo(tabla);
        if (filas.length === 0) {
          tabla.appendChild(crearElemento('p', 'empty', 'No hay ventas para ese origen.'));
          feedback(caja, 'Sin resultados.', true);
          return;
        }

        var thead = document.createElement('thead');
        var trHead = document.createElement('tr');
        ['Origen', 'Unidades', 'Facturado'].forEach(function (col, idx) {
          trHead.appendChild(crearElemento('th', idx >= 1 ? 'num' : null, col));
        });
        thead.appendChild(trHead);

        var tbody = document.createElement('tbody');
        filas.forEach(function (v) {
          var tr = document.createElement('tr');
          tr.appendChild(crearElemento('td', null, v.origen));
          tr.appendChild(crearElemento('td', 'num', v.unidades));
          tr.appendChild(crearElemento('td', 'num', money(v.facturado)));
          tbody.appendChild(tr);
        });

        tabla.appendChild(thead);
        tabla.appendChild(tbody);
        feedback(caja, 'Consulta realizada.', true);
      })
      .catch(function (err) {
        limpiarNodo(tabla);
        feedback(caja, 'Error: ' + mensajeErrorGraphQL(err), false);
      });
  }

  /* -------------------------------------------------------------- usuarios */
  function cargarUsuarios() {
    return consultar(QUERY_USUARIOS, {}, 'Usuarios')
      .then(function (data) {
        var usuarios = (data && data.usuarios) || [];
        var tabla = $('#tabla-usuarios');
        limpiarNodo(tabla);

        if (usuarios.length === 0) {
          tabla.appendChild(crearElemento('p', 'empty', 'No hay usuarios para mostrar.'));
          return;
        }

        var thead = document.createElement('thead');
        var trHead = document.createElement('tr');
        ['#', 'Usuario', 'Rol', 'Acciones'].forEach(function (col) {
          trHead.appendChild(crearElemento('th', null, col));
        });
        thead.appendChild(trHead);

        var tbody = document.createElement('tbody');
        usuarios.forEach(function (u) {
          var tr = document.createElement('tr');
          tr.appendChild(crearElemento('td', null, u.id));
          tr.appendChild(crearElemento('td', null, u.usuario));

          var tdRol = document.createElement('td');
          tdRol.appendChild(crearElemento('span', 'badge' + (u.rol === 'ADMIN' ? ' badge-admin' : ''), u.rol));
          tr.appendChild(tdRol);

          var tdAcc = document.createElement('td');
          var sel = crearElemento('select', 'sel-rol');
          sel.setAttribute('data-usuario', String(u.id));
          ROLES_USUARIO.forEach(function (r) {
            var opt = crearElemento('option', null, r);
            opt.value = r;
            if (r === u.rol) opt.selected = true;
            sel.appendChild(opt);
          });
          tdAcc.appendChild(sel);
          tr.appendChild(tdAcc);

          tbody.appendChild(tr);
        });

        tabla.appendChild(thead);
        tabla.appendChild(tbody);
      })
      .catch(function (err) {
        mostrarMensajeEnTabla(
          $('#tabla-usuarios'),
          'No se pudieron cargar los usuarios: ' + mensajeErrorGraphQL(err)
        );
      });
  }

  function cambiarRol(evento) {
    var select = evento.target.closest('.sel-rol');
    if (!select) return;
    var id = select.getAttribute('data-usuario');

    consultar(
      MUTATION_CAMBIAR_ROL,
      { usuarioId: String(id), rol: select.value },
      'CambiarRol'
    )
      .catch(function (err) {
        alert('No se pudo actualizar: ' + mensajeErrorGraphQL(err));
      })
      .finally(function () {
        cargarUsuarios();
      });
  }

  function cambiarPassword(evento) {
    evento.preventDefault();
    feedback($('#password-feedback'), MSG_NO_DISPONIBLE, false);
  }

  /* ----------------------------------------------------------- herramientas */
  function probarConexion(evento) {
    evento.preventDefault();
    var salida = $('#salida-conexion');
    var host = String($('#conexion-host').value || '').trim();

    if (!host) {
      salida.textContent = 'Ingresá un host antes de probar la conexión.';
      return;
    }

    salida.textContent = 'Probando…';

    consultar(MUTATION_PROBAR_CONEXION, { host: host }, 'ProbarConexion')
      .then(function (data) {
        salida.textContent = data && data.probarConexion
          ? 'Conexión exitosa con ' + host + '.'
          : 'No se pudo establecer conexión con ' + host + '.';
      })
      .catch(function (err) {
        salida.textContent = 'Error: ' + mensajeErrorGraphQL(err);
      });
  }

  function verDiagnostico() {
    $('#salida-diagnostico').textContent = MSG_NO_DISPONIBLE;
  }

  /* ------------------------------------------------------------------ tabs */
  function activarTab(evento) {
    var tab = evento.target.closest('.tab');
    if (!tab) return;
    var vista = tab.getAttribute('data-vista');
    $$('.tab').forEach(function (t) { t.classList.remove('is-active'); });
    tab.classList.add('is-active');
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-panel') === vista);
    });
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    var params = new URLSearchParams(window.location.search);
    var objetivo = params.get('vista');
    if (objetivo) {
      $('#panel-bienvenida').textContent = 'Panel ' + objetivo.slice(0, 60);
    }

    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#btn-logout').addEventListener('click', cerrarSesion);
    $('#btn-refrescar').addEventListener('click', cargarTodo);
    $('#tabs').addEventListener('click', activarTab);
    $('#tabla-pedidos').addEventListener('change', cambiarEstado);
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener('submit', subirArchivo);
    $('#form-password').addEventListener('submit', cambiarPassword);
    $('#btn-reporte-variedad').addEventListener('click', consultarVentas);
    $('#tabla-usuarios').addEventListener('change', cambiarRol);
    $('#form-conexion').addEventListener('submit', probarConexion);
    $('#btn-diagnostico').addEventListener('click', verDiagnostico);

    consultar(QUERY_YO, {}, 'Yo')
      .then(function (data) {
        if (data && data.yo) {
          usuario = data.yo;
          mostrarPanel();
        }
      })
      .catch(function () { /* sin sesión iniciada */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();