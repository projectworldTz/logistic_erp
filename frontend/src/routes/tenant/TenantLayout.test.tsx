import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { render, screen } from '../../test/test-utils';
import { useAuthStore } from '../../hooks/useAuth';
import { TenantLayout } from './TenantLayout';
import type { User } from '../../types';

function renderWithPermissions(permissions: string[]) {
  useAuthStore.setState({
    token: 'fake-token',
    user: {
      id: 1,
      tenant_id: 8,
      branch_id: null,
      customer_id: null,
      name: 'Jane Doe',
      email: 'jane@acme.test',
      phone: null,
      is_super_admin: false,
      status: 'active',
      two_factor_enabled: false,
      roles: ['Sales Executive'],
      permissions,
    } satisfies User,
  });

  return render(
    <Routes>
      <Route path="/*" element={<TenantLayout />} />
    </Routes>,
    { initialEntries: ['/app/dashboard'] },
  );
}

describe('TenantLayout permission-based nav filtering', () => {
  afterEach(() => {
    useAuthStore.setState({ token: null, user: null });
  });

  it('shows only Dashboard (no permission required) when the user has no module permissions', () => {
    renderWithPermissions([]);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Customers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('shows a group header only for modules the user has permission for, collapsed by default', () => {
    renderWithPermissions(['crm.customers.view', 'quotations.items.view']);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Customers' })).toBeInTheDocument();

    // Not granted — the whole group must not render, not just be disabled.
    expect(screen.queryByRole('button', { name: 'Operations' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Billing' })).not.toBeInTheDocument();

    // Collapsed by default — the leaf links aren't in the document yet.
    expect(screen.queryByRole('link', { name: 'Customers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Quotations' })).not.toBeInTheDocument();
  });

  it('reveals a group\'s links once its header is clicked', async () => {
    const user = userEvent.setup();
    renderWithPermissions(['crm.customers.view', 'quotations.items.view']);

    await user.click(screen.getByRole('button', { name: 'Customers' }));

    expect(screen.getByRole('link', { name: 'Customers' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quotations' })).toBeInTheDocument();
  });

  it('shows every relevant group header when the user has every permission', () => {
    renderWithPermissions([
      'crm.customers.view',
      'quotations.items.view',
      'shipments.items.view',
      'clearing.files.view',
      'freight.bookings.view',
      'containers.items.view',
      'finance.invoices.view',
      'documents.files.view',
      'reports.view',
      'core.users.view',
      'core.audit.view',
      'core.company.view',
    ]);

    for (const group of ['Customers', 'Operations', 'Billing', 'Administration']) {
      expect(screen.getByRole('button', { name: group })).toBeInTheDocument();
    }
  });
});
