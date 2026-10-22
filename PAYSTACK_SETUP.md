# Paystack test setup

The pricing catalog is unchanged: Plus is ₦2,500 monthly / ₦25,000 yearly and Pro is ₦5,000 monthly / ₦50,000 yearly. FinTrack uses recurring Paystack plans. The backend checks each configured plan against Paystack before checkout and sends the selected plan code with the transaction.

## Configure test mode

1. Copy `backend/.env.example` to `backend/.env`; keep `backend/.env` private.
   Set `VITE_API_URL` in the frontend environment to the backend origin (for example `http://localhost:5000` in development or your public HTTPS API origin in production). Vite embeds this value when building the frontend; rebuild after changing it.
2. Set `PAYSTACK_SECRET_KEY` to a Paystack **test** secret key, plus the callback URL and frontend origin for this environment.
3. In the Paystack dashboard's test mode, create four NGN plans with these exact amounts and intervals:
   - Plus monthly: ₦2,500, monthly
   - Plus yearly: ₦25,000, annually
   - Pro monthly: ₦5,000, monthly
   - Pro yearly: ₦50,000, annually
4. Copy each generated plan code into its matching `PAYSTACK_PLAN_*` variable. FinTrack cannot create or guess these codes. Checkout stays unavailable if a code or the provider's amount, currency, or interval does not match.
5. Set the Paystack webhook URL to `https://YOUR_BACKEND_HOST/api/payments/webhook`. Subscribe to `charge.success`, `invoice.update`, `subscription.create`, `subscription.not_renew`, `subscription.disable`, and `invoice.payment_failed`. The endpoint verifies the HMAC signature over the original request body and re-verifies successful charges through Paystack.
6. MongoDB transactions are used to apply a payment and subscription period atomically. Use a MongoDB replica set (including for local development).
7. Start the backend and frontend, sign in, choose Plus or Pro and an interval, and complete checkout with Paystack's test card details. The callback verifies the reference on the backend; check the dashboard plan after it reports success. Also test a cancelled/failed checkout and confirm the account remains on its current plan.

Recurring billing remains gated until the four test plan codes are configured. Before live use, create equivalent plans in Paystack live mode, replace the secret and plan codes with live values, configure the production webhook and callback URLs, and satisfy Paystack's live account requirements. Test the full flow in that environment before announcing live availability.
