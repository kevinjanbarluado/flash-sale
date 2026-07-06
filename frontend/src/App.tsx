import { useCallback, useEffect, useState } from 'react';
import {
  attemptPurchase,
  fetchPurchaseStatus,
  fetchSaleStatus,
  type PurchaseResult,
  type SaleStatus,
} from './api';
import { userIdValidationMessage, validateUserId } from './validation';
import sneakerImage from './assets/images/sneaker.jpg';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function phaseLabel(phase: SaleStatus['phase']): string {
  switch (phase) {
    case 'upcoming':
      return 'Starting Soon';
    case 'active':
      return 'Live Now';
    case 'ended':
      return 'Ended';
  }
}

function purchaseMessage(result: PurchaseResult): { type: 'success' | 'error' | 'info'; text: string } {
  if (result.success) {
    return { type: 'success', text: `Success! Your reference number is ${result.orderId}` };
  }

  const messages: Record<string, string> = {
    sale_not_started: 'The sale has not started yet.',
    sale_ended: 'The sale has ended.',
    sold_out: 'Sold out! All items have been claimed.',
    already_purchased: 'You have already purchased this item.',
    invalid_user: 'Please enter a valid user identifier.',
  };

  return { type: 'info', text: messages[result.reason] ?? result.reason };
}

export default function App() {
  const [status, setStatus] = useState<SaleStatus | null>(null);
  const [statusFetchedAt, setStatusFetchedAt] = useState(0);
  const [, setTick] = useState(0);
  const [userId, setUserId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const data = await fetchSaleStatus();
      setStatus(data);
      setStatusFetchedAt(Date.now());
      setError(null);
    } catch {
      setError('Unable to reach the server. Is the backend running?');
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    const interval = setInterval(() => void refreshStatus(), 3000);
    return () => clearInterval(interval);
  }, [refreshStatus]);

  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  async function handleBuy() {
    const validationError = validateUserId(userId);
    if (validationError) {
      setFeedback({ type: 'error', text: userIdValidationMessage(validationError) });
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const result = await attemptPurchase(userId.trim());
      setFeedback(purchaseMessage(result));
      await refreshStatus();

      if (result.success) {
        const purchaseStatus = await fetchPurchaseStatus(userId.trim());
        if (purchaseStatus.purchasedAt) {
          setFeedback({
            type: 'success',
            text: `Success! Reference ${purchaseStatus.orderId} secured at ${formatDate(purchaseStatus.purchasedAt)}`,
          });
        }
      }
    } catch {
      setFeedback({ type: 'error', text: 'Purchase request failed. Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckStatus() {
    const validationError = validateUserId(userId);
    if (validationError) {
      setFeedback({ type: 'error', text: userIdValidationMessage(validationError) });
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const result = await fetchPurchaseStatus(userId.trim());
      if (result.purchased) {
        setFeedback({
          type: 'success',
          text: `You have a confirmed order — reference ${result.orderId}${result.purchasedAt ? ` from ${formatDate(result.purchasedAt)}` : ''}.`,
        });
      } else {
        setFeedback({ type: 'info', text: 'No purchase found for this user.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Could not check purchase status.' });
    } finally {
      setLoading(false);
    }
  }

  const soldPercent = status
    ? Math.round(((status.totalStock - status.remainingStock) / status.totalStock) * 100)
    : 0;

  const soldOut = status != null && status.remainingStock === 0;
  const saleOpen = status?.phase === 'active' && !soldOut;

  const serverNowMs = status
    ? new Date(status.serverTime).getTime() + (Date.now() - statusFetchedAt)
    : Date.now();

  const countdownTargetMs =
    status?.phase === 'upcoming'
      ? new Date(status.startTime).getTime()
      : status
        ? new Date(status.endTime).getTime()
        : 0;

  const countdownMs = status ? Math.max(0, countdownTargetMs - serverNowMs) : 0;
  const countdownLabel =
    status?.phase === 'upcoming' ? 'Sale starts in' : status?.phase === 'active' ? 'Sale ends in' : 'Sale ended';

  const lowStock = status != null && status.remainingStock > 0 && status.remainingStock <= Math.max(3, status.totalStock * 0.2);
  const almostGone = status != null && soldPercent >= 70;

  return (
    <>
      {status?.phase === 'active' && !soldOut && (
        <div className="urgency-bar">
          <span className="live-dot" aria-hidden />
          FLASH SALE LIVE — {status.remainingStock} left, going fast
        </div>
      )}

      <header className="site-header">
        <div className="brand">
          <div className="brand-icon">FS</div>
          Flash Sale
        </div>
        <span className={`header-tag ${status?.phase === 'active' ? 'live' : ''}`}>
          {status?.phase === 'active' ? '● Live Drop' : 'Exclusive Drop'}
        </span>
      </header>

      <div className="page">
        <header className="hero">
          <p className="eyebrow"> Limited time only</p>
          <h1>
            Grab your Exclusive
            <br />
            <span className="accent">{status?.productName ?? 'Flash Sale'}</span>
          </h1>
          <p className="subtitle">
            One item per customer. First come, first served — when it's gone, it's gone.
          </p>
        </header>

        {error && <div className="banner error">{error}</div>}

        {status && (
          <>
            <section className={`countdown-banner ${status.phase}`} aria-live="polite">
              <span className="countdown-label">{countdownLabel}</span>
              <span className="countdown-digits">{status.phase === 'ended' ? '00:00:00' : formatCountdown(countdownMs)}</span>
              {status.phase === 'active' && (
                <span className="countdown-sub">Don't miss out, stock is limited</span>
              )}
              {status.phase === 'upcoming' && (
                <span className="countdown-sub">Get ready — the drop opens soon</span>
              )}
            </section>

            <div className="product-shot">
              <img
                src={sneakerImage}
                alt={status.productName}
                className="product-image"
              />
            </div>

            <section className="card status-card">
              <div className="status-row">
                <span className={`badge ${status.phase} ${status.phase === 'active' ? 'pulse' : ''}`}>
                  {phaseLabel(status.phase)}
                </span>
                <span className={`stock ${almostGone ? 'urgent' : ''}`}>
                  {soldOut
                    ? 'Sold out'
                    : lowStock
                      ? `Only ${status.remainingStock} left!`
                      : `${status.remainingStock} / ${status.totalStock} remaining`}
                </span>
              </div>

              <div className="progress-wrap">
                <div className="progress-labels">
                  <span>{soldPercent}% claimed</span>
                  <span>{status.remainingStock} units left</span>
                </div>
                <div className="progress">
                  <div
                    className={`progress-bar ${almostGone ? 'urgent' : ''}`}
                    style={{ width: `${soldPercent}%` }}
                  />
                </div>
              </div>

              <dl className="meta">
                <div>
                  <dt>Starts</dt>
                  <dd>{formatDate(status.startTime)}</dd>
                </div>
                <div>
                  <dt>Ends</dt>
                  <dd>{formatDate(status.endTime)}</dd>
                </div>
                <div>
                  <dt>Server time</dt>
                  <dd>{formatDate(new Date(serverNowMs).toISOString())}</dd>
                </div>
              </dl>
            </section>
          </>
        )}

        <section className="card action-card">
          <input
            id="userId"
            type="text"
            placeholder="Enter your username or email"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            disabled={loading}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && saleOpen && !loading) void handleBuy();
            }}
          />

          <div className="actions">
            <button
              className={`primary ${saleOpen ? 'flash-cta' : ''}`}
              onClick={() => void handleBuy()}
              disabled={loading || !saleOpen}
            >
              {loading ? 'Processing...' : saleOpen ? 'Buy Now — Secure Yours' : 'Buy Now'}
            </button>
            <button className="secondary" onClick={() => void handleCheckStatus()} disabled={loading}>
              Check My Order
            </button>
          </div>

          {status?.phase === 'upcoming' && (
            <p className="hint">The sale is not open yet. Watch the countdown above.</p>
          )}
          {status?.phase === 'ended' && (
            <p className="hint">This flash sale has ended.</p>
          )}
          {status?.phase === 'active' && status.remainingStock === 0 && (
            <p className="hint">All units have been sold — this drop is closed.</p>
          )}
        </section>

        {feedback && <div className={`banner ${feedback.type}`}>{feedback.text}</div>}
      </div>
    </>
  );
}
