import 'server-only';
import { unstable_rethrow } from 'next/navigation';

/**
 * Runs one read for a workspace panel. A failure leaves that panel empty
 * instead of failing the whole page; navigation errors still propagate.
 */
export async function optional<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
