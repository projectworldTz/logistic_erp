import { describe, expect, it } from 'vitest';
import { resolveNotificationLink } from './notificationLinks';

describe('resolveNotificationLink', () => {
  it('links to pages that still exist', () => {
    expect(resolveNotificationLink({ type: 'shipment.delayed', notifiable_id: 7 })).toBe('/app/shipments/7');
    expect(resolveNotificationLink({ type: 'invoice.paid', notifiable_id: 3 })).toBe('/app/finance');
    expect(resolveNotificationLink({ type: 'customer.created', notifiable_id: 4 })).toBe('/app/crm/customers/4');
  });

  it('returns null for modules that were removed from the product', () => {
    for (const type of ['lead.created', 'warehouse_item.low_stock', 'vehicle.service_due', 'expense.submitted',
      'journal_entry.posted', 'employee.created', 'leave_request.submitted', 'payroll_period.due', 'exit_record.created']) {
      expect(resolveNotificationLink({ type, notifiable_id: 1 })).toBeNull();
    }
  });

  it('keeps the portal mapping unchanged', () => {
    expect(resolveNotificationLink({ type: 'shipment.delayed', notifiable_id: 9 }, '/portal')).toBe('/portal/shipments/9');
  });
});
