import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Chip, IconButton, MenuItem, Select, Stack, TableCell, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { createContainer, deleteContainer, fetchContainers, updateContainer } from '../../../../api/endpoints/containers';
import { fetchCustomers } from '../../../../api/endpoints/crm';
import type { Container } from '../../../../types';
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

const STATUS_OPTIONS: Container['status'][] = [
  'at_port',
  'in_transit',
  'at_warehouse',
  'delivered',
  'returned',
  'empty_return',
];

const TYPE_OPTIONS: Container['container_type'][] = [
  'dry_20',
  'dry_40',
  'dry_40_hc',
  'reefer_20',
  'reefer_40',
  'open_top',
  'flat_rack',
  'tank',
];

function buildSchema(t: (key: string) => string) {
  return z.object({
    customer_id: z.number({ message: t('validation.selectCustomer') }),
    container_number: z.string().min(1, t('validation.containerNumberRequired')).max(20),
    container_type: z.enum(['dry_20', 'dry_40', 'dry_40_hc', 'reefer_20', 'reefer_40', 'open_top', 'flat_rack', 'tank']),
    shipping_line: z.string().optional(),
    vessel_name: z.string().optional(),
    voyage_number: z.string().optional(),
    port_of_loading: z.string().optional(),
    port_of_discharge: z.string().optional(),
    seal_number: z.string().optional(),
    location: z.string().optional(),
    gate_in_date: z.string().optional(),
    eta: z.string().optional(),
    ata: z.string().optional(),
    gate_out_date: z.string().optional(),
    empty_return_date: z.string().optional(),
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

export function ContainersPage() {
  const { t } = useTranslation('containers');
  const { t: tc } = useTranslation('common');
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const schema = buildSchema(t);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingContainer, setEditingContainer] = useState<Container | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Container | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { data, isLoading } = useQuery({ queryKey: ['containers', 'items'], queryFn: () => fetchContainers() });
  const { data: customers } = useQuery({ queryKey: ['crm', 'customers'], queryFn: () => fetchCustomers() });

  const invalidateContainers = () => queryClient.invalidateQueries({ queryKey: ['containers', 'items'] });

  const createMutation = useMutation({
    mutationFn: createContainer,
    onSuccess: () => {
      invalidateContainers();
      setDialogOpen(false);
      showToast(t('toast.created'));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: Container['status'] }) => updateContainer(id, { status }),
    onSuccess: () => {
      invalidateContainers();
      showToast(t('toast.statusUpdated'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<Container> }) => updateContainer(id, payload),
    onSuccess: () => {
      invalidateContainers();
      setDialogOpen(false);
      setEditingContainer(null);
      showToast(t('toast.updated'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteContainer,
    onSuccess: () => {
      invalidateContainers();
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
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { container_type: 'dry_20' } });

  const onSubmit = (values: FormValues) => {
    if (editingContainer) {
      updateMutation.mutate({ id: editingContainer.id, payload: values });
    } else {
      createMutation.mutate(values);
    }
  };

  const openCreateDialog = () => {
    setEditingContainer(null);
    reset({ container_type: 'dry_20' });
    setDialogOpen(true);
  };

  const openEditDialog = (container: Container) => {
    setEditingContainer(container);
    reset({
      customer_id: container.customer_id,
      container_number: container.container_number,
      container_type: container.container_type,
      shipping_line: container.shipping_line ?? '',
      vessel_name: container.vessel_name ?? '',
      voyage_number: container.voyage_number ?? '',
      port_of_loading: container.port_of_loading ?? '',
      port_of_discharge: container.port_of_discharge ?? '',
      seal_number: container.seal_number ?? '',
      location: container.location ?? '',
      gate_in_date: container.gate_in_date ?? '',
      eta: container.eta ?? '',
      ata: container.ata ?? '',
      gate_out_date: container.gate_out_date ?? '',
      empty_return_date: container.empty_return_date ?? '',
    });
    setDialogOpen(true);
  };

  const containers = data?.data ?? [];
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const container of containers) counts[container.status] = (counts[container.status] ?? 0) + 1;
    return counts;
  }, [containers]);

  const filterOptions = [
    { value: 'all', label: t('list.allStatuses'), count: containers.length },
    ...STATUS_OPTIONS.map((status) => ({ value: status, label: t(`statuses.${status}`), count: statusCounts[status] ?? 0 })),
  ];

  const query = search.trim().toLowerCase();
  const visibleContainers = containers.filter((container) => {
    if (statusFilter !== 'all' && container.status !== statusFilter) return false;
    if (!query) return true;
    return [
      container.container_number,
      container.customer?.company_name,
      container.vessel_name,
      container.voyage_number,
      container.seal_number,
      container.location,
    ].some((value) => value?.toLowerCase().includes(query));
  });
  const filtersActive = query !== '' || statusFilter !== 'all';

  const columns: DataColumn[] = [
    { key: 'number', label: t('table.containerNo'), whiteSpace: 'nowrap' },
    { key: 'customer', label: t('table.customer') },
    { key: 'type', label: t('table.type'), hideBelow: 'md' },
    { key: 'vessel', label: t('table.vesselVoyage'), hideBelow: 'lg' },
    { key: 'eta', label: t('table.eta'), hideBelow: 'lg' },
    { key: 'location', label: t('table.location'), hideBelow: 'md' },
    { key: 'status', label: tc('labels.status') },
    { key: 'actions', label: tc('actions.actions'), align: 'right' },
  ];

  return (
    <Box>
      <PageHeader
        title={t('title')}
        subtitle={t('list.total', { count: containers.length })}
        actions={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
            {t('newContainer')}
          </Button>
        }
      />

      {createMutation.isError && (
        <Box sx={{ mb: 2 }}>
          <Chip label={t('errors.duplicateNumber')} color="error" />
        </Box>
      )}

      {!isLoading && containers.length === 0 ? (
        <EmptyState title={t('empty.title')} description={t('empty.description')} />
      ) : (
        <Stack spacing={2}>
          <StatusFilterBar options={filterOptions} value={statusFilter} onChange={setStatusFilter} />
          <DataTable
            columns={columns}
            loading={isLoading}
            isEmpty={visibleContainers.length === 0}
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
            {visibleContainers.map((container) => (
              <TableRow key={container.id}>
                <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{container.container_number}</TableCell>
                <TableCell>{container.customer?.company_name ?? '—'}</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{t(`types.${container.container_type}`)}</TableCell>
                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                  {container.vessel_name || container.voyage_number
                    ? `${container.vessel_name ?? '—'} / ${container.voyage_number ?? '—'}`
                    : '—'}
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>{container.eta ?? '—'}</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{container.location ?? '—'}</TableCell>
                <TableCell>
                  <Select
                    size="small"
                    value={container.status}
                    onChange={(e) =>
                      statusMutation.mutate({ id: container.id, status: e.target.value as Container['status'] })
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
                  <Tooltip title={tc('actions.edit')}>
                    <IconButton size="small" aria-label={tc('actions.edit')} onClick={() => openEditDialog(container)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={tc('actions.delete')}>
                    <IconButton size="small" aria-label={tc('actions.delete')} onClick={() => setPendingDelete(container)}>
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
        title={editingContainer ? t('form.editDialogTitle') : t('form.dialogTitle')}
        onSubmit={handleSubmit(onSubmit)}
        submitLabel={editingContainer ? tc('actions.save') : tc('actions.create')}
        cancelLabel={tc('actions.cancel')}
        submitting={createMutation.isPending || updateMutation.isPending}
        maxWidth="md"
      >
        <FormSection title={t('sections.identity')} columns={2}>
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
          <TextField
            label={t('form.containerNumber')}
            required
            fullWidth
            {...register('container_number')}
            error={!!errors.container_number}
            helperText={errors.container_number?.message}
          />
          <TextField label={t('form.type')} select required fullWidth defaultValue="dry_20" {...register('container_type')}>
            {TYPE_OPTIONS.map((type) => (
              <MenuItem key={type} value={type}>
                {t(`types.${type}`)}
              </MenuItem>
            ))}
          </TextField>
          <FullWidth>
            <TextField label={t('form.sealNumber')} fullWidth {...register('seal_number')} />
          </FullWidth>
        </FormSection>

        <FormSection title={t('sections.vessel')} columns={2}>
          <TextField label={t('form.shippingLine')} fullWidth {...register('shipping_line')} />
          <TextField label={t('form.vesselName')} fullWidth {...register('vessel_name')} />
          <TextField label={t('form.voyageNumber')} fullWidth {...register('voyage_number')} />
          <TextField label={t('form.portOfLoading')} fullWidth {...register('port_of_loading')} />
          <FullWidth>
            <TextField label={t('form.portOfDischarge')} fullWidth {...register('port_of_discharge')} />
          </FullWidth>
        </FormSection>

        <FormSection title={t('sections.yard')} columns={2}>
          <FullWidth>
            <TextField label={t('form.location')} fullWidth {...register('location')} />
          </FullWidth>
          <TextField label={t('form.gateInDate')} type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('gate_in_date')} />
          <TextField label={t('form.eta')} type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('eta')} />
          <TextField label={t('form.ata')} type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('ata')} />
          <TextField label={t('form.gateOutDate')} type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('gate_out_date')} />
          <TextField label={t('form.emptyReturnDate')} type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} {...register('empty_return_date')} />
        </FormSection>
      </FormDialog>

      <ConfirmDialog
        open={!!pendingDelete}
        title={t('deleteDialog.title')}
        message={t('deleteDialog.message', { number: pendingDelete?.container_number ?? '' })}
        confirmLabel={tc('actions.delete')}
        loading={deleteMutation.isPending}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </Box>
  );
}
