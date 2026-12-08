'use client';

import { RefreshCwIcon } from 'lucide-react';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { recomputeQualityAction } from '@/app/[locale]/admin/reports/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';

/** Recomputes the stored quality score now. Labels come from the server page. */
export function RecomputeQualityButton({
  teacherId,
  label,
  done,
}: {
  teacherId: string;
  label: string;
  done: string;
}) {
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await recomputeQualityAction({ teacherId });
          if (!result.ok) {
            toast.error(problem(result.error));
            return;
          }
          toast.success(done);
        })
      }
    >
      <RefreshCwIcon
        aria-hidden="true"
        className={pending ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'}
      />
      {label}
    </Button>
  );
}
