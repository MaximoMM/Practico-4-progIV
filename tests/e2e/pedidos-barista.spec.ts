import { test, expect, type Page } from '@playwright/test';
import { resetYSeedBaseDeDatos } from './helpers/db-reset';

interface CredencialesLogin {
  usuario: string;
  contrasena: string;
}

const CREDENCIALES_CLIENTE: CredencialesLogin = {
  usuario: process.env.E2E_CLIENTE_USUARIO || 'cliente',
  contrasena: process.env.E2E_CLIENTE_CONTRASENA || 'cliente',
};

const CREDENCIALES_BARISTA: CredencialesLogin = {
  usuario: process.env.E2E_BARISTA_USUARIO || 'barista',
  contrasena: process.env.E2E_BARISTA_CONTRASENA || 'cafe123',
};

const LOGIN_MUTATION = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) {
      id
      usuario
      rol
    }
  }
`;

const YO_QUERY = `
  query Yo {
    yo {
      id
      usuario
      rol
    }
  }
`;

async function loginViaGraphql(
  page: Page,
  credenciales: CredencialesLogin,
): Promise<void> {
  const baseURL = test.info().project.use.baseURL || 'http://127.0.0.1:3000';

  const res = await page.request.post('/graphql', {
    headers: {
      'content-type': 'application/json',
      origin: baseURL,
      'x-apollo-operation-name': 'Login',
    },
    data: {
      operationName: 'Login',
      query: LOGIN_MUTATION,
      variables: credenciales,
    },
  });

  const rawBody = await res.text();
  expect(res.ok(), `GraphQL HTTP ${res.status()}: ${rawBody}`).toBeTruthy();

  const body = JSON.parse(rawBody) as {
    data?: { login?: { id: string; usuario: string; rol: string } };
    errors?: Array<{ message: string; extensions?: { code?: string } }>;
  };

  expect(body.errors, `GraphQL errors: ${JSON.stringify(body.errors)}`).toBeUndefined();
  expect(body.data?.login?.usuario).toBe(credenciales.usuario);

  const yoRes = await page.request.post('/graphql', {
    headers: {
      'content-type': 'application/json',
      origin: baseURL,
      'x-apollo-operation-name': 'Yo',
    },
    data: {
      operationName: 'Yo',
      query: YO_QUERY,
    },
  });
  const yoBody = (await yoRes.json()) as { data?: { yo?: { usuario: string } | null } };
  expect(yoBody.data?.yo?.usuario).toBe(credenciales.usuario);
}

async function crearPedidoComoCliente(
  page: Page,
  credenciales: CredencialesLogin,
  indiceProducto: number,
): Promise<void> {
  await page.goto('/');
  await loginViaGraphql(page, credenciales);
  await page.reload();

  const botonesAgregar = page.getByRole('button', { name: /agregar/i });
  await botonesAgregar.nth(indiceProducto).click();

  const campoMesa = page.locator('#pedido-mesa');
  if (await campoMesa.count()) {
    await campoMesa.fill(String(indiceProducto + 1));
  }

  await page.getByRole('button', { name: /enviar pedido|confirmar pedido/i }).click();

  const feedback = page.locator('#pedido-feedback');
  await expect(feedback).toBeVisible();
  await expect(feedback).not.toContainText(/no pudimos enviar el pedido/i);
  await expect(feedback).toContainText(
    /pedido.*(enviado|recibido)|en preparación|pendiente/i,
  );
}

test.describe('Recorridos E2E (GraphQL) — Pedido de cliente y cola de barra', () => {
  test.beforeEach(async () => {
    await resetYSeedBaseDeDatos();
  });

  test('Recorrido 1: cliente arma y envía un pedido; barista lo ve en barra.html y lo pasa a LISTO', async ({
    page,
    browser,
  }) => {
    await crearPedidoComoCliente(page, CREDENCIALES_CLIENTE, 0);

    const contextoBarista = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
    });

    try {
      const paginaBarista = await contextoBarista.newPage();

      await paginaBarista.goto('/');
      await loginViaGraphql(paginaBarista, CREDENCIALES_BARISTA);
      await paginaBarista.goto('/barra.html');

      const pendientes = paginaBarista.locator('#lista-pendientes');
      const preparacion = paginaBarista.locator('#lista-preparacion');

      const tarjetaPendiente = pendientes.locator('article').first();
      await expect(tarjetaPendiente).toBeVisible();

      const tituloPedido = ((await tarjetaPendiente.locator('h3').textContent()) || '').trim();

      await tarjetaPendiente
        .getByRole('button', { name: /preparación|avanzar/i })
        .click();
      await expect(paginaBarista.locator('#mensaje-error')).toBeHidden();

      const tarjetaEnPreparacion = tituloPedido
        ? preparacion.locator('article', { hasText: tituloPedido })
        : preparacion.locator('article').first();
      await expect(tarjetaEnPreparacion).toBeVisible();

      await tarjetaEnPreparacion
        .getByRole('button', { name: /listo|marcar como listo/i })
        .click();
      await expect(paginaBarista.locator('#mensaje-error')).toBeHidden();

      await paginaBarista.reload();
      await expect(pendientes.locator('h2, p, article').first()).toBeVisible();
      if (tituloPedido) {
        await expect(pendientes.locator('article', { hasText: tituloPedido })).toHaveCount(0);
        await expect(preparacion.locator('article', { hasText: tituloPedido })).toHaveCount(0);
      }
    } finally {
      await contextoBarista.close();
    }
  });

  test('Recorrido 2: dos pedidos en cola se actualizan de forma independiente', async ({
    page,
    browser,
  }) => {
    const contextoBarista = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
    });
    const contextoCliente2 = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
    });

    try {
      const paginaBarista = await contextoBarista.newPage();
      await paginaBarista.goto('/');
      await loginViaGraphql(paginaBarista, CREDENCIALES_BARISTA);
      await paginaBarista.goto('/barra.html');

      const pendientes = paginaBarista.locator('#lista-pendientes > article');
      const basePendientes = await pendientes.count();

      await crearPedidoComoCliente(page, CREDENCIALES_CLIENTE, 0);

      const paginaCliente2 = await contextoCliente2.newPage();
      await crearPedidoComoCliente(paginaCliente2, CREDENCIALES_CLIENTE, 1);

      await paginaBarista.reload();
      await expect(pendientes).toHaveCount(basePendientes + 2);

      await pendientes
        .first()
        .getByRole('button', { name: /preparación|listo|avanzar/i })
        .click();
      await expect(paginaBarista.locator('#mensaje-error')).toBeHidden();

      await expect(pendientes).toHaveCount(basePendientes + 1);
    } finally {
      await contextoCliente2.close();
      await contextoBarista.close();
    }
  });
});