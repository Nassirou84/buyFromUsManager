import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiProductReturn } from '@/api/returns/get-product-returns';
import { mapApiProductReturn } from '../../mapper';
import { ReturnCard } from '../list/ReturnCard';
import { ReturnDriverReportCard } from './ReturnDriverReportCard';
import { ReturnLedgerCard } from './ReturnLedgerCard';

vi.mock('@/utils/lodash', () => ({
  formatWithCurrency: (value: number) => `${value} XOF`,
}));
vi.mock('@/locales/use-locales', () => ({
  default: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join('|')}` : key,
  }),
}));

const check = {
  returnItemId: 11,
  quantityVerified: true,
  serialVerified: null,
  reasonVerified: false,
  packaging: 'damaged' as const,
  condition: null,
};

const apiReturn = (overrides: Partial<ApiProductReturn> = {}): ApiProductReturn => ({
  uid: 'R-1',
  status: 'initiated',
  refundtype: 'refund',
  email: 'client@test.com',
  createdAt: '2026-12-20T10:00:00+00:00',
  additionalDetails: null,
  returnItems: [{ id: 11, quantity: 1, reason: 'rr.reason_defective', orderItem: { product: { title: 'Blue jacket' } } }],
  isDeniedCollection: true,
  collectionReports: [
    {
      driverName: 'Kofi Mensah',
      scheduledFor: '2026-12-21T00:00:00+00:00',
      isStarted: true,
      isCompleted: true,
      completedAt: '2026-12-21T15:30:00+00:00',
      isDenied: true,
      deniedReason: 'Customer refused to hand the parcel over.',
      checks: [check],
    },
    { driverName: 'Ama Owusu', scheduledFor: '2026-12-24T00:00:00+00:00', isStarted: false, isCompleted: false, isDenied: false, checks: [] },
  ],
  ...overrides,
});

describe('ReturnDriverReportCard', () => {
  it('lists every pickup, newest first, with the refusal reason and the driver checks', () => {
    render(<ReturnDriverReportCard rma={mapApiProductReturn(apiReturn())} />);

    const entries = screen.getAllByRole('listitem');
    expect(entries).toHaveLength(2);
    expect(within(entries[0]).getByText('rma_driver_report_attempt:2')).toBeInTheDocument();
    expect(within(entries[0]).getByText('rma_driver_outcome_scheduled')).toBeInTheDocument();

    const refused = entries[1];
    expect(within(refused).getByText('Kofi Mensah')).toBeInTheDocument();
    expect(within(refused).getByText('rma_driver_outcome_refused')).toBeInTheDocument();
    expect(within(refused).getByText('Customer refused to hand the parcel over.')).toBeInTheDocument();
    // The check is matched to its line by the return item id.
    expect(within(refused).getByText('Blue jacket')).toBeInTheDocument();
    expect(within(refused).getByText('rma_driver_packaging_damaged')).toBeInTheDocument();
    expect(within(refused).getByText('rma_driver_check_no')).toBeInTheDocument();
    expect(within(refused).getByText('rma_driver_check_na')).toBeInTheDocument();
    expect(within(refused).getByText('rma_driver_check_unanswered')).toBeInTheDocument();
    // Still waiting for a collection: flagged in the header.
    expect(screen.getByText('rma_pickup_refused')).toBeInTheDocument();
  });

  it('shows a collected pickup report without a refusal', () => {
    const collected = {
      driverName: 'Kofi Mensah',
      isStarted: true,
      isCompleted: true,
      completedAt: '2026-12-21T15:30:00+00:00',
      isDenied: false,
      signedName: 'Awa Diallo',
      collectedBy: 'someone_else',
      checks: [{ ...check, reasonVerified: true, packaging: 'intact' as const, condition: 'as_expected' as const }],
    };
    render(
      <ReturnDriverReportCard
        rma={mapApiProductReturn(apiReturn({ status: 'collected', isDeniedCollection: false, collectionReports: [collected] }))}
      />,
    );

    expect(screen.getByText('rma_driver_outcome_collected')).toBeInTheDocument();
    expect(screen.getByText(/rma_driver_report_signed:Awa Diallo/)).toHaveTextContent('rma_driver_report_someone_else');
    expect(screen.queryByText('rma_driver_report_refusal_reason')).not.toBeInTheDocument();
    expect(screen.queryByText('rma_pickup_refused')).not.toBeInTheDocument();
  });

  it('shows who collected the return at the facility and when', () => {
    render(
      <ReturnDriverReportCard
        rma={mapApiProductReturn(
          apiReturn({
            status: 'collected',
            facilityCollection: { collectedAt: '2026-12-24T09:15:00+00:00', collectedByName: 'Awa Diallo' },
          }),
        )}
      />,
    );

    expect(screen.getByText('rma_facility_collected_title')).toBeInTheDocument();
    expect(screen.getByText(/^rma_facility_collected_by:Awa Diallo\|/)).toBeInTheDocument();
    // The earlier refused pickup stays in the history.
    expect(screen.getByText('rma_driver_outcome_refused')).toBeInTheDocument();
  });

  it('says so when no driver was assigned yet', () => {
    render(<ReturnDriverReportCard rma={mapApiProductReturn(apiReturn({ isDeniedCollection: false, collectionReports: [] }))} />);

    expect(screen.getByText('rma_driver_report_empty')).toBeInTheDocument();
  });
});

describe('ReturnCard', () => {
  it('highlights a return whose pickup was refused, with the reason', () => {
    const { container } = render(<ReturnCard item={mapApiProductReturn(apiReturn())} onOpen={vi.fn()} />);

    expect(container.querySelector('[data-pickup-refused]')).not.toBeNull();
    expect(screen.getByText('rma_pickup_refused')).toBeInTheDocument();
    expect(screen.getByText('Customer refused to hand the parcel over.')).toBeInTheDocument();
  });

  it('stops highlighting once the return is collected', () => {
    const { container } = render(
      <ReturnCard item={mapApiProductReturn(apiReturn({ status: 'collected' }))} onOpen={vi.fn()} />,
    );

    expect(container.querySelector('[data-pickup-refused]')).toBeNull();
    expect(screen.queryByText('rma_pickup_refused')).not.toBeInTheDocument();
  });
});

const DAY = 24 * 3600 * 1000;
// A refused return with no new pickup on, closable from `availableIn` ms from now.
const refusedReturn = (availableIn: number): ApiProductReturn =>
  apiReturn({
    collectionReports: apiReturn().collectionReports?.slice(0, 1),
    refusedCloseAvailableAt: new Date(Date.now() + availableIn).toISOString(),
  });

describe('refused pickup: facility return and closing without refund', () => {
  const closeButton = (): HTMLElement => screen.getByRole('button', { name: /rma_complete_close_btn/ });

  it('tells the admin to expect a physical return at the facility', () => {
    render(<ReturnDriverReportCard rma={mapApiProductReturn(refusedReturn(3 * DAY))} />);

    expect(screen.getByRole('note')).toHaveTextContent('rma_refused_expect_facility_return');
    expect(screen.getByRole('note')).toHaveTextContent('rma_refused_close_from');
  });

  it('keeps the case locked during the 14 days', () => {
    render(<ReturnLedgerCard rma={mapApiProductReturn(refusedReturn(3 * DAY))} onSaveNote={vi.fn()} onComplete={vi.fn()} />);

    expect(closeButton()).toBeDisabled();
    expect(screen.getByText(/rma_refused_close_from/)).toBeInTheDocument();
  });

  it('unlocks closing without a refund once the 14 days are over', () => {
    const onComplete = vi.fn();
    render(<ReturnLedgerCard rma={mapApiProductReturn(refusedReturn(-DAY))} onSaveNote={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByText('rma_refused_close_no_refund')).toBeInTheDocument();
    expect(screen.getByText('rma_total_due').parentElement).toHaveTextContent('0 XOF');
    fireEvent.click(closeButton());
    expect(screen.getByText('rma_complete_dialog_refused_no_refund')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /rma_complete_dialog_confirm/ }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('stays locked while a new pickup is scheduled', () => {
    const rma = mapApiProductReturn(
      apiReturn({ refusedCloseAvailableAt: new Date(Date.now() - DAY).toISOString() }),
    );
    render(<ReturnLedgerCard rma={rma} onSaveNote={vi.fn()} onComplete={vi.fn()} />);

    expect(closeButton()).toBeDisabled();
    expect(screen.getByText('rma_refused_close_pickup_pending')).toBeInTheDocument();
  });
});
