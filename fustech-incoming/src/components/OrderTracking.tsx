import { Icon } from './Icon';
import { HelpIcon } from './HelpIcon';

interface TrackingStage {
  key: string;
  label: string;
  icon: string;
  // Completion state relative to the order's current status.
  state: 'done' | 'current' | 'upcoming';
  // Optional timestamp / note shown when the stage is reached.
  meta?: string;
}

interface TrackingOrder {
  reference: string;
  status: string;
  listingType: 'physical' | 'digital' | 'course';
  createdAt: string;
  markedPaidAt: string | null;
  completedAt: string | null;
}

function fmt(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso.replace(' ', 'T') + 'Z').toLocaleString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

// Builds the tracking timeline for an order from its real DB status. Physical orders keep the
// full delivery/collection chain; digital/course orders skip physical stages. The current stage
// is highlighted; completed stages are checked and upcoming ones are dimmed.
function buildStages(order: TrackingOrder): TrackingStage[] {
  const isPhysical = order.listingType === 'physical';
  const status = order.status;
  // Normalize the order's progress into ordered milestones.
  const placed = true; // always true once an order exists
  const waitingForPayment = status === 'sent';
  const paid = status === 'marked_paid' || status === 'access_released' || status === 'handed_over' || status === 'completed';
  const delivered = status === 'handed_over' || status === 'completed';
  const completed = status === 'completed';

  if (isPhysical) {
    // Order Placed → Waiting for Payment → Payment Confirmed → Awaiting Delivery/Collection →
    // Delivered → Order Completed
    const awaitingDelivery = status === 'marked_paid';
    return [
      { key: 'placed', label: 'Order Placed', icon: 'receipt_long', state: done(placed), meta: fmt(order.createdAt) },
      { key: 'waiting-payment', label: 'Waiting for Payment', icon: 'payment', state: stage(waitingForPayment, paid), meta: paid ? fmt(order.markedPaidAt) : 'Awaiting seller confirmation' },
      { key: 'payment-confirmed', label: 'Payment Confirmed', icon: 'verified', state: stage(paid, false), meta: paid ? fmt(order.markedPaidAt) : '' },
      { key: 'awaiting-delivery', label: 'Awaiting Delivery / Collection', icon: 'local_shipping', state: stage(awaitingDelivery, delivered), meta: awaitingDelivery ? 'Seller preparing your order' : '' },
      { key: 'delivered', label: 'Delivered', icon: 'inventory_2', state: stage(delivered, completed), meta: delivered ? fmt(order.completedAt) : '' },
      { key: 'completed', label: 'Order Completed', icon: 'task_alt', state: done(completed), meta: completed ? fmt(order.completedAt) : '' },
    ];
  }

  // Digital / course: Order Placed → Waiting for Payment → Payment Confirmed →
  // Digital Access Available → Order Completed
  const accessAvailable = status === 'access_released';
  return [
    { key: 'placed', label: 'Order Placed', icon: 'receipt_long', state: done(placed), meta: fmt(order.createdAt) },
    { key: 'waiting-payment', label: 'Waiting for Payment', icon: 'payment', state: stage(waitingForPayment, paid), meta: paid ? fmt(order.markedPaidAt) : 'Awaiting seller confirmation' },
    { key: 'payment-confirmed', label: 'Payment Confirmed', icon: 'verified', state: stage(paid, false), meta: paid ? fmt(order.markedPaidAt) : '' },
    { key: 'access-available', label: 'Digital Access Available', icon: 'link', state: stage(accessAvailable, completed), meta: accessAvailable ? 'Your access link is ready' : '' },
    { key: 'completed', label: 'Order Completed', icon: 'task_alt', state: done(completed), meta: completed ? fmt(order.completedAt) : '' },
  ];
}

// done(x) => the stage is complete.
function done(reached: boolean): 'done' | 'current' | 'upcoming' {
  return reached ? 'done' : 'upcoming';
}

// stage(isCurrent, isDone) => the stage is the active one when isCurrent, done when isDone.
function stage(isCurrent: boolean, isDone: boolean): 'done' | 'current' | 'upcoming' {
  if (isDone) return 'done';
  if (isCurrent) return 'current';
  return 'upcoming';
}

// Buyer-facing order tracking timeline. Reads the real order status from the DB (via the order
// detail the parent already loaded) — no manual Order ID entry, no public tracking page. The
// parent enforces ownership (the buyer can only open their own orders).
export function OrderTracking({ order }: { order: TrackingOrder }) {
  const stages = buildStages(order);

  return (
    <div className="card space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1 font-headline text-[16px] font-semibold">
          <Icon name="track_changes" className="text-[18px] text-electric-blue" />
          Order Tracking
        </h3>
        <HelpIcon to="buyer-order-tracking" label="How order tracking works" />
      </div>

      <ol className="flex flex-col">
        {stages.map((stage, i) => {
          const isLast = i === stages.length - 1;
          return (
            <li key={stage.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                    stage.state === 'done' ? 'bg-success text-white'
                      : stage.state === 'current' ? 'bg-electric-blue text-white'
                      : 'bg-surface-low text-on-surface-variant'
                  }`}
                >
                  <Icon
                    name={stage.state === 'done' ? 'check' : stage.icon}
                    className="text-[16px]"
                  />
                </span>
                {!isLast && (
                  <span className={`mt-1 w-px flex-1 ${stage.state === 'done' ? 'bg-success/40' : 'bg-outline-variant'}`} aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 pb-4">
                <div className="flex items-center gap-2">
                  <p className={`text-sm font-semibold ${stage.state === 'upcoming' ? 'text-on-surface-variant' : 'text-on-surface'}`}>
                    {stage.label}
                  </p>
                  {stage.state === 'current' && (
                    <span className="rounded-full bg-electric-blue/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-electric-blue">Current</span>
                  )}
                </div>
                {stage.meta && (
                  <p className="text-xs text-on-surface-variant">{stage.meta}</p>
                )}
                {stage.state === 'upcoming' && !stage.meta && (
                  <p className="text-xs text-on-surface-variant">Pending</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
