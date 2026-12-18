import { productoResolvers } from './producto.resolver';
import { pedidoResolvers } from './pedido.resolver';
import { usuarioYAdminResolvers } from './usuario-y-admin.resolver';

const baseResolvers = {
  Query: {
  },
};

export const resolvers = [
  baseResolvers,
  productoResolvers,
  pedidoResolvers,
  usuarioYAdminResolvers,
];

export default resolvers;