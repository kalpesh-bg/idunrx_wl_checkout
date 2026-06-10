import { PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";

export interface StripeCardFormHandle {
  /**
   * Calls stripe.confirmPayment() with the Elements instance.
   * Returns the paymentIntentId on success, throws on failure.
   * Works for card, Apple Pay, Google Pay, Amazon Pay, Klarna — all methods.
   */
  confirmPayment: () => Promise<string>;
}

interface Props {
  disabled?: boolean;
}

/**
 * Single Stripe PaymentElement — handles all payment methods:
 * card, Apple Pay, Google Pay, Amazon Pay, Klarna, Link.
 *
 * The element reads payment_method_types from the PaymentIntent (set by the backend)
 * and renders the appropriate UI automatically.
 *
 * Usage: attach a ref, then call ref.current.confirmPayment() on form submit.
 */
const StripeCardForm = forwardRef<StripeCardFormHandle, Props>(({ disabled }, ref) => {
  const stripe = useStripe();
  const elements = useElements();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    async confirmPayment() {
      if (!stripe || !elements) {
        throw new Error("Stripe has not loaded yet. Please try again.");
      }

      setErrorMessage(null);

      // Submit the Elements form first (validates fields)
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setErrorMessage(submitError.message ?? "Please check your payment details.");
        throw new Error(submitError.message ?? "Validation failed");
      }

      // Build a clean return URL (strip any existing Stripe params)
      const returnUrl = (() => {
        const url = new URL(window.location.href);
        ["payment_intent", "payment_intent_client_secret", "redirect_status"].forEach(
          (k) => url.searchParams.delete(k)
        );
        return url.toString();
      })();

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        // redirect: "if_required" means no redirect for card/wallet methods
        // that don't need 3DS redirect — Klarna/some banks may still redirect
        redirect: "if_required",
      });

      if (error) {
        setErrorMessage(error.message ?? "Payment failed. Please try again.");
        throw new Error(error.message ?? "Payment confirmation failed.");
      }

      if (!paymentIntent || paymentIntent.status !== "succeeded") {
        const msg = paymentIntent?.status
          ? `Payment status: ${paymentIntent.status}. Please try again.`
          : "Payment confirmation failed.";
        setErrorMessage(msg);
        throw new Error(msg);
      }

      return paymentIntent.id;
    },
  }));

  return (
    <div className="space-y-3">
      {/* Single element — renders card, Apple Pay, Google Pay, Klarna, Amazon Pay */}
      <PaymentElement
        options={{
          layout: {
            type: "accordion",
            defaultCollapsed: false,
            radios: true,
            spacedAccordionItems: true,
          },
          wallets: {
            applePay: "auto",
            googlePay: "auto",
          },
          paymentMethodOrder: [
            "card",
            "google_pay",
            "apple_pay",
            "amazon_pay",
            "klarna",
            "link",
          ],
        }}
      />

      {errorMessage && (
        <div ref={errorRef} className="text-red-500 text-sm mt-2 px-1">
          {errorMessage}
        </div>
      )}
    </div>
  );
});

StripeCardForm.displayName = "StripeCardForm";
export default StripeCardForm;
