import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Chip, IconButton, Link, MenuItem, Select, Stack, TableCell, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import DeleteIcon from '@mui/icons-material/Delete';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import { z } from 'zod';
import {
  checkShipmentSla,
  createShipment,
  deleteShipment,
  fetchShipments,
  updateShipment,
} from '../../../../api/endpoints/shipments';
import { fetchCustomers } from '../../../../api/endpoints/crm';
import { fetchBranches } from '../../../../api/endpoints/dashboard';
import type { Shipment } from '../../../../types';
import { ConfirmDialog } from '../../../../components/common/ConfirmDialog';
import { DataTable, type DataColumn } from '../../../../components/common/DataTable';
import { EmptyState } from '../../../../components/common/EmptyState';
import { FormDialog } from '../../../../components/common/FormDialog';
import { FormSection, FullWidth } from '../../../../components/common/FormSection';
import { PageHeader } from '../../../../components/common/PageHeader';
import { SearchField } from '../../../../components/common/SearchField';
import { StatusChip } from '../../../../components/common/StatusChip';
import { StatusFilterBar } from '../../../../components/common/StatusFilterBar';
import { useAuthStore } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';

const STATUS_OPTIONS: Shipment['status'][] = ['booked', 'in_transit', 'arrived', 'cleared', 'delivered', 'cancelled'];

function buildSchema(t: (key: string) => string) {
  return z.object({
    customer_id: z.number({ message: t('validation.selectCustomer') }),
    branch_id: z.number().optional(),
    direction: z.enum(['import', 'export']),
    mode: z.enum(['sea', 'air', 'land']),
    origin_port: z.string().optional(),
    destination_port: z.string().optional(),
    bl_awb_number: z.string().optional(),
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

export function ShipmentsPage() {
  const { t } = useTranslation('shipments');
  const { t: tc } = useTranslation('common');
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const schema = buildSchema(t);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Shipment | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const permissions = useAuthStore((s) => s.user?.permissions) ?? [];
  const canManageShipments = permissions.includes('shipments.items.manage');
  const { data, isLoading } = useQuery({ queryKey: ['shipments', 'items'], queryFn: () => fetchShipments() });
  const { data: customers } = useQuery({ queryKey: ['crm', 'customers'], queryFn: () => fetchCustomers() });
  const { data: branches } = useQuery({ queryKey: ['tenant', 'branches'], queryFn: fetchBranches });

  const invalidateShipments = () => queryClient.invalidateQueries({ queryKey: ['shipments', 'items'] });

  const createMutation = useMutation({
    mutationFn: createShipment,
    onSuccess: () => {
      invalidateShipments();
      setDialogOpen(false);
      showToast(t('toast.created'));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: Shipment['status'] }) => updateShipment(id, { status }),
    onSuccess: () => {
      invalidateShipments();
      showToast(t('toast.statusUpdated'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteShipment,
    onSuccess: () => {
      invalidateShipments();
      setPendingDelete(null);
      showToast(t('toast.deleted'));
    },
  });

  const slaCheckMutation = useMutation({
    mutationFn: checkShipmentSla,
    onSuccess: (result) => {
      invalidateShipments();
      showToast(t('toast.slaChecked', { delayed: result.delayed_alerted, nearDeadline: result.near_deadline_alerted }));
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

  const shipments = data?.data ?? [];
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const shipment of shipments) counts[shipment.status] = (counts[shipment.status] ?? 0) + 1;
    return counts;
  }, [shipments]);

  const filterOptions = [
    { value: 'all', label: t('allStatuses'), count: shipments.length },
    ...STATUS_OPTIONS.map((status) => ({ value: status, label: t(`statuses.${status}`), count: statusCounts[status] ?? 0 })),
  ];

  const query = search.trim().toLowerCase();
  const visibleShipments = shipments.filter((shipment) => {
    if (statusFilter !== 'all' && shipment.status !== statusFilter) return false;
    if (!query) return true;
    return [
      shipment.shipment_number,
      shipment.customer?.company_name,
      shipment.origin_port,
      shipment.destination_port,
      shipment.bl_awb_number,
    ].some((value) => value?.toLowerCase().includes(query));
  });
  const filtersActive = query !== '' || statusFilter !== 'all';

  const columns: DataColumn[] = [
    { key: 'number', label: t('table.shipmentNo'), whiteSpace: 'nowrap' },
    { key: 'customer', label: t('table.customer') },
    { key: 'type', label: t('table.directionMode'), hideBelow: 'md' },
    { key: 'route', label: t('route'), hideBelow: 'lg' },
    { key: 'status', label: tc('labels.status') },
    { key: 'actions', label: tc('actions.actions'), align: 'right' },
  ];

  return (
    <Box>
      <PageHeader
        title={t('title')}
        subtitle={t('total', { count: shipments.length })}
        actions={
          <>
            {canManageShipments && (
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<NotificationsActiveIcon />}
                disabled={slaCheckMutation.isPending}
                onClick={() => slaCheckMutation.mutate()}
              >
                {t('checkSla')}
              </Button>
            )}
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                reset();
                setDialogOpen(true);
              }}
            >
              {t('newShipment')}
            </Button>
          </>
        }
      />

      {!isLoading && shipments.length === 0 ? (
        <EmptyState title={t('empty.title')} description={t('empty.description')} />
      ) : (
        <Stack spacing={2}>
          <StatusFilterBar options={filterOptions} value={statusFilter} onChange={setStatusFilter} />
          <DataTable
            columns={columns}
            loading={isLoading}
            isEmpty={visibleShipments.length === 0}
            toolbar={<SearchField value={search} onChange={setSearch} placeholder={t('searchPlaceholder')} />}
            emptyState={
              <Stack alignItems="center" spacing={1} sx={{ py: 5 }}>
                <Typography color="text.secondary">{t('noMatches')}</Typography>
                {filtersActive && (
                  <Button
                    size="small"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('all');
                    }}
                  >
                    {t('clearFilters')}
                  </Button>
                )}
              </Stack>
            }
          >
            {visibleShipments.map((shipment) => (
              <TableRow key={shipment.id}>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Link component={RouterLink} to={`/app/shipments/${shipment.id}`} underline="hover" fontWeight={600}>
                      {shipment.shipment_number ?? '—'}
                    </Link>
                    {shipment.is_at_risk && <Chip label={t('riskBadge.atRisk')} size="small" color="error" variant="outlined" />}
                  </Stack>
                </TableCell>
                <TableCell>{shipment.customer?.company_name ?? '—'}</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                  {t(`direction.${shipment.direction}`)} · {t(`mode.${shipment.mode}`)}
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
                    <Typography variant="body2">{shipment.origin_port ?? '—'}</Typography>
                    <ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />
                    <Typography variant="body2">{shipment.destination_port ?? '—'}</Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Select
                    size="small"
                    value={shipment.status}
                    onChange={(e) => statusMutation.mutate({ id: shipment.id, status: e.target.value as Shipment['status'] })}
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
                    <IconButton size="small" aria-label={tc('actions.delete')} onClick={() => setPendingDelete(shipment)}>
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
        description={t('form.description', 'Record the basic details. You can add milestones and documents after saving.')}
        onSubmit={handleSubmit(onCreate)}
        submitLabel={tc('actions.create')}
        cancelLabel={tc('actions.cancel')}
        submitting={createMutation.isPending}
        maxWidth="md"
      >
        <FormSection title={t('form.sections.customer', 'Customer')} columns={2}>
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
                  <MenuItem value="" disabled>
                    {tc('labels.loading')}
                  </MenuItem>
                  {customers?.data.map((customer) => (
                    <MenuItem key={customer.id} value={customer.id}>
                      {customer.company_name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          </FullWidth>
          <FullWidth>
            <Controller
              name="branch_id"
              control={control}
              render={({ field }) => (
                <TextField
                  label={t('form.branch')}
                  select
                  fullWidth
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                >
                  <MenuItem value="">{t('form.noBranch')}</MenuItem>
                  {branches?.map((branch) => (
                    <MenuItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          </FullWidth>
        </FormSection>

        <FormSection title={t('form.sections.shipment', 'Shipment')} columns={2}>
          <TextField label={t('form.direction')} select required fullWidth defaultValue="export" {...register('direction')}>
            <MenuItem value="import">{t('direction.import')}</MenuItem>
            <MenuItem value="export">{t('direction.export')}</MenuItem>
          </TextField>
          <TextField label={t('form.mode')} select required fullWidth defaultValue="sea" {...register('mode')}>
            <MenuItem value="sea">{t('mode.sea')}</MenuItem>
            <MenuItem value="air">{t('mode.air')}</MenuItem>
            <MenuItem value="land">{t('mode.land')}</MenuItem>
          </TextField>
          <FullWidth>
            <TextField label={t('form.blAwbNumber')} fullWidth {...register('bl_awb_number')} />
          </FullWidth>
        </FormSection>

        <FormSection title={t('form.sections.route', 'Route')} columns={2}>
          <TextField label={t('form.originPort')} fullWidth {...register('origin_port')} />
          <TextField label={t('form.destinationPort')} fullWidth {...register('destination_port')} />
        </FormSection>
      </FormDialog>

      <ConfirmDialog
        open={!!pendingDelete}
        title={t('deleteDialog.title')}
        message={t('deleteDialog.message', { number: pendingDelete?.shipment_number ?? '' })}
        confirmLabel={tc('actions.delete')}
        loading={deleteMutation.isPending}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </Box>
  );
}