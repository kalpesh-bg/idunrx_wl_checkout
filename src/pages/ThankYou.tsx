import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Check, Info } from "lucide-react";
import logo from "@/assets/black_logo.png";
import {
  IMPACT_EVENT_INITIAL_PURCHASE,
  loadImpactOrderContext,
  trackImpactConversion,
  type ImpactConversionInput,
} from "@/lib/impactCom";

const ONBOARDING_INTAKE_STORAGE_KEY = "checkout-intake-state";

type StoredIntakeShape = {
  orderId?: string | number;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  state?: string;
  intakeDobMonth?: string;
  intakeDobDay?: string;
  intakeDobYear?: string;
  sex?: string;
  heightFiFeet?: string;
  heightFiInches?: string;
  weightLbs?: string;
  goalWeight?: string;
};

function readStoredIntake(): StoredIntakeShape | null {
  try {
    const raw = localStorage.getItem(ONBOARDING_INTAKE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredIntakeShape;
  } catch {
    return null;
  }
}

const ThankYou = () => {
  const location = useLocation();
  const impactTrackedRef = useRef(false);
  const [storedIntake, setStoredIntake] = useState<StoredIntakeShape | null>(
    null,
  );

  useEffect(() => {
    setStoredIntake(readStoredIntake());
  }, []);

  const email =
    (location.state?.email as string | undefined) ||
    storedIntake?.email ||
    "your email";

  const orderIdFromNav = location.state?.orderId as string | number | undefined;
  const orderId =
    orderIdFromNav != null && String(orderIdFromNav).trim() !== ""
      ? orderIdFromNav
      : storedIntake?.orderId;

  const orderSuccessful =
    orderId !== undefined &&
    orderId !== null &&
    String(orderId).trim() !== "";

  const orderAmount = location.state?.amount as number | undefined;
  const currency = (location.state?.currency as string) || "USD";
  const productId = location.state?.productId as string | number | undefined;

  const impactTracking =
    (location.state?.impactTracking as ImpactConversionInput | undefined) ||
    loadImpactOrderContext();

  const handleCompleteIntake = () => {
    window.location.href = "https://member.idunrx.com/";
  };

  useEffect(() => {
    window.scrollTo(0, 0);

    const w = window as Window & {
      sendInflektionEvent?: (
        eventId: number,
        em: string,
        payload?: Record<string, unknown>,
      ) => void;
      sendInflektionConversion?: (payload: Record<string, unknown>) => void;
    };

    if (w.sendInflektionEvent && email && orderSuccessful) {
      w.sendInflektionEvent(328, email, { transaction_id: String(orderId) });
    }

    if (
      w.sendInflektionConversion &&
      email &&
      orderSuccessful &&
      orderAmount != null &&
      productId != null
    ) {
      w.sendInflektionConversion({
        amount: orderAmount,
        currency,
        order_id: String(orderId),
        email,
        items: [
          {
            ps: String(productId),
            p: orderAmount,
            qty: 1,
          },
        ],
      });
    }
  }, [email, orderId, orderSuccessful, orderAmount, currency, productId]);

  useEffect(() => {
    const resolvedOrderId =
      impactTracking?.orderId || orderIdFromNav || storedIntake?.orderId;
    if (
      impactTracking &&
      resolvedOrderId &&
      !impactTrackedRef.current &&
      orderSuccessful
    ) {
      impactTrackedRef.current = true;
      void trackImpactConversion({
        ...impactTracking,
        orderId: resolvedOrderId,
        email: impactTracking.email || email,
        eventId: IMPACT_EVENT_INITIAL_PURCHASE,
      });
    }
  }, [impactTracking, orderIdFromNav, storedIntake?.orderId, orderSuccessful, email]);

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-white rounded-2xl border border-[#e8e2d6] shadow-lg p-8 md:p-10">
        <div className="flex flex-col items-center text-center">

          {/* Logo */}
          <div className="mb-8">
            <img src={logo} alt="IDUN RX" className="h-10 object-contain" />
          </div>

          {/* Check + Heading */}
          <div className="flex items-start gap-3 mb-5 text-left">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#c8ad68] shadow-sm">
              <Check className="h-5 w-5 text-white stroke-[3]" aria-hidden />
            </div>
            <h1 className="text-[1.45rem] font-black leading-snug text-gray-900">
              Payment received.<br />
              Thanks for your order!
            </h1>
          </div>

          {/* Sub-heading */}
          <h2 className="text-base font-bold text-gray-900 mb-3">
            You&apos;re almost there!
          </h2>

          {/* Description */}
          <p className="text-sm leading-relaxed text-gray-500 mb-6 px-1">
            Go to the member portal to complete your intake so we can process
            your prescription and get your medication to you.
          </p>

          {/* Important box — always shown */}
          <div className="w-full flex items-start gap-3 bg-[#faf8f2] border border-[#e8dfc8] rounded-xl p-4 mb-6 text-left">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#c8ad68]">
              <Info className="h-3.5 w-3.5 text-[#c8ad68]" aria-hidden />
            </div>
            <p className="text-sm text-gray-700 leading-snug">
              <span className="font-bold text-[#c8ad68]">Important:</span>{" "}
              Go to the member portal and complete your medical intake so we
              can send your medication.
            </p>
          </div>

          {/* CTA Button — always shown */}
          <button
            type="button"
            onClick={handleCompleteIntake}
            className="w-full bg-[#c8ad68] hover:bg-[#b89a55] text-white font-bold uppercase tracking-[0.12em] text-sm py-5 rounded-xl transition-colors duration-200 shadow-md"
          >
            Go to Member Portal
          </button>

          <p className="mt-4 text-xs text-gray-500 leading-relaxed px-2">
            Log in to the member portal to complete your intake—most people
            finish in under 3 minutes.
          </p>

          {/* Divider + Footer */}
          <div className="mt-8 w-full border-t border-[#c8ad68]/40 pt-5 text-xs text-gray-400 text-center">
            Questions?{" "}
            <a
              href="mailto:support@idunrx.com"
              className="text-[#c8ad68] font-medium hover:underline underline-offset-2"
            >
              support@idunrx.com
            </a>
            <p className="mt-1">We respond during business hours, M—F.</p>
          </div>

        </div>
      </div>
    </div>
  );
};

export default ThankYou;
