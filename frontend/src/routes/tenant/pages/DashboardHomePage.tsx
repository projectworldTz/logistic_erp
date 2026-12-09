import { Box, Button, Card, CardContent, Chip, Grid, Stack, Typography } from '@mui/material';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import ReportProblemRoundedIcon from '@mui/icons-material/ReportProblemRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { BarChart } from '@mui/x-charts/BarChart';
import { PieChart } from '@mui/x-charts/PieChart';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import { fetchAnalyticsOverview } from '../../../api/endpoints/analytics';
import { fetchCompany, fetchDashboardSummary } from '../../../api/endpoints/dashboard';
import { fetchInvoices } from '../../../api/endpoints/finance';
import { fetchReportsOverview } from '../../../api/endpoints/reports';
import { fetchShipments } from '../../../api/endpoints/shipments';
import { EmptyState } from '../../../components/common/EmptyState';
import { KpiCard } from '../../../components/common/KpiCard';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusChip } from '../../../components/common/StatusChip';
import { useAuthStore } from '../../../hooks/useAuth';
import { formatCurrency } from '../../../utils/currency';
import type { Shipment } from '../../../types';

const ACCENT = '#2563eb';
const SLATE = '#64748b';
const GREEN = '#16a34a';
const AMBER = '#d97706';
const RED = '#dc2626';
const INDIGO = '#4f46e5';

const STATUS_COLORS: Record<string, string> = {
  booked: SLATE,
  in_transit: ACCENT,
  arrived: INDIGO,
  cleared: AMBER,
  delivered: GREEN,
  cancelled: RED,
};

const DAY_MS = 86400000;

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  return Math.round((new Date(iso).getTime() - Date.now()) / DAY_MS);
}

function Panel({ title, action, children, sx }: { title: string; action?: React.ReactNode; children: React.ReactNode; sx?: object }) {
  return (
    <Card variant="outlined" sx={{ height: '100%', ...sx }}>
      <CardContent sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography fontWeight={650} fontSize="0.9375rem">
            {title}
          </Typography>
          {action}
        </Stack>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>{children}</Box>
      </CardContent>
    </Card>
  );
}

export function DashboardHomePage() {
  const { t } = useTranslation('dashboard');
  const { t: ts } = useTranslation('shipments');
  const { t: tf } = useTranslation('finance');
  const user = useAuthStore((s) => s.user);
  const permissions = user?.permissions ?? [];
  const can = (permission: string) => permissions.includes(permission);
  const canViewReports = can('reports.view');
  const canViewAnalytics = can('analytics.view');
  const canViewShipments = can('shipments.items.view');
  const canViewInvoices = can('finance.invoices.view');

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['tenant', 'dashboard-summary'],
    queryFn: fetchDashboardSummary,
  });
  const { data: company } = useQuery({ queryKey: ['tenant', 'company'], queryFn: fetchCompany });
  const { data: reports, isLoading: reportsLoading } = useQuery({
    queryKey: ['reports', 'overview'],
    queryFn: () => fetchReportsOverview(),
    enabled: canViewReports,
  });
  const { data: analytics } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => fetchAnalyticsOverview(),
    enabled: canViewAnalytics,
  });
  const { data: shipments } = useQuery({
    queryKey: ['shipments', 'items'],
    queryFn: () => fetchShipments(),
    enabled: canViewShipments,
  });
  const { data: invoices } = useQuery({
    queryKey: ['finance', 'invoices'],
    queryFn: () => fetchInvoices(),
    enabled: canViewInvoices,
  });

  const currency = company?.currency;
  const widgets = summary?.widgets;
  const byStatus = reports?.shipments.by_status ?? {};
  const totalShipments = reports?.shipments.total;
  const inTransit = byStatus.in_transit ?? 0;
  const completed = (byStatus.delivered ?? 0) + (byStatus.cleared ?? 0);
  const pendingCustoms = widgets?.pending_customs ?? reports?.clearing.by_status?.pending;

  const shipmentRows = shipments?.data ?? [];
  const upcomingArrivals = shipmentRows
    .filter((s) => s.status !== 'delivered' && s.status !== 'cancelled' && s.eta && (daysUntil(s.eta) ?? -1) >= 0)
    .sort((a, b) => (a.eta! < b.eta! ? -1 : 1))
    .slice(0, 5);
  const atRisk = shipmentRows.filter((s) => s.is_at_risk).slice(0, 5);
  const recentShipments = shipmentRows.slice(0, 6);
  const recentInvoices = (invoices?.data ?? []).slice(0, 5);

  const volumeEntries = Object.entries(analytics?.trends.shipment_volume_by_month ?? {});
  const revenueEntries = Object.entries(analytics?.financial.revenue_by_month ?? {});
  const statusEntries = Object.entries(byStatus).filter(([, count]) => count > 0);

  const greeting = user?.name ? `Welcome back, ${user.name.split(' ')[0]}` : t('title', 'Dashboard');

  return (
    <Box>
      <PageHeader
        title={greeting}
        subtitle={company?.name ? `${company.name} · operational overview` : 'Operational overview'}
        actions={
          can('shipments.items.manage') ? (
            <Button component={RouterLink} to="/app/shipments" variant="contained" endIcon={<ArrowForwardRoundedIcon />}>
              Shipments
            </Button>
          ) : undefined
        }
      />

      {/* KPI row: every value is read from the API, nothing is estimated. */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {canViewReports && (
          <>
            <Grid size={{ xs: 12, sm: 6, xl: 4 }}>
              <KpiCard label="Total shipments" value={totalShipments} loading={reportsLoading} icon={<LocalShippingRoundedIcon fontSize="small" />} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, xl: 4 }}>
              <KpiCard label="In transit" value={inTransit} loading={reportsLoading} color={ACCENT} icon={<TrendingUpRoundedIcon fontSize="small" />} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, xl: 4 }}>
              <KpiCard label="Completed" value={completed} loading={reportsLoading} color={GREEN} icon={<CheckCircleRoundedIcon fontSize="small" />} hint="Cleared or delivered" />
            </Grid>
          </>
        )}
        <Grid size={{ xs: 12, sm: 6, xl: 4 }}>
          <KpiCard label="Pending customs clearance" value={pendingCustoms} loading={summaryLoading} color={AMBER} icon={<FactCheckRoundedIcon fontSize="small" />} />
        </Grid>
        {canViewReports && (
          <Grid size={{ xs: 12, sm: 6, xl: 4 }}>
            <KpiCard
              label="Outstanding payments"
              value={reports ? formatCurrency(reports.finance.outstanding_amount, currency) : undefined}
              loading={reportsLoading}
              color={RED}
              icon={<AccountBalanceWalletRoundedIcon fontSize="small" />}
              hint={reports ? `${widgets?.outstanding_invoices ?? 0} unpaid invoices` : undefined}
            />
          </Grid>
        )}
        {widgets?.revenue !== undefined && (
          <Grid size={{ xs: 12, sm: 6, xl: 4 }}>
            <KpiCard
              label="Revenue"
              value={formatCurrency(widgets.revenue ?? 0, currency)}
              color={GREEN}
              icon={<TrendingUpRoundedIcon fontSize="small" />}
              hint={reports ? `${formatCurrency(reports.finance.paid_amount, currency)} collected` : undefined}
            />
          </Grid>
        )}
      </Grid>

      {/* Revenue and status mix */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {canViewAnalytics && revenueEntries.length > 0 && (
          <Grid size={{ xs: 12, lg: 8 }}>
            <Panel title="Revenue overview">
              <BarChart
                height={260}
                xAxis={[{ scaleType: 'band', data: revenueEntries.map(([month]) => month) }]}
                series={[
                  {
                    data: revenueEntries.map(([, value]) => value),
                    label: 'Revenue',
                    color: ACCENT,
                    valueFormatter: (value) => formatCurrency(value ?? 0, currency),
                  },
                ]}
                hideLegend
              />
            </Panel>
          </Grid>
        )}
        {statusEntries.length > 0 && (
          <Grid size={{ xs: 12, lg: canViewAnalytics && revenueEntries.length > 0 ? 4 : 12 }}>
            <Panel title="Shipment status">
              <Stack direction={{ xs: 'column', sm: 'row', lg: 'column' }} spacing={2} alignItems="center">
                <PieChart
                  height={220}
                  width={220}
                  series={[
                    {
                      data: statusEntries.map(([status, count]) => ({
                        id: status,
                        value: count,
                        label: ts(`statuses.${status}`, status.replace(/_/g, ' ')),
                        color: STATUS_COLORS[status] ?? SLATE,
                      })),
                      innerRadius: 60,
                      paddingAngle: 2,
                      cornerRadius: 4,
                    },
                  ]}
                  hideLegend
                />
                <Stack spacing={1} sx={{ width: '100%' }}>
                  {statusEntries.map(([status, count]) => (
                    <Stack key={status} direction="row" alignItems="center" justifyContent="space-between">
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: STATUS_COLORS[status] ?? SLATE }} />
                        <Typography variant="body2" color="text.secondary">
                          {ts(`statuses.${status}`, status.replace(/_/g, ' '))}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" fontWeight={600}>
                        {count}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Stack>
            </Panel>
          </Grid>
        )}
      </Grid>

      {/* Volume and arrivals */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {canViewAnalytics && volumeEntries.length > 0 && (
          <Grid size={{ xs: 12, lg: 7 }}>
            <Panel title="Import vs export volume">
              <BarChart
                height={260}
                xAxis={[{ scaleType: 'band', data: volumeEntries.map(([month]) => month) }]}
                series={[
                  { data: volumeEntries.map(([, v]) => v.import), label: 'Import', color: ACCENT, stack: 'total' },
                  { data: volumeEntries.map(([, v]) => v.export), label: 'Export', color: '#06b6d4', stack: 'total' },
                ]}
              />
            </Panel>
          </Grid>
        )}
        {canViewShipments && (
          <Grid size={{ xs: 12, lg: canViewAnalytics && volumeEntries.length > 0 ? 5 : 12 }}>
            <Panel
              title="Upcoming arrivals"
              action={
                <Button size="small" component={RouterLink} to="/app/shipments">
                  View all
                </Button>
              }
            >
              {upcomingArrivals.length === 0 ? (
                <EmptyState title="No arrivals scheduled" description="Shipments with an ETA in the future will appear here." />
              ) : (
                <Stack divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />} spacing={0}>
                  {upcomingArrivals.map((s: Shipment) => {
                    const days = daysUntil(s.eta);
                    return (
                      <Stack key={s.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1.25 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography component={RouterLink} to={`/app/shipments/${s.id}`} fontWeight={600} fontSize="0.875rem" sx={{ color: 'text.primary', textDecoration: 'none', '&:hover': { color: 'primary.main' } }}>
                            {s.shipment_number ?? '—'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" display="block" noWrap>
                            {s.customer?.company_name ?? '—'} · {s.origin_port ?? '—'} → {s.destination_port ?? '—'}
                          </Typography>
                        </Box>
                        <Chip size="small" variant="outlined" label={days === 0 ? 'Today' : `in ${days} day${days === 1 ? '' : 's'}`} sx={{ fontWeight: 600, flexShrink: 0 }} />
                      </Stack>
                    );
                  })}
                </Stack>
              )}
            </Panel>
          </Grid>
        )}
      </Grid>

      {/* Recent activity */}
      <Grid container spacing={2}>
        {canViewShipments && (
          <Grid size={{ xs: 12, lg: 8 }}>
            <Panel
              title="Recent shipments"
              action={
                <Button size="small" component={RouterLink} to="/app/shipments">
                  View all
                </Button>
              }
            >
              {recentShipments.length === 0 ? (
                <EmptyState title="No shipments yet" description="Shipments you create will show up here." />
              ) : (
                <Stack spacing={0} divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />}>
                  {recentShipments.map((s: Shipment) => (
                    <Stack key={s.id} direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ py: 1.25 }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography component={RouterLink} to={`/app/shipments/${s.id}`} fontWeight={600} fontSize="0.875rem" sx={{ color: 'text.primary', textDecoration: 'none', '&:hover': { color: 'primary.main' } }}>
                          {s.shipment_number ?? '—'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block" noWrap>
                          {s.customer?.company_name ?? '—'} · {ts(`direction.${s.direction}`, s.direction)} · {ts(`mode.${s.mode}`, s.mode)}
                        </Typography>
                      </Box>
                      <StatusChip status={s.status} label={ts(`statuses.${s.status}`, s.status)} />
                    </Stack>
                  ))}
                </Stack>
              )}
            </Panel>
          </Grid>
        )}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2}>
            {canViewShipments && atRisk.length > 0 && (
              <Panel title="Needs attention">
                <Stack spacing={1.25}>
                  {atRisk.map((s: Shipment) => (
                    <Stack key={s.id} direction="row" alignItems="center" spacing={1.25}>
                      <ReportProblemRoundedIcon fontSize="small" sx={{ color: RED }} />
                      <Typography variant="body2" noWrap>
                        <Box component={RouterLink} to={`/app/shipments/${s.id}`} sx={{ fontWeight: 600, color: 'text.primary', textDecoration: 'none', '&:hover': { color: 'primary.main' } }}>
                          {s.shipment_number}
                        </Box>{' '}
                        <Box component="span" sx={{ color: 'text.secondary' }}>
                          at risk
                        </Box>
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Panel>
            )}
            {canViewInvoices && (
              <Panel
                title="Recent financial activity"
                action={
                  <Button size="small" component={RouterLink} to="/app/finance">
                    View all
                  </Button>
                }
              >
                {recentInvoices.length === 0 ? (
                  <EmptyState title="No invoices yet" description="Invoices you raise will appear here." />
                ) : (
                  <Stack spacing={0} divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />}>
                    {recentInvoices.map((inv) => (
                      <Stack key={inv.id} direction="row" alignItems="center" justifyContent="space-between" sx={{ py: 1.1 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography fontWeight={600} fontSize="0.875rem" noWrap>
                            {inv.invoice_number ?? '—'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap display="block">
                            {inv.customer?.company_name ?? '—'}
                          </Typography>
                        </Box>
                        <Stack alignItems="flex-end" spacing={0.5} sx={{ flexShrink: 0 }}>
                          <Typography fontSize="0.875rem" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatCurrency(Number(inv.total_amount), inv.currency)}
                          </Typography>
                          <StatusChip status={inv.status} label={tf(`statuses.${inv.status}`, inv.status)} />
                        </Stack>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </Panel>
            )}
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
}