'use client';

import { AreaError } from '@/components/app/area-error';

export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <AreaError digest={error.digest} retry={retry} />;
}
