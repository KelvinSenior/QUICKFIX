# 0003: When customers pay, and how professionals are paid

- Status: Proposed. Adopted as the default for Phases 5 and 6; product owner to confirm.
- Date: 2026-12-09

## Context
Professionals can reject requests, and quote-priced jobs have no price until the professional sets one. Disputes and refunds must be manageable, and the platform takes a configurable commission.

## Decision
1. **Payment happens after the professional accepts.** Quote-priced jobs get their price at acceptance. Rejected requests never take money, so there's nothing to refund. Card and MoMo bookings become `CONFIRMED` once the backend has verified the payment with Paystack. Cash bookings are confirmed at acceptance and settled on completion.
2. **The platform collects the money, and payouts happen after completion.** Paystack settles into the platform account. Each payment records:
   - the gross amount;
   - the commission rate used (copied at payment time);
   - the commission amount;
   - the gateway fee;
   - the professional's earning.

   These are also written as entries in an append-only ledger. Earnings become available once the job is completed and the dispute window has passed. They're then paid out through Paystack Transfers to Mobile Money or a bank account.

## Alternatives considered
- *Pay upfront at booking:* refunds on every rejection, and no way to handle quotes.
- *Paystack split payments with subaccounts:* the professional's share settles immediately, which makes refunds and dispute holds hard. Every professional would also need a verified subaccount before their first booking.

## Consequences
- The platform needs a payout operation (an admin-triggered transfer at first) and reconciliation.
- The ledger is the source of truth for earnings; balances are derived from it, never stored.
