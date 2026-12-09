import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, IconButton, MenuItem, Select, Stack, TableCell, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  createInvoice,
  deleteInvoice,
  downloadInvoicePdf,
  fetchInvoices,
  updateInvoice,
} from '../../../../api/endpoints/finance';
import { fetchCustomers } from '../../../../api/endpoints/crm';
import { fetchShipments } from '../../../../api/endpoints/shipments';
import { fetchBranches } from '../../../../api/endpoints/dashboard';
import type { Invoice } from '../../../../types';
import { ConfirmDialog } from '../../../../components/common/ConfirmDialog';
import { DataTable, type DataColumn } from '../../../../components/common/DataTable';
import { EmptyState } from '../../../../components/common/EmptyState';
import { FormDialog } from '../../../../components/common/FormDialog';
import { FormSection, FullWidth } from '../../../../components/common/FormSection';
import { PageHeader } from '../../../../components/common/PageHeader';
import { SearchField } from '../../../../components/common/SearchField';
import { StatusChip } from '../../../../components/common/StatusChip';
import { StatusFilterBar } from '../../../../components/common/StatusFilterBar';
import { useCurrencyFormatter } from '../../../../hooks/useCurrency';
import { useToast } from '../../../../hooks/useToast';
import { downloadBlobAsFile } from '../../../../utils/downloadFile';

const STATUS_OPTIONS: Invoice['status'][] = ['draft', 'sent', 'paid', 'overdue', 'cancelled'];

const numeric = (message: string) => z.string().min(1, message).refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, message);

function buildSchema(t: (key: string) => string) {
  return z
    .object({
      customer_id: z.number({ message: t('validation.selectCustomer') }),
      branch_id: z.number().optional(),
      shipment_id: z.number().optional(),
      issue_date: z.string().min(1, t('validation.issueDateRequired')),
      due_date: z.string().min(1, t('validation.dueDateRequired')),
      subtotal: numeric(t('validation.subtotalMin')),
      tax_amount: numeric(t('validation.taxMin')),
    })
    .refine((data) => data.due_date >= data.issue_date, {
      message: t('validation.dueDateAfterIssue'),
      path: ['due_date'],
    });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

export function InvoicesPage() {
  const { t } = useTranslation('finance');
  const { format } = useCurrencyFormatter();
  const { t: tc } = useTranslation('common');
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const schema = buildSchema(t);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Invoice | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { data, isLoading } = useQuery({ queryKey: ['finance', 'invoices'], queryFn: () => fetchInvoices() });
  const { data: customers } = useQuery({ queryKey: ['crm', 'customers'], queryFn: () => fetchCustomers() });
  const { data: shipments } = useQuery({ queryKey: ['shipments', 'items'], queryFn: () => fetchShipments() });
  const { data: branches } = useQuery({ queryKey: ['tenant', 'branches'], queryFn: fetchBranches });

  const invalidateInvoices = () => queryClient.invalidateQueries({ queryKey: ['finance', 'invoices'] });

  const createMutation = useMutation({
    mutationFn: createInvoice,
    onSuccess: () => {
      invalidateInvoices();
      setDialogOpen(false);
      showToast(t('toast.created'));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: Invoice['status'] }) => updateInvoice(id, { status }),
    onSuccess: () => {
      invalidateInvoices();
      showToast(t('toast.statusUpdated'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteInvoice,
    onSuccess: () => {
      invalidateInvoices();
      setPendingDelete(null);
      showToast(t('toast.deleted'));
    },
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      issue_date: new Date().toISOString().slice(0, 10),
      due_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      subtotal: '0',
      tax_amount: '0',
    },
  });

  const watchedSubtotal = Number(watch('subtotal')) || 0;
  const watchedTax = Number(watch('tax_amount')) || 0;

  const onCreate = (values: FormValues) => {
    const total = (Number(values.subtotal) + Number(values.tax_amount)).toFixed(2);
    createMutation.mutate({ ...values, total_amount: total });
  };

  const handleDownloadPdf = (invoice: Invoice) => {
    const prefix = invoice.status === 'paid' ? 'receipt' : 'invoice';
    return downloadBlobAsFile(() => downloadInvoicePdf(invoice.id), `${prefix}-${invoice.invoice_number ?? invoice.id}.pdf`);
  };

  const invoices = data?.data ?? [];
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const invoice of invoices) counts[invoice.status] = (counts[invoice.status] ?? 0) + 1;
    return counts;
  }, [invoices]);

  const filterOptions = [
    { value: 'all', label: t('allStatuses'), count: invoices.length },
    ...STATUS_OPTIONS.map((status) => ({ value: status, label: t(`statuses.${status}`), count: statusCounts[status] ?? 0 })),
  ];

  const query = search.trim().toLowerCase();
  const visibleInvoices = invoices.filter((invoice) => {
    if (statusFilter !== 'all' && invoice.status !== statusFilter) return false;
    if (!query) return true;
    return [invoice.invoice_number, invoice.customer?.company_name].some((value) => value?.toLowerCase().includes(query));
  });
  const filtersActive = query !== '' || statusFilter !== 'all';

  const columns: DataColumn[] = [
    { key: 'number', label: t('table.invoiceNo'), whiteSpace: 'nowrap' },
    { key: 'customer', label: t('table.customer') },
    { key: 'due', label: t('table.dueDate'), hideBelow: 'md', whiteSpace: 'nowrap' },
    { key: 'total', label: t('table.total'), align: 'right', whiteSpace: 'nowrap' },
    { key: 'status', label: tc('labels.status') },
    { key: 'actions', label: tc('actions.actions'), align: 'right' },
  ];

  return (
    <Box>
      <PageHeader
        title={t('title')}
        subtitle={t('total', { count: invoices.length })}
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              reset();
              setDialogOpen(true);
            }}
          >
            {t('newInvoice')}
          </Button>
        }
      />

      {!isLoading && invoices.length === 0 ? (
        <EmptyState title={t('empty.title')} description={t('empty.description')} />
      ) : (
        <Stack spacing={2}>
          <StatusFilterBar options={filterOptions} value={statusFilter} onChange={setStatusFilter} />
          <DataTable
            columns={columns}
            loading={isLoading}
            isEmpty={visibleInvoices.length === 0}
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
            {visibleInvoices.map((invoice) => {
              const receiptLabel = invoice.status === 'paid' ? t('actions.downloadReceipt') : t('actions.downloadInvoice');
              return (
                <TableRow key={invoice.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{invoice.invoice_number ?? '—'}</TableCell>
                  <TableCell>{invoice.customer?.company_name ?? '—'}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap', display: { xs: 'none', md: 'table-cell' } }}>{invoice.due_date?.slice(0, 10)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                    {format(Number(invoice.total_amount), invoice.currency)}
                  </TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      value={invoice.status}
                      onChange={(e) => statusMutation.mutate({ id: invoice.id, status: e.target.value as Invoice['status'] })}
                      renderValue={(value) => <StatusChip status={value as string} label={t(`statuses.${value}`)} />}
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <MenuItem key={status} value={status}>
                          {t(`statuses.${status}`)}
                        </MenuItem>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title={receiptLabel}>
                      <IconButton size="small" aria-label={receiptLabel} onClick={() => handleDownloadPdf(invoice)}>
                        <PictureAsPdfIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={tc('actions.delete')}>
                      <IconButton size="small" aria-label={tc('actions.delete')} onClick={() => setPendingDelete(invoice)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
          </DataTable>
        </Stack>
      )}

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={t('form.dialogTitle')}
        description={t('form.description', 'Bill a customer. Totals are calculated from the subtotal and tax.')}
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
                  {(customers?.data ?? []).map((customer) => (
                    <MenuItem key={customer.id} value={customer.id}>
                      {customer.company_name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          </FullWidth>
          <Controller
            name="shipment_id"
            control={control}
            render={({ field }) => (
              <TextField
                label={t('form.shipment')}
                select
                fullWidth
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
              >
                <MenuItem value="">—</MenuItem>
                {shipments?.data.map((shipment) => (
                  <MenuItem key={shipment.id} value={shipment.id}>
                    {shipment.shipment_number}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />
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
        </FormSection>

        <FormSection title={t('form.sections.dates', 'Dates')} columns={2}>
          <TextField
            label={t('form.issueDate')}
            type="date"
            required
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
            {...register('issue_date')}
            error={!!errors.issue_date}
            helperText={errors.issue_date?.message}
          />
          <TextField
            label={t('form.dueDate')}
            type="date"
            required
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
            {...register('due_date')}
            error={!!errors.due_date}
            helperText={errors.due_date?.message}
          />
        </FormSection>

        <FormSection title={t('form.sections.amounts', 'Amounts')} columns={2}>
          <TextField
            label={t('form.subtotal')}
            required
            fullWidth
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            {...register('subtotal')}
            error={!!errors.subtotal}
            helperText={errors.subtotal?.message}
          />
          <TextField
            label={t('form.taxAmount')}
            required
            fullWidth
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            {...register('tax_amount')}
            error={!!errors.tax_amount}
            helperText={errors.tax_amount?.message}
          />
          <FullWidth>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ bgcolor: 'background.default', borderRadius: 2, px: 2, py: 1.5 }}>
              <Typography variant="body2" color="text.secondary">
                {t('form.total', 'Total')}
              </Typography>
              <Typography fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {format(watchedSubtotal + watchedTax, undefined)}
              </Typography>
            </Stack>
          </FullWidth>
        </FormSection>
      </FormDialog>

      <ConfirmDialog
        open={!!pendingDelete}
        title={t('deleteDialog.title')}
        message={t('deleteDialog.message', { number: pendingDelete?.invoice_number ?? '' })}
        confirmLabel={tc('actions.delete')}
        loading={deleteMutation.isPending}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </Box>
  );
}