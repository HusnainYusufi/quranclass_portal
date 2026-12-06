import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth/options';

type RouteContext = { params: Promise<{ nextauth: string[] }> };

async function handler(request: Request, context: RouteContext) {
  // Options are built per request so `next build` does not need secrets.
  return NextAuth(authOptions())(request, { params: await context.params });
}

export { handler as GET, handler as POST };
