import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import CheckOutHeader from "@/components/CheckOutHeader";
import LowStockBanner from "@/components/LowStockBanner";
import { useCheckoutFlow } from "@/context/CheckoutFlowContext";
import CheckoutFooter from "./questions/checkout-footer";
import StripeCardForm, { type StripeCardFormHandle } from "@/components/StripeCardForm";
import tirzepatideImage from "@/assets/product_image.png";
import semaglutideImage from "@/assets/product_image.png";
import { parseProductPrice } from "@/lib/checkoutHelpers";
import { affiliateSearchForNavigate } from "@/lib/affiliateTracking";

// Stripe publishable key from .env
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string);

// Brand appearance — matches project colors
const stripeAppearance = {
  theme: "stripe" as const,
  variables: {
    colorPrimary: "#c8ad68",
    colorBackground: "#ffffff",
    colorText: "#0f172a",
    colorDanger: "#ef4444",
    fontFamily: "system-ui, sans-serif",
    borderRadius: "8px",
  },
  rules: {
    ".Input": { border: "1px solid #e2e8f0", padding: "12px 16px" },
    ".Input:focus": {
      border: "1px solid #c8ad68",
      boxShadow: "0 0 0 3px rgba(200,173,104,0.2)",
    },
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Inner component — rendered inside <Elements> so useStripe/useElements work
// ─────────────────────────────────────────────────────────────────────────────
const PaymentInner = ({
  onPlanChange: _onPlanChange,
}: {
  onPlanChange: (plan: string) => Promise<void>;
}) => {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { toast } = useToast();
  const bootOnce = useRef(false);

  const stripeCardRef = useRef<StripeCardFormHandle>(null);

  const {
    isHydrated,
    tryRestoreFromStorage,
    medicationType,
    selectedPlan,
    isSubmitting,
    calculateFinalPrice,
    getPricePerDay,
    appliedCoupon,
    validateOrderBeforePayment,
    submitOrder,
    productDisplayName,
    getPlanShippingInterval,
  } = useCheckoutFlow();

  useEffect(() => {
    if (bootOnce.current) return;
    bootOnce.current = true;
    window.scrollTo(0, 0);
    if (!isHydrated) {
      if (!tryRestoreFromStorage()) {
        navigate({ pathname: "/", search: affiliateSearchForNavigate(search) });
      }
    }
  }, [isHydrated, tryRestoreFromStorage, navigate, search]);

  const handlePay = useCallback(async () => {
    if (!validateOrderBeforePayment()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields correctly.",
        variant: "destructive",
      });
      return;
    }

    let paymentIntentId: string;
    try {
      paymentIntentId = await stripeCardRef.current!.confirmPayment();
    } catch (err) {
      toast({
        title: "Payment Failed",
        description:
          err instanceof Error ? err.message : "Your payment could not be processed. Please try again.",
        variant: "destructive",
      });
      return;
    }

    await submitOrder(undefined, paymentIntentId);
  }, [validateOrderBeforePayment, submitOrder, toast]);

  if (!isHydrated) return null;

  const productData = {
    name: productDisplayName,
    plans: {
      monthly: { shippingInterval: getPlanShippingInterval("monthly") },
      "3-month": { shippingInterval: getPlanShippingInterval("3-month") },
      "6-month": { shippingInterval: getPlanShippingInterval("6-month") },
      "12-month": { shippingInterval: getPlanShippingInterval("12-month") },
    },
  };

  return (
    <main role="main" id="main-content">
      <div className="min-h-screen w-full bg-white py-1 px-0 md:px-3 lg:px-4">
        <CheckOutHeader />

        {/* Progress bar */}
        <section className="w-full max-w-xl m-auto py-2 px-2 md:px-0 pt-4 pb-0">
          <div className="mx-auto mb-2 md:mb-3">
            <div className="flex items-center justify-between text-xs md:text-sm font-semibold">
              <div className="flex-1 text-center">
                <p className="text-green-700">Approval</p>
                <div className="mt-1 h-[4px] bg-green-700" />
              </div>
              <div className="flex-1 text-center">
                <p className="text-green-700">Shipping</p>
                <div className="mt-1 h-[4px] bg-green-700" />
              </div>
              <div className="flex-1 text-center">
                <p className="text-green-700">Payment</p>
                <div className="mt-1 h-[4px] bg-green-700" />
              </div>
            </div>
          </div>
          <LowStockBanner />
        </section>

        {/* Order summary card */}
        <div className="px-2 md:px-0">
          <Card className="max-w-xl m-auto px-2 p-4 md:pt-4 pb-2 md:pb-3 bg-secondary/50 rounded-sm border-2 border-primary/30 md:px-8">
            <section className="w-full">
              <div className="mx-auto md:px-0">
                <div className="flex flex-wrap md:flex-row items-start gap-3 lg:gap-3">
                  <div className="flex-shrink-0 flex justify-center md:justify-start">
                    <img
                      src={medicationType === "semaglutide" ? semaglutideImage : tirzepatideImage}
                      alt=""
                      className="h-36 w-auto md:h-36 object-contain"
                    />
                  </div>
                  <div className="flex-1 text-left">
                    <div className="flex items-center justify-between">
                      <h2 className="flex text-xl md:text-xl font-bold text-slate-900">
                        {productData.name}
                      </h2>
                      <div className="flex-shrink-0 text-right">
                        <p className="text-xl font-bold text-slate-900 leading-none">
                          ${getPricePerDay()}
                          <span className="text-[11px] md:text-xs text-slate-900 mt-1">/day</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex-1 text-left">
                      <p className="text-[11px] md:text-xs text-slate-500 leading-snug">
                        {productData.plans[selectedPlan as keyof typeof productData.plans].shippingInterval}
                      </p>
                      <div className="h-px w-full bg-slate-200 my-2 md:my-2" />
                      <div>
                        <div className="w-full flex items-center justify-between text-xs">
                          <span className="capitalize">{selectedPlan} Plan</span>
                          <span className="text-slate-600">${calculateFinalPrice().subtotal}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span>Discount</span>
                          <span className="font-semibold text-green-700">INCLUDED</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span>Online Clinician Visit</span>
                          <span className="text-slate-500">
                            <span className="line-through mr-1">$49.00</span>
                            <span className="font-semibold text-green-700">INCLUDED</span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span>Shipping 1-5 days from approval</span>
                          <span className="text-slate-500">
                            <span className="line-through mr-1">$19.99</span>
                            <span className="font-semibold text-green-700">INCLUDED</span>
                          </span>
                        </div>
                        {appliedCoupon && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold">Coupon activated</span>
                            <span className="font-bold text-green-700">
                              {appliedCoupon.discount_percent &&
                                parseFloat(appliedCoupon.discount_percent) > 0 && (
                                  <>-{appliedCoupon.discount_percent}%</>
                                )}
                              {appliedCoupon.discount_amount &&
                                parseFloat(appliedCoupon.discount_amount) > 0 && (
                                  <>-${appliedCoupon.discount_amount}</>
                                )}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            <div className="space-y-1">
              <section className="w-full">
                <div className="text-slate-800 text-sm md:text-sm">
                  <div className="h-px w-full bg-slate-200 my-2 md:my-2" />
                  <div className="flex items-center justify-between">
                    <p className="text-xl md:text-xl font-bold text-slate-900">Total Due</p>
                    <p className="text-xl md:text-xl font-bold text-slate-900">
                      ${calculateFinalPrice().total}
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </Card>
        </div>

        {/* Payment details */}
        <div className="w-full max-w-xl m-auto px-2 md:px-0 pt-4">
          <div className="mb-2">
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
              &nbsp;Payment Details
            </h1>
            <p className="text-sm md:text-base text-slate-900">
              &nbsp;&nbsp;Secure checkout • SSL encrypted
            </p>
          </div>

          <Card className="p-4 md:p-4 border-2 md:border-2 border-y-2 border-x-2 md:border-x-2 border-primary/30 bg-secondary/50 rounded-xl md:rounded-xl">
            {/*
              PaymentElement inside — automatically shows:
              - Card fields
              - Apple Pay (Safari/iOS on HTTPS)
              - Google Pay (Chrome on HTTPS)
              - Amazon Pay, Klarna (if enabled on Stripe account)
            */}
            <StripeCardForm ref={stripeCardRef} disabled={isSubmitting} />
          </Card>

          <div className="pt-4">
            <Button
              variant="checkout"
              type="button"
              size="lg"
              className="w-full"
              disabled={isSubmitting}
              onClick={() => void handlePay()}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none animate-shine bg-[linear-gradient(110deg,transparent_35%,rgba(255,255,255,0.5)_50%,transparent_65%)] bg-[length:200%_100%]"
              />
              {isSubmitting ? "Processing..." : "Complete Secure Checkout"}
            </Button>
          </div>

          <div className="flex items-center justify-center gap-2 text-sm text-gray-700 pt-2 md:pt-3">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-medium">Secured by Stripe &amp; 256-bit SSL encryption</span>
          </div>

          <p className="text-xs text-slate-700 text-center leading-5 pt-2 px-2">
            <span className="font-semibold underline underline-offset-2">
              Your card will only be charged if a licensed provider approves your prescription.
            </span>
            <br />
            By completing checkout, you agree to our{" "}
            <a
              href="https://www.idunrx.com/terms/"
              className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-sm"
            >
              Terms
            </a>{" "}
            and authorize recurring payments according to your selected plan.
          </p>
        </div>
      </div>

      <CheckoutFooter />
    </main>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Outer wrapper — fetches clientSecret first, then mounts Elements with it.
// Also handles Stripe redirect returns (Amazon Pay, some 3DS flows).
// ─────────────────────────────────────────────────────────────────────────────
const Payment = () => {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [processingRedirect, setProcessingRedirect] = useState(false);
  const fetchedRef = useRef(false);

  const { isHydrated, createStripePaymentIntent, submitOrder, tryRestoreFromStorage, loadingProducts, medicationProducts } = useCheckoutFlow();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Tracks if we came back from a Stripe redirect (Amazon Pay, Klarna, etc.)
  const [pendingRedirectIntentId, setPendingRedirectIntentId] = useState<string | null>(null);
  const [pendingRedirectSecret, setPendingRedirectSecret] = useState<string | null>(null);

  useEffect(() => {
    if (fetchedRef.current) return;

    // ── Detect Stripe redirect return FIRST — before waiting for isHydrated ──
    const urlParams = new URLSearchParams(window.location.search);
    const returnedSecret = urlParams.get("payment_intent_client_secret");
    const returnedPaymentIntentId = urlParams.get("payment_intent");
    const redirectStatus = urlParams.get("redirect_status");

    if (returnedSecret && returnedPaymentIntentId) {
      fetchedRef.current = true;

      // Clean Stripe params from URL immediately
      const cleanUrl = new URL(window.location.href);
      ["payment_intent", "payment_intent_client_secret", "redirect_status"].forEach(
        (k) => cleanUrl.searchParams.delete(k)
      );
      window.history.replaceState({}, "", cleanUrl.toString());

      if (redirectStatus === "succeeded") {
        // Restore checkout state from sessionStorage so products get fetched
        tryRestoreFromStorage();
        setProcessingRedirect(true);
        // Store the intent ID — will be submitted once products are loaded (see effect below)
        setPendingRedirectIntentId(returnedPaymentIntentId);
        setPendingRedirectSecret(returnedSecret);
        return;
      } else if (redirectStatus === "requires_payment_method") {
        tryRestoreFromStorage();
        toast({
          title: "Payment Not Completed",
          description: "Your payment was not completed. Please try a different payment method.",
          variant: "destructive",
        });
        setClientSecret(returnedSecret);
        return;
      } else {
        tryRestoreFromStorage();
        setClientSecret(returnedSecret);
        return;
      }
    }

    // ── Normal flow — wait for hydration then create PaymentIntent ──
    if (!isHydrated) return;
    fetchedRef.current = true;

    createStripePaymentIntent()
      .then((cs) => setClientSecret(cs))
      .catch((err) => {
        console.error("PaymentIntent fetch error:", err);
        setIntentError(
          err instanceof Error
            ? err.message
            : "Payment setup failed. Please refresh and try again."
        );
      });
  }, [isHydrated, createStripePaymentIntent, submitOrder, toast, navigate, tryRestoreFromStorage]);

  // ── Fire submitOrder once products are loaded after a redirect ──
  useEffect(() => {
    if (!pendingRedirectIntentId) return;
    if (!isHydrated || loadingProducts || medicationProducts.length === 0) return;

    submitOrder(undefined, pendingRedirectIntentId)
      .catch((err) => {
        console.error("Order submission after redirect failed:", err);
        toast({
          title: "Order Failed",
          description:
            err instanceof Error
              ? err.message
              : "Payment succeeded but order creation failed. Please contact support.",
          variant: "destructive",
        });
        setProcessingRedirect(false);
        setClientSecret(pendingRedirectSecret);
        setPendingRedirectIntentId(null);
        setPendingRedirectSecret(null);
      });
  }, [pendingRedirectIntentId, isHydrated, loadingProducts, medicationProducts, submitOrder, toast, pendingRedirectSecret]);

  // Redirect payment succeeded — calling createOrder_stripe, show spinner
  if (processingRedirect) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Confirming your order...</span>
        </div>
      </div>
    );
  }

  if (intentError) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <p className="text-red-500 font-medium mb-4">{intentError}</p>
          <button
            className="text-sm underline text-slate-600"
            onClick={() => window.location.reload()}
          >
            Refresh and try again
          </button>
        </div>
      </div>
    );
  }

  if (!clientSecret) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Setting up secure payment...</span>
        </div>
      </div>
    );
  }

  return (
    <Elements
      key={clientSecret}
      stripe={stripePromise}
      options={{ clientSecret, appearance: stripeAppearance }}
    >
      <PaymentInner onPlanChange={async () => {}} />
    </Elements>
  );
};

export default Payment;
