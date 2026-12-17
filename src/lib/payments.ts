/**
 * ============================================================
 *  ONLINE PAYMENTS: placeholder for Stripe (not switched on yet)
 * ============================================================
 *
 * Today, families send an inquiry and staff follow up by phone or email.
 * When you're ready to take payments online, this is where it goes:
 *
 *  1. Create a Stripe account and add STRIPE_SECRET_KEY and
 *     STRIPE_WEBHOOK_SECRET to your environment variables.
 *  2. `npm install stripe`, then fill in createPlotCheckout() below to make a
 *     Stripe Checkout Session for the plot's price (plots.price_cents), with
 *     the plot id and cemetery id in the session's metadata.
 *  3. Add a webhook route (e.g. src/app/api/stripe/webhook/route.ts) that,
 *     on "checkout.session.completed", marks the plot as "sold", saves the
 *     buyer as owner_name, and records the payment.
 *  4. For many cemeteries, use Stripe Connect so each cemetery is paid into
 *     its own bank account.
 *  5. Set PAYMENTS_ENABLED to true. The "Buy online" button then appears on
 *     available plots on the public page (see PublicPlotPanel).
 */
export const PAYMENTS_ENABLED = false;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function createPlotCheckout(input: { cemeteryId: string; plotId: string }): Promise<string> {
  throw new Error("Online payments are not set up yet.");
}
