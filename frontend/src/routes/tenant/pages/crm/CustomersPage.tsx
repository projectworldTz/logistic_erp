import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Chip, Stack, TableCell, TableRow, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { createCustomer, fetchCustomers } from '../../../../api/endpoints/crm';
import type { Customer } from '../../../../types';
import { DataTable, type DataColumn } from '../../../../components/common/DataTable';
import { EmptyState } from '../../../../components/common/EmptyState';
import { FormDialog } from '../../../../components/common/FormDialog';
import { FormSection, FullWidth } from '../../../../components/common/FormSection';
import { PageHeader } from '../../../../components/common/PageHeader';
import { SearchField } from '../../../../components/common/SearchField';

const STATUS_COLOR: Record<Customer['status'], 'success' | 'default'> = {
  active: 'success',
  inactive: 'default',
};

function buildSchema(t: (key: string) => string, tc: (key: string) => string) {
  return z.object({
    company_name: z.string().min(1, t('customers.validation.companyNameRequired')),
    industry: z.string().optional(),
    email: z.string().email(tc('validation.invalidEmail')).optional().or(z.literal('')),
    phone: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    currency: z.string().optional(),
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

export function CustomersPage() {
  const { t } = useTranslation('crm');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const schema = buildSchema(t, tc);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { data, isLoading } = useQuery({ queryKey: ['crm', 'customers'], queryFn: () => fetchCustomers() });

  const createMutation = useMutation({
    mutationFn: createCustomer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'customers'] });
      setDialogOpen(false);
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onCreate = (values: FormValues) =>
    createMutation.mutate({ ...values, email: values.email || undefined });

  const customers = data?.data ?? [];
  const visibleCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return customers;
    return customers.filter((customer) =>
      [customer.company_name, customer.industry, customer.email, customer.city].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [customers, search]);

  const columns: DataColumn[] = [
    { key: 'company', label: t('customers.table.company') },
    { key: 'industry', label: t('customers.table.industry'), hideBelow: 'md' },
    { key: 'email', label: tc('labels.email'), hideBelow: 'lg' },
    { key: 'status', label: tc('labels.status') },
  ];

  return (
    <Box>
      <PageHeader
        title={t('customers.title')}
        subtitle={t('customers.total', { count: customers.length })}
        actions={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              reset();
              setDialogOpen(true);
            }}
          >
            {t('customers.newCustomer')}
          </Button>
        }
      />

      {!isLoading && customers.length === 0 ? (
        <EmptyState title={t('customers.empty.title')} description={t('customers.empty.description')} />
      ) : (
        <DataTable
          columns={columns}
          loading={isLoading}
          isEmpty={visibleCustomers.length === 0}
          toolbar={<SearchField value={search} onChange={setSearch} placeholder={t('customers.searchPlaceholder')} />}
          emptyState={
            <Stack alignItems="center" spacing={1} sx={{ py: 5 }}>
              <Typography color="text.secondary">No customers match your search.</Typography>
              <Button size="small" onClick={() => setSearch('')}>
                Clear search
              </Button>
            </Stack>
          }
        >
          {visibleCustomers.map((customer) => (
            <TableRow key={customer.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/app/crm/customers/${customer.id}`)}>
              <TableCell sx={{ fontWeight: 600 }}>{customer.company_name}</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{customer.industry ?? '—'}</TableCell>
              <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>{customer.email ?? '—'}</TableCell>
              <TableCell>
                <Chip label={t(`statuses.${customer.status}`)} size="small" color={STATUS_COLOR[customer.status]} />
              </TableCell>
            </TableRow>
          ))}
        </DataTable>
      )}

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={t('customers.form.dialogTitle')}
        description="Add a customer account. Contacts and documents can be added on the customer's page."
        onSubmit={handleSubmit(onCreate)}
        submitLabel={tc('actions.create')}
        cancelLabel={tc('actions.cancel')}
        submitting={createMutation.isPending}
        maxWidth="md"
      >
        <FormSection title="Company" columns={2}>
          <FullWidth>
            <TextField
              label={t('customers.form.companyName')}
              required
              fullWidth
              {...register('company_name')}
              error={!!errors.company_name}
              helperText={errors.company_name?.message}
            />
          </FullWidth>
          <TextField label={t('customers.form.industry')} fullWidth {...register('industry')} />
          <TextField label={t('customers.form.currency')} fullWidth {...register('currency')} />
        </FormSection>

        <FormSection title="Contact" columns={2}>
          <TextField label={t('customers.form.email')} fullWidth {...register('email')} error={!!errors.email} helperText={errors.email?.message} />
          <TextField label={t('customers.form.phone')} fullWidth {...register('phone')} />
        </FormSection>

        <FormSection title="Location" columns={2}>
          <FullWidth>
            <TextField label={t('customers.form.address')} fullWidth {...register('address')} />
          </FullWidth>
          <TextField label={t('customers.form.city')} fullWidth {...register('city')} />
          <TextField label={t('customers.form.country')} fullWidth {...register('country')} />
        </FormSection>
      </FormDialog>
    </Box>
  );
}