import { tanganiOngkir, type KonteksFungsi } from '../../src/server/ongkir-server';

/**
 * GET atau POST /api/ongkir
 *
 * Fungsi Cloudflare Pages. Logikanya ada di `src/server/ongkir-server.ts`
 * supaya `npm run dev` memakai implementasi yang sama lewat middleware Vite.
 */
export async function onRequest(ctx: KonteksFungsi): Promise<Response> {
  return tanganiOngkir(ctx);
}
