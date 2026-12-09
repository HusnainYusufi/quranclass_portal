import {
  AwardIcon,
  BadgeCheckIcon,
  BanknoteIcon,
  BellIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartColumnIcon,
  ClipboardListIcon,
  EyeIcon,
  LayoutTemplateIcon,
  LifeBuoyIcon,
  MicIcon,
  PlugIcon,
  ScrollTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SignatureIcon,
  StarIcon,
  TagIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from 'lucide-react';
import type { AdminIcon as AdminIconName } from '@/lib/auth/permissions';

const ICONS: Record<AdminIconName, LucideIcon> = {
  clipboard: ClipboardListIcon,
  mic: MicIcon,
  badge: BadgeCheckIcon,
  users: UsersIcon,
  calendar: CalendarDaysIcon,
  wallet: WalletIcon,
  banknote: BanknoteIcon,
  eye: EyeIcon,
  book: BookOpenIcon,
  award: AwardIcon,
  lifebuoy: LifeBuoyIcon,
  layout: LayoutTemplateIcon,
  shield: ShieldCheckIcon,
  settings: SettingsIcon,
  scroll: ScrollTextIcon,
  chart: ChartColumnIcon,
  tag: TagIcon,
  star: StarIcon,
  bell: BellIcon,
  signature: SignatureIcon,
  plug: PlugIcon,
};

export function AdminIcon({ name, className }: { name: AdminIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" className={className} />;
}
