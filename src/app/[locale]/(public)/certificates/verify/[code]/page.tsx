import { getLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { redirect } from '@/i18n/navigation';

type Params = Promise<{ code: string }>;

/**
 * The API prints `<portal>/certificates/verify/<code>` on certificates and in
 * their QR codes; the verification page lives at /verify/<code>.
 */
async function Forward({ params }: { params: Params }) {
  const { code } = await params;
  return redirect({ href: `/verify/${encodeURIComponent(code)}`, locale: await getLocale() });
}

export default function CertificateVerifyRedirect({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <Forward params={params} />
    </Suspense>
  );
}
