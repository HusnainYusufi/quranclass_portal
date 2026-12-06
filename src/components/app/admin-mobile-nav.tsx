'use client';

import { ChevronUpIcon, LayoutDashboardIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Link } from '@/i18n/navigation';

interface AdminMobileNavProps {
  label: string;
  dashboard: string;
  links: { href: string; label: string }[];
}

/** Admin modules on small screens: one menu in the bottom bar, in thumb reach. */
export function AdminMobileNav({ label, dashboard, links }: AdminMobileNavProps) {
  return (
    <div className="flex h-14 items-center gap-sm px-md">
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-1.5 text-body-sm text-ink-2"
      >
        <LayoutDashboardIcon aria-hidden="true" className="size-4" />
        {dashboard}
      </Link>
      {links.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="ms-auto">
              {label}
              <ChevronUpIcon aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="end"
            className="max-h-[60svh] min-w-56 overflow-y-auto"
          >
            <DropdownMenuItem asChild className="min-h-11">
              <Link href="/admin">{dashboard}</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {links.map((link) => (
              <DropdownMenuItem key={link.href} asChild className="min-h-11">
                <Link href={link.href}>{link.label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
