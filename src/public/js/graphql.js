export class GraphQLError extends Error {
  constructor(message, code = 'INTERNAL_SERVER_ERROR', errors = []) {
    super(message);
    this.name = 'GraphQLError';
    this.code = code;
    this.errors = errors;
  }
}

export async function consultar(operacion, variables = {}, operationName) {
  const body = { query: operacion, variables };
  if (operationName) {
    body.operationName = operationName;
  }

  let res;
  try {
    res = await fetch('/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    });
  } catch {
    throw new GraphQLError('Error de red', 'NETWORK_ERROR');
  }

  let dataJson;
  try {
    dataJson = await res.json();
  } catch {
    throw new GraphQLError('JSON inválido', 'INTERNAL_SERVER_ERROR');
  }

  if (Array.isArray(dataJson.errors) && dataJson.errors.length > 0) {
    const err = dataJson.errors[0];
    throw new GraphQLError(
      err.message || 'Error GraphQL',
      err.extensions?.code || 'INTERNAL_SERVER_ERROR',
      dataJson.errors
    );
  }

  if (!res.ok) {
    throw new GraphQLError('Error HTTP', 'INTERNAL_SERVER_ERROR');
  }

  return dataJson.data;
}