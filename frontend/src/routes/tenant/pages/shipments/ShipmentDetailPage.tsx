import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  type TabsProps,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { PieChart } from '@mui/x-charts/PieChart';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  addShipmentMilestone,
  fetchDeliveryNoteQr,
  fetchProofOfDelivery,
  fetchShipment,
  fetchShipmentCostSummary,
  fetchShipmentDelayRisk,
  fetchShipmentTrackingQr,
  submitProofOfDelivery,
} from '../../../../api/endpoints/shipments';
import { fetchClearingFiles } from '../../../../api/endpoints/clearing';
import { fetchFreightBookings } from '../../../../api/endpoints/freight';
import type { TrackingEventType } from '../../../../types';
import { EmptyState } from '../../../../components/common/EmptyState';
import { FormDialog } from '../../../../components/common/FormDialog';
import { FormSection, FullWidth } from '../../../../components/common/FormSection';
import { PageHeader } from '../../../../components/common/PageHeader';
import { SignaturePad } from '../../../../components/common/SignaturePad';
import { StatWidgetCard } from '../../../../components/common/StatWidgetCard';
import { StatusChip } from '../../../../components/common/StatusChip';
import { TrackingQrCode } from '../../../../components/common/TrackingQrCode';
import { useAuthStore } from '../../../../hooks/useAuth';
import { useCurrencyFormatter } from '../../../../hooks/useCurrency';
import { useToast } from '../../../../hooks/useToast';

// Validated categorical slots from the design system's reference palette (dataviz skill).
const CATEGORY_COLORS = ['#2a78d6', '#008300', '#e87ba4', '#eda100', '#1baf7a', '#eb6834', '#4a3aa7', '#e34948'];

const DELAY_RISK_COLOR: Record<'low' | 'medium' | 'high', 'success' | 'warning' | 'error'> = {
  low: 'success',
  medium: 'warning',
  high: 'error',
};

const EVENT_TYPES: TrackingEventType[] = [
  'booked',
  'gate_in',
  'loaded',
  'departed',
  'in_transit',
  'customs_hold',
  'customs_cleared',
  'arrived',
  'gate_out',
  'out_for_delivery',
  'delivered',
  'exception',
];

type TabKey = 'overview' | 'timeline' | 'pod' | 'financials';

function buildSchema(t: (key: string) => string) {
  return z.object({
    event_type: z.enum([
      'booked', 'gate_in', 'loaded', 'departed', 'in_transit', 'customs_hold',
      'customs_cleared', 'arrived', 'gate_out', 'out_for_delivery', 'delivered', 'exception',
    ]),
    location: z.string().optional(),
    occurred_at: z.string().min(1, t('validation.occurredAtRequired')),
    notes: z.string().optional(),
    is_customer_visible: z.boolean(),
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A label above a value, used for the facts on each workspace card. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack spacing={0.5} sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography component="div" variant="body2" fontWeight={500} sx={{ wordBreak: 'break-word' }}>
        {children}
      </Typography>
    </Stack>
  );
}

function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5 }}>
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  );
}

const TWO_COLUMN = { display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' } };

export function ShipmentDetailPage() {
  const { t } = useTranslation('shipments');
  const { format } = useCurrencyFormatter();
  const { t: tc } = useTranslation('common');
  const { t: tf } = useTranslation('finance');
  const { t: tex } = useTranslation('expenses');
  const { t: tcl } = useTranslation('clearing');
  const { t: tfr } = useTranslation('freight');
  const { id } = useParams<{ id: string }>();
  const shipmentId = Number(id);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const schema = buildSchema(t);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [podDialogOpen, setPodDialogOpen] = useState(false);
  const [receivedByName, setReceivedByName] = useState('');
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const permissions = useAuthStore((s) => s.user?.permissions) ?? [];
  const canViewCosts = permissions.includes('shipments.costs.view');
  const canManageShipments = permissions.includes('shipments.items.manage');

  const { data: shipment, isLoading } = useQuery({
    queryKey: ['shipments', 'item', shipmentId],
    queryFn: () => fetchShipment(shipmentId),
  });

  const { data: costSummary, isLoading: costsLoading } = useQuery({
    queryKey: ['shipments', 'item', shipmentId, 'cost-summary'],
    queryFn: () => fetchShipmentCostSummary(shipmentId),
    enabled: canViewCosts,
  });

  const { data: proofOfDelivery } = useQuery({
    queryKey: ['shipments', 'item', shipmentId, 'proof-of-delivery'],
    queryFn: () => fetchProofOfDelivery(shipmentId),
  });

  const inProgress = !!shipment && !['arrived', 'delivered', 'cancelled'].includes(shipment.status);
  const { data: delayRisk } = useQuery({
    queryKey: ['shipments', 'item', shipmentId, 'delay-risk'],
    queryFn: () => fetchShipmentDelayRisk(shipmentId),
    enabled: inProgress,
  });

  // Same query keys as the list pages, so these are usually already cached.
  const { data: clearingFiles } = useQuery({
    queryKey: ['clearing', 'files'],
    queryFn: () => fetchClearingFiles(),
    enabled: !!shipment?.clearing_file_id,
  });
  const { data: freightBookings } = useQuery({
    queryKey: ['freight', 'bookings'],
    queryFn: () => fetchFreightBookings(),
    enabled: !!shipment?.freight_booking_id,
  });

  const podMutation = useMutation({
    mutationFn: () => submitProofOfDelivery(shipmentId, {
      received_by_name: receivedByName,
      signature: signatureFile as File,
      photo: photoFile,
      latitude: coords?.lat,
      longitude: coords?.lng,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shipments', 'item', shipmentId, 'proof-of-delivery'] });
      setPodDialogOpen(false);
      setReceivedByName('');
      setSignatureFile(null);
      setPhotoFile(null);
      setCoords(null);
      showToast(t('detail.pod.toast.saved'));
    },
  });

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
    );
  };

  const addMilestoneMutation = useMutation({
    mutationFn: (values: FormValues) => addShipmentMilestone(shipmentId, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shipments', 'item', shipmentId] });
      setDialogOpen(false);
      showToast(t('detail.toast.milestoneAdded'));
    },
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { event_type: 'in_transit', is_customer_visible: true, occurred_at: toLocalDateTimeInputValue(new Date()) },
  });

  const onCreate = (values: FormValues) => addMilestoneMutation.mutate(values);

  const openMilestoneDialog = () => {
    reset();
    setDialogOpen(true);
  };

  if (isLoading || !shipment) {
    return <CircularProgress />;
  }

  const availableTabs: TabKey[] = canViewCosts
    ? ['overview', 'timeline', 'pod', 'financials']
    : ['overview', 'timeline', 'pod'];
  const requestedTab = searchParams.get('tab') as TabKey | null;
  const activeTab: TabKey = requestedTab && availableTabs.includes(requestedTab) ? requestedTab : 'overview';
  const setTab = (tab: TabKey) => setSearchParams(tab === 'overview' ? {} : { tab }, { replace: true });

  const clearingFile = clearingFiles?.data.find((file) => file.id === shipment.clearing_file_id);
  const freightBooking = freightBookings?.data.find((booking) => booking.id === shipment.freight_booking_id);

  const handleTabChange: TabsProps['onChange'] = (_event, value: TabKey) => setTab(value);

  return (
    <Stack spacing={3}>
      <Button onClick={() => navigate('/app/shipments')} sx={{ alignSelf: 'flex-start' }}>
        {t('detail.backToShipments')}
      </Button>

      <Box>
        <PageHeader title={shipment.shipment_number ?? '—'} subtitle={shipment.customer?.company_name ?? ''} />
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: -2 }}>
          <StatusChip status={shipment.status} label={t(`statuses.${shipment.status}`)} />
          {shipment.is_at_risk && <Chip label={t('riskBadge.atRisk')} size="small" color="error" variant="outlined" />}
          {delayRisk && delayRisk.risk_level !== 'insufficient_data' && (
            <Chip
              label={t('detail.delayRisk.chip', { score: delayRisk.risk_score })}
              size="small"
              color={DELAY_RISK_COLOR[delayRisk.risk_level]}
              variant="outlined"
            />
          )}
        </Stack>
      </Box>

      <Tabs
        value={activeTab}
        onChange={handleTabChange}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        {availableTabs.map((tab) => (
          <Tab key={tab} value={tab} label={t(`detail.tabs.${tab}`)} />
        ))}
      </Tabs>

      {activeTab === 'overview' && (
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(0, 1fr)' } }}>
          <Stack spacing={2.5}>
            <SectionCard title={t('detail.overview.shipmentDetails')}>
              <Box sx={{ ...TWO_COLUMN, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' } }}>
                <Field label={t('detail.overview.customer')}>{shipment.customer?.company_name ?? '—'}</Field>
                <Field label={t('detail.fields.directionMode')}>
                  {t(`direction.${shipment.direction}`)} · {t(`mode.${shipment.mode}`)}
                </Field>
                <Field label={t('detail.overview.branch')}>{shipment.branch?.name ?? '—'}</Field>
                <Field label={t('detail.fields.route')}>
                  {shipment.origin_port ?? '—'} → {shipment.destination_port ?? '—'}
                </Field>
                <Field label={t('detail.fields.blAwbNumber')}>{shipment.bl_awb_number ?? '—'}</Field>
                <Field label={t('detail.trackingCodeLabel')}>
                  <Box component="span" sx={{ fontFamily: 'monospace' }}>{shipment.tracking_code ?? '—'}</Box>
                </Field>
                <Field label={t('detail.fields.etd')}>{shipment.etd ?? '—'}</Field>
                <Field label={t('detail.fields.eta')}>{shipment.eta ?? '—'}</Field>
              </Box>
            </SectionCard>

            <SectionCard title={t('detail.overview.notes')}>
              {shipment.notes ? (
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{shipment.notes}</Typography>
              ) : (
                <Typography variant="body2" color="text.secondary">{t('detail.overview.noNotes')}</Typography>
              )}
            </SectionCard>
          </Stack>

          <Stack spacing={2.5}>
            <SectionCard title={t('detail.overview.linkedRecords')}>
              <Stack spacing={2.5}>
                <Field label={t('detail.overview.clearingFile')}>
                  {shipment.clearing_file_id ? (
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <span>{clearingFile?.reference_no ?? `#${shipment.clearing_file_id}`}</span>
                      {clearingFile && (
                        <StatusChip status={clearingFile.status} label={tcl(`statuses.${clearingFile.status}`)} />
                      )}
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">{t('detail.overview.notLinked')}</Typography>
                  )}
                </Field>
                <Field label={t('detail.overview.freightBooking')}>
                  {shipment.freight_booking_id ? (
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <span>{freightBooking?.reference_no ?? `#${shipment.freight_booking_id}`}</span>
                      {freightBooking && (
                        <StatusChip status={freightBooking.status} label={tfr(`statuses.${freightBooking.status}`)} />
                      )}
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">{t('detail.overview.notLinked')}</Typography>
                  )}
                </Field>
              </Stack>
            </SectionCard>

            <SectionCard title={t('detail.overview.tracking')}>
              <Stack spacing={2}>
                <TrackingQrCode
                  queryKey={['shipments', 'item', shipmentId, 'tracking-qr']}
                  fetchQr={() => fetchShipmentTrackingQr(shipmentId)}
                  trackingCode={shipment.tracking_code ?? null}
                  alt={t('detail.qr.alt')}
                  caption={t('detail.qr.caption')}
                  downloadLabel={t('detail.qr.download')}
                />
                {shipment.status === 'delivered' && (
                  <TrackingQrCode
                    queryKey={['shipments', 'item', shipmentId, 'delivery-note-qr']}
                    fetchQr={() => fetchDeliveryNoteQr(shipmentId)}
                    trackingCode={shipment.tracking_code ?? null}
                    alt={t('detail.deliveryNoteQr.alt')}
                    caption={t('detail.deliveryNoteQr.caption')}
                    downloadLabel={t('detail.deliveryNoteQr.download')}
                    filenamePrefix="delivery-note-qr"
                  />
                )}
              </Stack>
            </SectionCard>
          </Stack>
        </Box>
      )}

      {activeTab === 'timeline' && (
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6" fontWeight={700}>
              {t('detail.timelineTitle')}
            </Typography>
            <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={openMilestoneDialog}>
              {t('detail.addMilestone')}
            </Button>
          </Stack>

          {(!shipment.milestones || shipment.milestones.length === 0) && (
            <EmptyState title={t('detail.empty.title')} description={t('detail.empty.description')} />
          )}

          {shipment.milestones && shipment.milestones.length > 0 && (
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Stack spacing={0} divider={<Divider />}>
                {shipment.milestones.map((milestone) => (
                  <Stack key={milestone.id} direction="row" spacing={2} alignItems="flex-start" sx={{ py: 1.5 }}>
                    <Chip label={t(`eventTypes.${milestone.event_type}`)} size="small" color="primary" variant="outlined" sx={{ minWidth: 140 }} />
                    <Stack spacing={0.25} sx={{ flex: 1 }}>
                      <Typography variant="body2" fontWeight={600}>
                        {new Date(milestone.occurred_at).toLocaleString()}
                        {milestone.location ? ` — ${milestone.location}` : ''}
                      </Typography>
                      {milestone.notes && (
                        <Typography variant="body2" color="text.secondary">{milestone.notes}</Typography>
                      )}
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          )}
        </Stack>
      )}

      {activeTab === 'pod' && (
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6" fontWeight={700}>
              {t('detail.pod.title')}
            </Typography>
            {canManageShipments && (
              <Button variant="outlined" size="small" onClick={() => setPodDialogOpen(true)}>
                {proofOfDelivery ? t('detail.pod.recapture') : t('detail.pod.capture')}
              </Button>
            )}
          </Stack>

          {!proofOfDelivery && (
            <EmptyState title={t('detail.pod.empty.title')} description={t('detail.pod.empty.description')} />
          )}

          {proofOfDelivery && (
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="body2" color="text.secondary">{t('detail.pod.receivedBy')}</Typography>
                  <Typography variant="body1">{proofOfDelivery.received_by_name}</Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="body2" color="text.secondary">{t('detail.pod.capturedAt')}</Typography>
                  <Typography variant="body1">{new Date(proofOfDelivery.created_at).toLocaleString()}</Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="body2" color="text.secondary">{t('detail.pod.signature')}</Typography>
                  <Box component="img" src={proofOfDelivery.signature_url} alt={t('detail.pod.signature')} sx={{ maxWidth: 240, border: '1px solid', borderColor: 'divider', borderRadius: 1 }} />
                </Grid>
                {proofOfDelivery.photo_url && (
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="body2" color="text.secondary">{t('detail.pod.photo')}</Typography>
                    <Box component="img" src={proofOfDelivery.photo_url} alt={t('detail.pod.photo')} sx={{ maxWidth: 240, borderRadius: 1 }} />
                  </Grid>
                )}
                {proofOfDelivery.latitude != null && proofOfDelivery.longitude != null && (
                  <Grid size={{ xs: 12 }}>
                    <Typography variant="body2" color="text.secondary">{t('detail.pod.location')}</Typography>
                    <Typography variant="body1">
                      <a
                        href={`https://www.google.com/maps?q=${proofOfDelivery.latitude},${proofOfDelivery.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {proofOfDelivery.latitude.toFixed(5)}, {proofOfDelivery.longitude.toFixed(5)}
                      </a>
                    </Typography>
                  </Grid>
                )}
                {proofOfDelivery.notes && (
                  <Grid size={{ xs: 12 }}>
                    <Typography variant="body2" color="text.secondary">{t('detail.form.notes')}</Typography>
                    <Typography variant="body1">{proofOfDelivery.notes}</Typography>
                  </Grid>
                )}
              </Grid>
            </Paper>
          )}
        </Stack>
      )}

      {activeTab === 'financials' && canViewCosts && (
        <Stack spacing={2}>
          <Typography variant="h6" fontWeight={700}>
            {t('detail.costs.title')}
          </Typography>

          {costsLoading && <CircularProgress size={28} />}

          {!costsLoading && costSummary && (
            <>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <StatWidgetCard
                    label={t('detail.costs.billedRevenue')}
                    value={format(costSummary.revenue.billed, costSummary.currency)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <StatWidgetCard
                    label={t('detail.costs.confirmedCost')}
                    value={format(costSummary.cost.confirmed, costSummary.currency)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <StatWidgetCard
                    label={t('detail.costs.profit')}
                    value={format(costSummary.profit, costSummary.currency)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <StatWidgetCard
                    label={t('detail.costs.margin')}
                    value={costSummary.margin_percent === null ? '—' : `${costSummary.margin_percent}%`}
                  />
                </Grid>
              </Grid>

              {costSummary.cost_breakdown.length === 0 && (
                <EmptyState
                  title={t('detail.costs.empty.title')}
                  description={t('detail.costs.empty.description')}
                />
              )}

              {costSummary.cost_breakdown.length > 0 && (
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    {t('detail.costs.breakdownTitle')}
                  </Typography>
                  <PieChart
                    series={[
                      {
                        data: costSummary.cost_breakdown.map((item, index) => ({
                          id: item.category,
                          value: item.amount,
                          label: t(`categories.${item.category}`, { ns: 'expenses' }),
                          color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                        })),
                        innerRadius: 40,
                        highlightScope: { fade: 'global', highlight: 'item' },
                      },
                    ]}
                    height={220}
                  />
                </Paper>
              )}

              {costSummary.invoices.length > 0 && (
                <Paper variant="outlined">
                  <Typography variant="subtitle2" sx={{ p: 2, pb: 0 }}>
                    {t('detail.costs.invoicesTitle')}
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>{t('detail.costs.table.invoiceNumber')}</TableCell>
                          <TableCell>{tc('labels.status')}</TableCell>
                          <TableCell align="right">{t('detail.costs.table.amount')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {costSummary.invoices.map((invoice) => (
                          <TableRow key={invoice.id}>
                            <TableCell>{invoice.invoice_number ?? '—'}</TableCell>
                            <TableCell>
                              <StatusChip status={invoice.status} label={tf(`statuses.${invoice.status}`)} />
                            </TableCell>
                            <TableCell align="right">{format(Number(invoice.total_amount), invoice.currency)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Paper>
              )}

              {costSummary.expenses.length > 0 && (
                <Paper variant="outlined">
                  <Typography variant="subtitle2" sx={{ p: 2, pb: 0 }}>
                    {t('detail.costs.expensesTitle')}
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>{t('detail.costs.table.description')}</TableCell>
                          <TableCell>{tc('labels.status')}</TableCell>
                          <TableCell align="right">{t('detail.costs.table.amount')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {costSummary.expenses.map((expense) => (
                          <TableRow key={expense.id}>
                            <TableCell>{expense.description}</TableCell>
                            <TableCell>
                              <StatusChip status={expense.status} label={tex(`statuses.${expense.status}`)} />
                            </TableCell>
                            <TableCell align="right">{format(Number(expense.amount), expense.currency)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Paper>
              )}
            </>
          )}
        </Stack>
      )}

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={t('detail.dialog.title')}
        onSubmit={handleSubmit(onCreate)}
        submitLabel={tc('actions.add')}
        cancelLabel={tc('actions.cancel')}
        submitting={addMilestoneMutation.isPending}
        maxWidth="sm"
      >
        <FormSection title={t('detail.sections.event')} columns={2}>
          <TextField label={t('detail.form.eventType')} select required fullWidth defaultValue="in_transit" {...register('event_type')}>
            {EVENT_TYPES.map((type) => (
              <MenuItem key={type} value={type}>{t(`eventTypes.${type}`)}</MenuItem>
            ))}
          </TextField>
          <TextField label={t('detail.form.location')} fullWidth {...register('location')} />
        </FormSection>

        <FormSection title={t('detail.sections.timing')} columns={2}>
          <TextField
            label={t('detail.form.occurredAt')}
            type="datetime-local"
            required
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
            {...register('occurred_at')}
            error={!!errors.occurred_at}
            helperText={errors.occurred_at?.message}
          />
          <Box />
          <FullWidth>
            <TextField label={t('detail.form.notes')} fullWidth multiline rows={2} {...register('notes')} />
          </FullWidth>
          <FullWidth>
            <Controller
              name="is_customer_visible"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={<Checkbox checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />}
                  label={t('detail.form.customerVisible')}
                />
              )}
            />
          </FullWidth>
        </FormSection>
      </FormDialog>

      <Dialog open={podDialogOpen} onClose={() => setPodDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{t('detail.pod.dialogTitle')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              label={t('detail.pod.receivedBy')}
              fullWidth
              value={receivedByName}
              onChange={(e) => setReceivedByName(e.target.value)}
            />
            <SignaturePad
              label={t('detail.pod.signature')}
              clearLabel={tc('actions.clear')}
              onChange={setSignatureFile}
            />
            <Button component="label" variant="outlined" size="small" sx={{ alignSelf: 'flex-start' }}>
              {photoFile ? photoFile.name : t('detail.pod.attachPhoto')}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              />
            </Button>
            <Stack direction="row" spacing={1} alignItems="center">
              <Button size="small" variant="outlined" onClick={handleUseCurrentLocation} disabled={locating}>
                {locating ? tc('labels.loading') : t('detail.pod.useLocation')}
              </Button>
              {coords && (
                <Typography variant="caption" color="text.secondary">
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                </Typography>
              )}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPodDialogOpen(false)}>{tc('actions.cancel')}</Button>
          <Button
            variant="contained"
            disabled={!receivedByName || !signatureFile || podMutation.isPending}
            onClick={() => podMutation.mutate()}
          >
            {tc('actions.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
