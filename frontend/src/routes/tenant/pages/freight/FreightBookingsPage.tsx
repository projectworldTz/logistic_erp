import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, IconButton, MenuItem, Select, Stack, TableCell, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import DeleteIcon from '@mui/icons-material/Delete';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { createFreightBooking, deleteFreightBooking, fetchFreightBookings, updateFreightBooking } from '../../../../api/endpoints/freight';
import { fetchCustomers } from '../../../../api/endpoints/crm';
import type { FreightBooking } from '../../../../types';
import { ConfirmDialog } from '../../../../components/common/ConfirmDialog';
import { DataTable, type DataColumn } from '../../../../components/common/DataTable';
import { EmptyState } from '../../../../components/common/EmptyState';
import { FormDialog } from '../../../../components/common/FormDialog';
import { FormSection, FullWidth } from '../../../../components/common/FormSection';
import { PageHeader } from '../../../../components/common/PageHeader';
import { SearchField } from '../../../../components/common/SearchField';
import { StatusChip } from '../../../../components/common/StatusChip';
import { StatusFilterBar } from '../../../../components/common/StatusFilterBar';
import { useToast } from '../../../../hooks/useToast';

const STATUS_OPTIONS: FreightBooking['status'][] = [
  'booked',
  'cargo_received',
  'in_transit',
  'arrived',
  'delivered',
  'cancelled',
];

function buildSchema(t: (key: string) => string) {
  return z.object({
    customer_id: z.number({ message: t('validation.selectCustomer') }),
    direction: z.enum(['import', 'export']),
    mode: z.enum(['sea', 'air', 'land']),
    carrier: z.string().optional(),
    origin_port: z.string().optional(),
    destination_port: z.string().optional(),
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

export function FreightBookingsPage() {
  const { t } = useTranslation('freight');
  const { t: tc } = useTranslation('common');
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const schema = buildSchema(t);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<FreightBooking | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { data, isLoading } = useQuery({ queryKey: ['freight', 'bookings'], queryFn: () => fetchFreightBookings() });
  const { data: customers } = useQuery({ queryKey: ['crm', 'customers'], queryFn: () => fetchCustomers() });

  const invalidateBookings = () => queryClient.invalidateQueries({ queryKey: ['freight', 'bookings'] });

  const createMutation = useMutation({
    mutationFn: createFreightBooking,
    onSuccess: () => {
      invalidateBookings();
      setDialogOpen(false);
      showToast(t('toast.created'));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: FreightBooking['status'] }) =>
      updateFreightBooking(id, { status }),
    onSuccess: () => {
      invalidateBookings();
      showToast(t('toast.statusUpdated'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteFreightBooking,
    onSuccess: () => {
      invalidateBookings();
      setPendingDelete(null);
      showToast(t('toast.deleted'));
    },
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { direction: 'export', mode: 'sea' } });

  const onCreate = (values: FormValues) => createMutation.mutate(values);

  const bookings = data?.data ?? [];
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const booking of bookings) counts[booking.status] = (counts[booking.status] ?? 0) + 1;
    return counts;
  }, [bookings]);

  const filterOptions = [
    { value: 'all', label: t('list.allStatuses'), count: bookings.length },
    ...STATUS_OPTIONS.map((status) => ({ value: status, label: t(`statuses.${status}`), count: statusCounts[status] ?? 0 })),
  ];

  const query = search.trim().toLowerCase();
  const visibleBookings = bookings.filter((booking) => {
    if (statusFilter !== 'all' && booking.status !== statusFilter) return false;
    if (!query) return true;
    return [
      booking.reference_no,
      booking.customer?.company_name,
      booking.carrier,
      booking.origin_port,
      booking.destination_port,
    ].some((value) => value?.toLowerCase().includes(query));
  });
  const filtersActive = query !== '' || statusFilter !== 'all';

  const columns: DataColumn[] = [
    { key: 'reference', label: t('table.referenceNo'), whiteSpace: 'nowrap' },
    { key: 'customer', label: t('table.customer') },
    { key: 'type', label: t('table.directionMode'), hideBelow: 'md' },
    { key: 'carrier', label: t('table.carrier'), hideBelow: 'lg' },
    { key: 'route', label: t('table.route'), hideBelow: 'md' },
    { key: 'status', label: tc('labels.status') },
    { key: 'actions', label: tc('actions.actions'), align: 'right' },
  ];

  return (
    <Box>
      <PageHeader
        title={t('title')}
        subtitle={t('list.total', { count: bookings.length })}
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              reset();
              setDialogOpen(true);
            }}
          >
            {t('newBooking')}
          </Button>
        }
      />

      {!isLoading && bookings.length === 0 ? (
        <EmptyState title={t('empty.title')} description={t('empty.description')} />
      ) : (
        <Stack spacing={2}>
          <StatusFilterBar options={filterOptions} value={statusFilter} onChange={setStatusFilter} />
          <DataTable
            columns={columns}
            loading={isLoading}
            isEmpty={visibleBookings.length === 0}
            toolbar={<SearchField value={search} onChange={setSearch} placeholder={t('list.searchPlaceholder')} />}
            emptyState={
              <Stack alignItems="center" spacing={1} sx={{ py: 5 }}>
                <Typography color="text.secondary">{t('list.noMatches')}</Typography>
                {filtersActive && (
                  <Button
                    size="small"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('all');
                    }}
                  >
                    {t('list.clearFilters')}
                  </Button>
                )}
              </Stack>
            }
          >
            {visibleBookings.map((booking) => (
              <TableRow key={booking.id}>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{booking.reference_no ?? '—'}</TableCell>
                <TableCell>{booking.customer?.company_name ?? '—'}</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                  {t(`direction.${booking.direction}`)} · {t(`mode.${booking.mode}`)}
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>{booking.carrier ?? '—'}</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
                    <Typography variant="body2">{booking.origin_port ?? '—'}</Typography>
                    <ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />
                    <Typography variant="body2">{booking.destination_port ?? '—'}</Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Select
                    size="small"
                    value={booking.status}
                    onChange={(e) =>
                      statusMutation.mutate({ id: booking.id, status: e.target.value as FreightBooking['status'] })
                    }
                    renderValue={(value) => <StatusChip status={value as string} label={t(`statuses.${value}`)} />}
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <MenuItem key={status} value={status}>
                        {t(`statuses.${status}`)}
                      </MenuItem>
                    ))}
                  </Select>
                </TableCell>
                <TableCell align="right">
                  <Tooltip title={tc('actions.delete')}>
                    <IconButton size="small" aria-label={tc('actions.delete')} onClick={() => setPendingDelete(booking)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </DataTable>
        </Stack>
      )}

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={t('form.dialogTitle')}
        onSubmit={handleSubmit(onCreate)}
        submitLabel={tc('actions.create')}
        cancelLabel={tc('actions.cancel')}
        submitting={createMutation.isPending}
        maxWidth="md"
      >
        <FormSection title={t('sections.customer')} columns={2}>
          <FullWidth>
            <Controller
              name="customer_id"
              control={control}
              render={({ field }) => (
                <TextField
                  label={t('form.customer')}
                  select
                  required
                  fullWidth
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  error={!!errors.customer_id}
                  helperText={errors.customer_id?.message}
                >
                  {(customers?.data ?? []).map((customer) => (
                    <MenuItem key={customer.id} value={customer.id}>
                      {customer.company_name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          </FullWidth>
        </FormSection>

        <FormSection title={t('sections.shipment')} columns={2}>
          <TextField label={t('form.direction')} select required fullWidth defaultValue="export" {...register('direction')}>
            <MenuItem value="import">{t('direction.import')}</MenuItem>
            <MenuItem value="export">{t('direction.export')}</MenuItem>
          </TextField>
          <TextField label={t('form.mode')} select required fullWidth defaultValue="sea" {...register('mode')}>
            <MenuItem value="sea">{t('mode.sea')}</MenuItem>
            <MenuItem value="air">{t('mode.air')}</MenuItem>
            <MenuItem value="land">{t('mode.land')}</MenuItem>
          </TextField>
        </FormSection>

        <FormSection title={t('sections.route')} columns={2}>
          <FullWidth>
            <TextField label={t('form.carrier')} fullWidth {...register('carrier')} />
          </FullWidth>
          <TextField label={t('form.originPort')} fullWidth {...register('origin_port')} />
          <TextField label={t('form.destinationPort')} fullWidth {...register('destination_port')} />
        </FormSection>
      </FormDialog>

      <ConfirmDialog
        open={!!pendingDelete}
        title={t('deleteDialog.title')}
        message={t('deleteDialog.message', { number: pendingDelete?.reference_no ?? '' })}
        confirmLabel={tc('actions.delete')}
        loading={deleteMutation.isPending}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </Box>
  );
}
