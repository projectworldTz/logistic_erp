import type { ReactNode } from 'react';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PeopleIcon from '@mui/icons-material/People';
import RequestQuoteIcon from '@mui/icons-material/RequestQuote';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import TimerIcon from '@mui/icons-material/Timer';
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom';
import DescriptionIcon from '@mui/icons-material/Description';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CurrencyExchangeIcon from '@mui/icons-material/CurrencyExchange';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import SummarizeIcon from '@mui/icons-material/Summarize';
import HistoryIcon from '@mui/icons-material/History';
import BusinessIcon from '@mui/icons-material/Business';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import BackupIcon from '@mui/icons-material/Backup';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';

export interface NavItem {
  labelKey: string;
  path: string;
  enabled: boolean;
  icon: ReactNode;
  /** Required permission to show this nav item. Omit if every tenant user should see it. */
  permission?: string;
}

export interface NavGroup {
  /** Omit for a top-level, ungrouped item (e.g. Dashboard) — no collapsible header. */
  labelKey?: string;
  icon?: ReactNode;
  items: NavItem[];
}

const iconProps = { fontSize: 'small' } as const;

/**
 * The product is scoped to clearing & forwarding. Each group is a task the
 * user does; keep this list short — anything not used day-to-day doesn't belong here.
 */
export const TENANT_NAV_GROUPS: NavGroup[] = [
  {
    items: [{ labelKey: 'dashboard', path: '/app/dashboard', enabled: true, icon: <DashboardIcon {...iconProps} /> }],
  },
  {
    labelKey: 'groups.operations',
    icon: <DashboardRoundedIcon {...iconProps} />,
    items: [
      { labelKey: 'shipments', path: '/app/shipments', enabled: true, permission: 'shipments.items.view', icon: <LocalShippingIcon {...iconProps} /> },
      { labelKey: 'clearing', path: '/app/clearing', enabled: true, permission: 'clearing.files.view', icon: <FactCheckIcon {...iconProps} /> },
      { labelKey: 'freight', path: '/app/freight', enabled: true, permission: 'freight.bookings.view', icon: <FlightTakeoffIcon {...iconProps} /> },
      { labelKey: 'containers', path: '/app/containers', enabled: true, permission: 'containers.items.view', icon: <Inventory2Icon {...iconProps} /> },
      { labelKey: 'documents', path: '/app/documents', enabled: true, permission: 'documents.files.view', icon: <DescriptionIcon {...iconProps} /> },
    ],
  },
  {
    labelKey: 'groups.customers',
    icon: <PeopleIcon {...iconProps} />,
    items: [
      { labelKey: 'customers', path: '/app/crm/customers', enabled: true, permission: 'crm.customers.view', icon: <PeopleIcon {...iconProps} /> },
      { labelKey: 'quotations', path: '/app/quotations', enabled: true, permission: 'quotations.items.view', icon: <RequestQuoteIcon {...iconProps} /> },
    ],
  },
  {
    labelKey: 'groups.billing',
    icon: <ReceiptLongIcon {...iconProps} />,
    items: [
      { labelKey: 'finance', path: '/app/finance', enabled: true, permission: 'finance.invoices.view', icon: <ReceiptLongIcon {...iconProps} /> },
      { labelKey: 'demurrage', path: '/app/demurrage', enabled: true, permission: 'demurrage.charges.view', icon: <TimerIcon {...iconProps} /> },
      { labelKey: 'detention', path: '/app/detention', enabled: true, permission: 'detention.charges.view', icon: <HourglassBottomIcon {...iconProps} /> },
      { labelKey: 'exchangeRates', path: '/app/exchange-rates', enabled: true, permission: 'finance.exchange_rates.view', icon: <CurrencyExchangeIcon {...iconProps} /> },
      { labelKey: 'reports', path: '/app/reports', enabled: true, permission: 'reports.view', icon: <SummarizeIcon {...iconProps} /> },
    ],
  },
  {
    labelKey: 'groups.administration',
    icon: <BusinessIcon {...iconProps} />,
    items: [
      { labelKey: 'users', path: '/app/users', enabled: true, permission: 'core.users.view', icon: <ManageAccountsIcon {...iconProps} /> },
      { labelKey: 'companySettings', path: '/app/settings', enabled: true, permission: 'core.company.view', icon: <BusinessIcon {...iconProps} /> },
      { labelKey: 'auditLog', path: '/app/audit-log', enabled: true, permission: 'core.audit.view', icon: <HistoryIcon {...iconProps} /> },
      { labelKey: 'subscriptionBilling', path: '/app/subscription', enabled: true, permission: 'core.company.view', icon: <CreditCardIcon {...iconProps} /> },
      { labelKey: 'backupRestore', path: '/app/backup', enabled: true, permission: 'core.backup.manage', icon: <BackupIcon {...iconProps} /> },
    ],
  },
];
