import { notFound } from 'next/navigation';

/** Catches unmatched paths under a locale, so they get the localized 404. */
export default function CatchAll(): never {
  notFound();
}
