import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { crearApp } from '../src/app';

const LOGIN_MUTATION = `
  mutation Login($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) {
      id
      usuario
      rol
    }
  }
`;

describe('Seguridad · Login', () => {
  it('los mensajes de login son genéricos (sin enumeración de usuarios)', async () => {
    const app = await crearApp();

    const inexistente = await request(app)
      .post('/graphql')
      .send({
        query: LOGIN_MUTATION,
        variables: { usuario: 'usuario-que-no-existe-xyz', contrasena: 'x' },
      });
    const contrasenaIncorrecta = await request(app)
      .post('/graphql')
      .send({
        query: LOGIN_MUTATION,
        variables: { usuario: 'admin', contrasena: 'contraseña-equivocada' },
      });

    expect(inexistente.body.errors?.[0]?.message).toBeDefined();
    expect(inexistente.body.errors?.[0]?.message).toBe(
      contrasenaIncorrecta.body.errors?.[0]?.message,
    );
  });

  it('el login NO acepta el bypass con payload SQL', async () => {
    const app = await crearApp();

    const res = await request(app)
      .post('/graphql')
      .send({
        query: LOGIN_MUTATION,
        variables: { usuario: "' OR 1=1 --", contrasena: 'cualquiera' },
      });

    expect(res.body.data).toBeNull();
    expect(res.body.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');

    const yo = await request(app)
      .post('/graphql')
      .send({ query: 'query { yo { id } }' });
    expect(yo.body.data?.yo).toBeNull();
  });

  it('el login NO acepta el payload que comenta la contraseña', async () => {
    const app = await crearApp();

    const res = await request(app)
      .post('/graphql')
      .send({
        query: LOGIN_MUTATION,
        variables: { usuario: "admin'--", contrasena: 'cualquiera' },
      });

    expect(res.body.data).toBeNull();
    expect(res.body.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
  });
});