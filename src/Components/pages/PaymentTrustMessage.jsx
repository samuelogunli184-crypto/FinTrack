import { LockKeyhole } from "lucide-react";

const PaymentTrustMessage = () => (
  <p className="payment-trust-message">
    <LockKeyhole size={14} strokeWidth={1.8} aria-hidden="true" />
    <span>Payments are securely processed by Paystack.</span>
  </p>
);

export default PaymentTrustMessage;
