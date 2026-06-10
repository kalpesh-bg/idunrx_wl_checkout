import { useEffect, useState } from "react";
import { useStripe, PaymentRequestButtonElement } from "@stripe/react-stripe-js";
import type { PaymentRequest } from "@stripe/stripe-js";

interface Props {
  /** Amount in dollars (e.g. 899.00) — converted to cents internally */
  amountDollars: number;
  label: string;
  /**
   * Called when the user approves a wallet payment (Apple Pay / Google Pay / etc).
   * Receives the paymentMethodId from Stripe and a complete() callback that
   * MUST be called after order submission to close the native payment sheet.
   */
  onPaymentMethod: (
    paymentMethodId: string,
    complete: (status: "success" | "fail") => void
  ) => Promise<void>;
  /** Called with true when a wallet method (Apple/Google Pay) is available in this browser */
  onAvailable?: (available: boolean) => void;
  disabled?: boolean;
}

/**
 * Renders a Stripe Payment Request Button that automatically surfaces:
 *   • Apple Pay   — Safari on iOS/macOS with a card in Wallet
 *   • Google Pay  — Chrome/Edge on Android or desktop
 *   • Link / browser-saved cards — where available
 *
 * Returns null when the current device/browser supports none of these,
 * so the card form is always shown as a fallback.
 */
const StripePaymentRequestButton = ({
  amountDollars,
  label,
  onPaymentMethod,
  onAvailable,
  disabled,
}: Props) => {
  const stripe = useStripe();
  const [paymentRequest, setPaymentRequest] = useState<PaymentRequest | null>(null);

  useEffect(() => {
    if (!stripe || amountDollars <= 0) return;

    const pr = stripe.paymentRequest({
      country: "US",
      currency: "usd",
      total: {
        label,
        amount: Math.round(amountDollars * 100),
      },
      requestPayerName: true,
      requestPayerEmail: true,
    });

    pr.canMakePayment().then((result) => {
      if (result) {
        setPaymentRequest(pr);
        onAvailable?.(true);
      } else {
        onAvailable?.(false);
      }
    });

    const handler = async (ev: any) => {
      try {
        await onPaymentMethod(ev.paymentMethod.id, (status: "success" | "fail") => {
          ev.complete(status);
        });
      } catch {
        ev.complete("fail");
      }
    };

    pr.on("paymentmethod", handler);
    return () => { pr.off("paymentmethod", handler); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stripe, amountDollars, label]);

  if (!paymentRequest) return null;

  return (
    <PaymentRequestButtonElement
      options={{
        paymentRequest,
        style: {
          paymentRequestButton: {
            type: "buy",
            theme: "dark",
            height: "56px",
          },
        },
      }}
      onClick={(e) => { if (disabled) e.preventDefault(); }}
    />
  );
};

export default StripePaymentRequestButton;
