import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useToast } from "@/hooks/use-toast";
import productCatalog from "@/assets/products.json";
import {
  formatPriceValue,
  getMarketingTotalSavingsUsd,
  getProductByPlanmedberri,
  getCatalogSavingsVsMonthly,
  normalizeStateCode,
  parseProductPrice,
  createOrderCardType,
  parseCreateOrderResponse,
  planMonths,
  getProductCategoryForTracking,
} from "@/lib/checkoutHelpers";
import {
  identifyImpactUser,
  saveImpactOrderContext,
  type ImpactConversionInput,
} from "@/lib/impactCom";
import {
  formatDateOfBirthForYourCoach,
  parseCreateOrderResult,
  registerYourCoachAfterOrder,
} from "@/lib/yourCoachRegister";

const STORAGE_KEY = "benalign_checkout_flow_v1";

type AntiAgingMedicationType =
  | "sermorelin"
  | "b12"
  | "metformin"
  | "glutathione"
  | "sirolimus"
  | "nad-nasal"
  | "nad-injection"
  | "pt-141"
  | "ldn";

export type MedicationType =
  | "semaglutide"
  | "tirzepatide"
  | AntiAgingMedicationType;

const ANTI_AGING_API_NAME_BY_MEDICATION: Record<AntiAgingMedicationType, string> = {
  sermorelin: "Sermorelin",
  b12: "b12",
  metformin: "Metformin",
  glutathione: "Glutathione",
  sirolimus: "Sirolimus",
  "nad-nasal": "NAD Nasal",
  "nad-injection": "NAD Injection",
  "pt-141": "PT-141",
  ldn: "LDN",
};

const PRODUCT_PARAM_TO_MEDICATION: Record<string, MedicationType> = {
  semaglutide: "semaglutide",
  tirzepatide: "tirzepatide",
  sermorelin: "sermorelin",
  b12: "b12",
  metformin: "metformin",
  glutathione: "glutathione",
  sirolimus: "sirolimus",
  "nad nasal": "nad-nasal",
  "nad-nasal": "nad-nasal",
  nadnasal: "nad-nasal",
  "nad injection": "nad-injection",
  "nad-injection": "nad-injection",
  nadinjection: "nad-injection",
  "pt 141": "pt-141",
  "pt-141": "pt-141",
  pt141: "pt-141",
  ldn: "ldn",
};

function sanitizeProductParam(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function parseMedicationTypeFromProductParam(
  rawProduct: string | null,
): MedicationType | null {
  if (!rawProduct) return null;
  const sanitized = sanitizeProductParam(rawProduct);
  return PRODUCT_PARAM_TO_MEDICATION[sanitized] ?? null;
}

export function isAntiAgingMedication(
  medicationType: MedicationType,
): medicationType is AntiAgingMedicationType {
  return medicationType in ANTI_AGING_API_NAME_BY_MEDICATION;
}

export interface QuestionnaireCheckoutState {
  medicationType: MedicationType;
  selectedDosage?: string;
  semaglutideProducts: any[];
  tirzepatideProducts: any[];
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  state?: string;
}

interface PersistedCheckout {
  medicationType: MedicationType;
  selectedPlan: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  state: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  zipCode: string;
  differentBilling: boolean;
  billingAddressLine1: string;
  billingAddressLine2: string;
  billingCity: string;
  billingState: string;
  billingZipCode: string;
  cardHolderName: string;
  couponCode: string;
  appliedCoupon: any | null;
  memberPrice: string | null;
}

type CheckoutFlowContextValue = {
  isHydrated: boolean;
  hydrateFromQuestionnaire: (data: QuestionnaireCheckoutState) => void;
  tryRestoreFromStorage: () => boolean;
  bootstrapFromSearchParams: (sp: URLSearchParams) => Promise<void>;
  medicationType: MedicationType;
  setMedicationType: (t: MedicationType) => void;
  semaglutideProducts: any[];
  tirzepatideProducts: any[];
  medicationProducts: any[];
  loadingProducts: boolean;
  selectedPlan: string;
  setSelectedPlan: (p: string) => void;
  firstName: string;
  setFirstName: (v: string) => void;
  lastName: string;
  setLastName: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  state: string;
  setState: (v: string) => void;
  cardNumber: string;
  setCardNumber: (v: string) => void;
  expiry: string;
  setExpiry: (v: string) => void;
  cvc: string;
  setCvc: (v: string) => void;
  addressLine1: string;
  setAddressLine1: (v: string) => void;
  addressLine2: string;
  setAddressLine2: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  zipCode: string;
  setZipCode: (v: string) => void;
  differentBilling: boolean;
  setDifferentBilling: (v: boolean) => void;
  billingAddressLine1: string;
  setBillingAddressLine1: (v: string) => void;
  billingAddressLine2: string;
  setBillingAddressLine2: (v: string) => void;
  billingCity: string;
  setBillingCity: (v: string) => void;
  billingState: string;
  setBillingState: (v: string) => void;
  billingZipCode: string;
  setBillingZipCode: (v: string) => void;
  cardHolderName: string;
  setCardHolderName: (v: string) => void;
  selectedProductId: number | null;
  setSelectedProductId: (id: number | null) => void;
  memberPrice: string | null;
  setMemberPrice: (v: string | null) => void;
  couponCode: string;
  setCouponCode: (v: string) => void;
  appliedCoupon: any | null;
  setAppliedCoupon: (v: any | null) => void;
  checkingCoupon: boolean;
  couponError: string;
  setCouponError: (v: string) => void;
  isSubmitting: boolean;
  errors: Record<string, string>;
  setErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  isEmailValid: boolean;
  setIsEmailValid: (v: boolean) => void;
  checkingMemberPrice: boolean;
  getProductByPlan: (planType: string) => any | null;
  calculateSavings: (planType: string) => number;
  calculateDiscountedPrice: (planType: string) => number | null;
  calculateFinalPrice: () => { subtotal: string; discount: string; total: string };
  getPricePerDay: () => string;
  getTotalSavingsDisplay: (planType: string) => number;
  getPlanShippingInterval: (planType: string) => string;
  productDisplayName: string;
  fetchSemaglutideProducts: () => Promise<void>;
  fetchTirzepatideProducts: () => Promise<void>;
  fetchAntiAgingProducts: (medication: AntiAgingMedicationType) => Promise<void>;
  checkCouponCode: () => Promise<void>;
  removeCoupon: () => void;
  validateEmail: (e: string) => boolean;
  validateContactForm: () => boolean;
  validateShippingForm: () => boolean;
  validateCardForm: () => boolean;
  validateOrderBeforePayment: () => boolean;
  checkMemberPrice: (userEmail: string) => Promise<void>;
  submitOrder: (
    planOverride?: string,
    /**
     * The Stripe PaymentIntent ID returned after stripe.confirmCardPayment() succeeds.
     * When provided, it is forwarded to the whitelabelmd createOrder API instead of raw card data.
     */
    stripePaymentIntentId?: string
  ) => Promise<void>;
  /**
   * Calls the whitelabelmd Stripe endpoint to create a PaymentIntent and returns its clientSecret.
   * Must be called before stripe.confirmCardPayment().
   */
  createStripePaymentIntent: (planOverride?: string) => Promise<string>;
  couponAutoAppliedRef: React.MutableRefObject<boolean>;
};

const CheckoutFlowContext = createContext<CheckoutFlowContextValue | null>(
  null,
);

export function CheckoutFlowProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [isHydrated, setIsHydrated] = useState(false);
  const [medicationType, setMedicationTypeState] =
    useState<MedicationType>("tirzepatide");
  const [semaglutideProducts, setSemaglutideProducts] = useState<any[]>([]);
  const [tirzepatideProducts, setTirzepatideProducts] = useState<any[]>([]);
  const [antiAgingProducts, setAntiAgingProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [selectedPlan, setSelectedPlan] = useState("12-month");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("");

  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [differentBilling, setDifferentBilling] = useState(false);
  const [billingAddressLine1, setBillingAddressLine1] = useState("");
  const [billingAddressLine2, setBillingAddressLine2] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [billingState, setBillingState] = useState("");
  const [billingZipCode, setBillingZipCode] = useState("");
  const [cardHolderName, setCardHolderName] = useState("");

  const [selectedProductId, setSelectedProductId] = useState<number | null>(
    null,
  );
  const [memberPrice, setMemberPrice] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEmailValid, setIsEmailValid] = useState(false);
  const [checkingMemberPrice, setCheckingMemberPrice] = useState(false);

  const couponAutoAppliedRef = useRef(false);

  const medicationProducts = useMemo(() => {
    if (medicationType === "tirzepatide") return tirzepatideProducts;
    if (isAntiAgingMedication(medicationType)) return antiAgingProducts;
    return semaglutideProducts;
  }, [medicationType, tirzepatideProducts, semaglutideProducts, antiAgingProducts]);

  const productDisplayName = useMemo(() => {
    const row = productCatalog[medicationType] as { name?: string } | undefined;
    return row?.name ?? "Medication";
  }, [medicationType]);

  const getPlanShippingInterval = useCallback(
    (planType: string) => {
      const pd = productCatalog[medicationType] as {
        plans?: Record<string, { shippingInterval?: string }>;
      };
      return pd?.plans?.[planType]?.shippingInterval ?? "";
    },
    [medicationType],
  );

  const persist = useCallback(() => {
    if (!isHydrated) return;
    try {
      const payload: PersistedCheckout = {
        medicationType,
        selectedPlan,
        firstName,
        lastName,
        phone,
        email,
        state,
        addressLine1,
        addressLine2,
        city,
        zipCode,
        differentBilling,
        billingAddressLine1,
        billingAddressLine2,
        billingCity,
        billingState,
        billingZipCode,
        cardHolderName,
        couponCode,
        appliedCoupon,
        memberPrice,
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore quota */
    }
  }, [
    isHydrated,
    medicationType,
    selectedPlan,
    firstName,
    lastName,
    phone,
    email,
    state,
    addressLine1,
    addressLine2,
    city,
    zipCode,
    differentBilling,
    billingAddressLine1,
    billingAddressLine2,
    billingCity,
    billingState,
    billingZipCode,
    cardHolderName,
    couponCode,
    appliedCoupon,
    memberPrice,
  ]);

  useEffect(() => {
    persist();
  }, [persist]);

  const validateEmail = useCallback((em: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);
  }, []);

  const fetchSemaglutideProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const response = await axios.get(
        "https://panel.whitelabelmd.com/idunrx/api/get_all_sema",
      );
      if (Number(response.data.status) === 1 && Array.isArray(response.data.data)) {
        setSemaglutideProducts(response.data.data);
      }
    } catch (e) {
      console.error("Error fetching semaglutide products:", e);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchTirzepatideProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const response = await axios.get(
        "https://panel.whitelabelmd.com/idunrx/api/get_all_tirz",
      );
      if (Number(response.data.status) === 1 && Array.isArray(response.data.data)) {
        setTirzepatideProducts(response.data.data);
      }
    } catch (e) {
      console.error("Error fetching tirzepatide products:", e);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchAntiAgingProducts = useCallback(async (medication: AntiAgingMedicationType) => {
    setLoadingProducts(true);
    try {
      const apiName = ANTI_AGING_API_NAME_BY_MEDICATION[medication];
      const response = await axios.get(
        `https://panel.whitelabelmd.com/idunrx/api/get_anti_aging/${encodeURIComponent(apiName)}`,
      );
      if (Number(response.data.status) === 1 && Array.isArray(response.data.data)) {
        setAntiAgingProducts(response.data.data);
      }
    } catch (e) {
      console.error(`Error fetching ${medication} products:`, e);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const hydrateFromQuestionnaire = useCallback(
    (data: QuestionnaireCheckoutState) => {
      setMedicationTypeState(data.medicationType);
      setSemaglutideProducts(data.semaglutideProducts || []);
      setTirzepatideProducts(data.tirzepatideProducts || []);
      if (data.firstName) setFirstName(data.firstName);
      if (data.lastName) setLastName(data.lastName);
      if (data.phone) setPhone(data.phone);
      if (data.email) {
        setEmail(data.email);
        if (validateEmail(data.email)) setIsEmailValid(true);
      }
      if (data.state) setState(normalizeStateCode(data.state));
      setIsHydrated(true);
    },
    [validateEmail],
  );

  const tryRestoreFromStorage = useCallback(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const p = JSON.parse(raw) as PersistedCheckout;
      if (!p.medicationType) return false;
      setMedicationTypeState(p.medicationType);
      setSelectedPlan(p.selectedPlan || "12-month");
      setFirstName(p.firstName || "");
      setLastName(p.lastName || "");
      setPhone(p.phone || "");
      setEmail(p.email || "");
      setState(p.state ? normalizeStateCode(p.state) : "");
      setAddressLine1(p.addressLine1 || "");
      setAddressLine2(p.addressLine2 || "");
      setCity(p.city || "");
      setZipCode(p.zipCode || "");
      setDifferentBilling(!!p.differentBilling);
      setBillingAddressLine1(p.billingAddressLine1 || "");
      setBillingAddressLine2(p.billingAddressLine2 || "");
      setBillingCity(p.billingCity || "");
      setBillingState(p.billingState || "");
      setBillingZipCode(p.billingZipCode || "");
      setCardHolderName(p.cardHolderName || "");
      setCouponCode(p.couponCode || "");
      setAppliedCoupon(p.appliedCoupon ?? null);
      setMemberPrice(p.memberPrice ?? null);
      if (p.email && validateEmail(p.email)) setIsEmailValid(true);
      setIsHydrated(true);
      return true;
    } catch {
      return false;
    }
  }, [validateEmail]);

  const planFromQueryParam = (planNum: string | null) => {
    switch (planNum) {
      case "1":
        return "monthly";
      case "2":
        return "3-month";
      case "3":
        return "6-month";
      case "4":
        return "12-month";
      default:
        return "12-month";
    }
  };

  const bootstrapFromSearchParams = useCallback(async (sp: URLSearchParams) => {
    const prod = parseMedicationTypeFromProductParam(sp.get("product")) ?? "semaglutide";
    setMedicationTypeState(prod);
    /* Sermorelin has no 12-month plan — default to 6-month when no plan param given */
    const planParam = sp.get("plan");
    if (isAntiAgingMedication(prod) && !planParam) {
      setSelectedPlan("6-month");
    } else {
      setSelectedPlan(planFromQueryParam(planParam));
    }
    const cc = sp.get("coupon_code");
    if (cc) setCouponCode(cc.toUpperCase());
    setLoadingProducts(true);
    try {
      if (isAntiAgingMedication(prod)) {
        const apiName = ANTI_AGING_API_NAME_BY_MEDICATION[prod];
        const sermRes = await axios.get(
          `https://panel.whitelabelmd.com/idunrx/api/get_anti_aging/${encodeURIComponent(apiName)}`,
        );
        if (Number(sermRes.data?.status) === 1 && Array.isArray(sermRes.data.data)) {
          setAntiAgingProducts(sermRes.data.data);
        }
      } else {
        const [semaRes, tirzRes] = await Promise.all([
          axios.get("https://panel.whitelabelmd.com/idunrx/api/get_all_sema"),
          axios.get("https://panel.whitelabelmd.com/idunrx/api/get_all_tirz"),
        ]);
        if (Number(semaRes.data?.status) === 1 && Array.isArray(semaRes.data.data)) {
          setSemaglutideProducts(semaRes.data.data);
        }
        if (Number(tirzRes.data?.status) === 1 && Array.isArray(tirzRes.data.data)) {
          setTirzepatideProducts(tirzRes.data.data);
        }
      }
    } catch (e) {
      console.error("Bootstrap product fetch:", e);
    } finally {
      setLoadingProducts(false);
    }
    setIsHydrated(true);
  }, []);

  const setMedicationType = useCallback(
    (t: MedicationType) => {
      setMedicationTypeState(t);
      setMemberPrice(null);
      setAppliedCoupon(null);
      setCouponError("");
      couponAutoAppliedRef.current = false;
    },
    [],
  );

  useEffect(() => {
    if (!isHydrated) return;
    if (isAntiAgingMedication(medicationType) && antiAgingProducts.length === 0) {
      void fetchAntiAgingProducts(medicationType);
    } else {
      const needSema = semaglutideProducts.length === 0;
      const needTirz = tirzepatideProducts.length === 0;
      if (medicationType === "semaglutide" && needSema) void fetchSemaglutideProducts();
      if (medicationType === "tirzepatide" && needTirz) void fetchTirzepatideProducts();
    }
  }, [
    isHydrated,
    medicationType,
    semaglutideProducts.length,
    tirzepatideProducts.length,
    antiAgingProducts.length,
    fetchSemaglutideProducts,
    fetchTirzepatideProducts,
    fetchAntiAgingProducts,
  ]);

  const getProductByPlan = useCallback(
    (planType: string) =>
      getProductByPlanmedberri(medicationProducts, planType),
    [medicationProducts],
  );

  const getPerMonthPrice = useCallback(
    (planType: string): number => {
      const product = getProductByPlanmedberri(medicationProducts, planType);
      if (!product) return 0;
      const totalPrice = parseProductPrice(product.price);
      const months = planMonths(planType);
      return totalPrice / months;
    },
    [medicationProducts],
  );

  const calculateSavings = useCallback(
    (planType: string) => {
      const cat = getCatalogSavingsVsMonthly(medicationProducts, planType);
      if (cat != null && cat > 0) return cat;
      if (medicationType !== "semaglutide" && medicationType !== "tirzepatide") {
        return 0;
      }
      return getMarketingTotalSavingsUsd(medicationType, planType);
    },
    [medicationProducts, medicationType],
  );

  const calculateDiscountedPrice = useCallback(
    (planType: string): number | null => {
      const product = getProductByPlanmedberri(medicationProducts, planType);
      if (!product) return null;
      let subtotal =
        memberPrice && planType === "monthly"
          ? parseFloat(memberPrice)
          : parseProductPrice(product.price);
      if (appliedCoupon) {
        if (
          appliedCoupon.discount_percent &&
          parseFloat(appliedCoupon.discount_percent) > 0
        ) {
          return Math.max(
            0,
            subtotal -
              (subtotal * parseFloat(appliedCoupon.discount_percent)) / 100,
          );
        }
        if (
          appliedCoupon.discount_amount &&
          parseFloat(appliedCoupon.discount_amount) > 0
        ) {
          return Math.max(
            0,
            subtotal - parseFloat(appliedCoupon.discount_amount),
          );
        }
      }
      return subtotal;
    },
    [medicationProducts, memberPrice, appliedCoupon],
  );

  const calculateFinalPrice = useCallback(() => {
    const product = getProductByPlanmedberri(medicationProducts, selectedPlan);
    if (!product)
      return { subtotal: "0.00", discount: "0.00", total: "0.00" };

    let subtotal =
      memberPrice && selectedPlan === "monthly"
        ? parseFloat(memberPrice)
        : parseProductPrice(product.price);

    let discount = 0;
    if (appliedCoupon) {
      if (
        appliedCoupon.discount_percent &&
        parseFloat(appliedCoupon.discount_percent) > 0
      ) {
        discount =
          (subtotal * parseFloat(appliedCoupon.discount_percent)) / 100;
      } else if (
        appliedCoupon.discount_amount &&
        parseFloat(appliedCoupon.discount_amount) > 0
      ) {
        discount = parseFloat(appliedCoupon.discount_amount);
      }
    }
    const total = Math.max(0, subtotal - discount);
    return {
      subtotal: formatPriceValue(subtotal),
      discount: formatPriceValue(discount),
      total: formatPriceValue(total),
    };
  }, [medicationProducts, selectedPlan, memberPrice, appliedCoupon]);

  const getPricePerDay = useCallback(() => {
    const product = getProductByPlanmedberri(medicationProducts, selectedPlan);
    if (!product) return "0.00";
    const months = planMonths(selectedPlan);
    return (parseProductPrice(product.price) / months / 30).toFixed(2);
  }, [medicationProducts, selectedPlan]);

  const getTotalSavingsDisplay = useCallback(
    (planType: string) => Math.max(0, Math.round(calculateSavings(planType))),
    [calculateSavings],
  );

  useEffect(() => {
    if (medicationProducts.length > 0 && selectedPlan) {
      const p = getProductByPlanmedberri(medicationProducts, selectedPlan);
      if (p) setSelectedProductId(p.product_id);
    }
  }, [medicationProducts, selectedPlan]);

  const checkMemberPrice = useCallback(
    async (userEmail: string) => {
      if (
        selectedPlan !== "monthly" ||
        !selectedProductId ||
        (medicationType !== "semaglutide" && medicationType !== "tirzepatide")
      ) {
        return;
      }
      if (!validateEmail(userEmail)) return;
      setCheckingMemberPrice(true);
      try {
        const response = await axios.post(
          "https://panel.whitelabelmd.com/idunrx/api/member_view",
          { email: userEmail, product_id: selectedProductId },
        );
        if (Number(response.data.status) === 1 && response.data.m_price) {
          setMemberPrice(response.data.m_price);
        } else {
          setMemberPrice(null);
        }
      } catch {
        setMemberPrice(null);
      } finally {
        setCheckingMemberPrice(false);
      }
    },
    [selectedPlan, selectedProductId, medicationType, validateEmail],
  );

  useEffect(() => {
    if (
      email.trim() &&
      validateEmail(email) &&
      selectedProductId &&
      selectedPlan === "monthly"
    ) {
      const t = setTimeout(() => {
        void checkMemberPrice(email);
      }, 400);
      return () => clearTimeout(t);
    }
  }, [selectedProductId, selectedPlan, email, validateEmail, checkMemberPrice]);

  useEffect(() => {
    if (!email.trim() || !validateEmail(email)) return;
    void identifyImpactUser({ customerEmail: email });
  }, [email, validateEmail]);

  const checkCouponCode = useCallback(async () => {
    if (!couponCode.trim()) {
      setCouponError("Please enter a coupon code");
      return;
    }
    if (!selectedProductId) {
      setCouponError("Please select a plan first");
      return;
    }
    setCheckingCoupon(true);
    setCouponError("");
    try {
      const product = getProductByPlanmedberri(medicationProducts, selectedPlan);
      if (!product) throw new Error("Product not found");
      const response = await axios.post(
        "https://panel.whitelabelmd.com/idunrx/api/check_coupons",
        {
          amount: parseProductPrice(product.price),
          campaign_id: null,
          promo_codes: couponCode.trim(),
        },
      );
      if (Number(response.data.status) === 1) {
        setAppliedCoupon(response.data);
        toast({
          title: "Coupon Applied!",
          description: "Your coupon has been successfully applied.",
        });
      } else {
        setCouponError(response.data.message || "Invalid coupon code");
        setAppliedCoupon(null);
      }
    } catch {
      setCouponError("Failed to apply coupon. Please try again.");
      setAppliedCoupon(null);
    } finally {
      setCheckingCoupon(false);
    }
  }, [
    couponCode,
    selectedProductId,
    medicationProducts,
    selectedPlan,
    toast,
  ]);

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponError("");
    toast({
      title: "Coupon Removed",
      description: "The coupon has been removed from your order.",
    });
  }, [toast]);

  const validateContactForm = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!firstName.trim()) newErrors.firstName = "First name is required";
    if (!lastName.trim()) newErrors.lastName = "Last name is required";
    if (!phone.trim()) newErrors.phone = "Phone number is required";
    else if (phone.replace(/\D/g, "").length !== 10)
      newErrors.phone = "Phone number must be exactly 10 digits";
    if (!email.trim()) newErrors.email = "Email is required";
    else if (!validateEmail(email))
      newErrors.email = "Please enter a valid email address";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [firstName, lastName, phone, email, validateEmail]);

  const validateShippingForm = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!addressLine1.trim())
      newErrors.addressLine1 = "Street address is required";
    if (!city.trim()) newErrors.city = "City is required";
    if (!state) newErrors.state = "State is required";
    if (!zipCode.trim()) newErrors.zipCode = "ZIP code is required";
    else if (zipCode.length !== 5)
      newErrors.zipCode = "ZIP code must be 5 digits";
    if (differentBilling) {
      if (!billingAddressLine1.trim())
        newErrors.billingAddressLine1 = "Billing street address is required";
      if (!billingCity.trim()) newErrors.billingCity = "Billing city is required";
      if (!billingState) newErrors.billingState = "Billing state is required";
      if (!billingZipCode.trim())
        newErrors.billingZipCode = "Billing ZIP code is required";
      else if (billingZipCode.length !== 5)
        newErrors.billingZipCode = "Billing ZIP code must be 5 digits";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [
    addressLine1,
    city,
    state,
    zipCode,
    differentBilling,
    billingAddressLine1,
    billingCity,
    billingState,
    billingZipCode,
  ]);

  const validateCardForm = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!cardNumber.trim()) newErrors.cardNumber = "Card number is required";
    else if (cardNumber.replace(/\s/g, "").length < 13)
      newErrors.cardNumber = "Please enter a valid card number";
    if (!expiry.trim()) newErrors.expiry = "Expiry date is required";
    else if (expiry.length < 5)
      newErrors.expiry = "Please enter a valid expiry date (MM/YY)";
    if (!cvc.trim()) newErrors.cvc = "CVV is required";
    else if (cvc.length < 3) newErrors.cvc = "CVV must be at least 3 digits";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [cardNumber, expiry, cvc]);

  const validateOrderBeforePayment = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!firstName.trim()) newErrors.firstName = "First name is required";
    if (!lastName.trim()) newErrors.lastName = "Last name is required";
    if (!phone.trim()) newErrors.phone = "Phone number is required";
    else if (phone.replace(/\D/g, "").length !== 10)
      newErrors.phone = "Phone number must be exactly 10 digits";
    if (!email.trim()) newErrors.email = "Email is required";
    else if (!validateEmail(email))
      newErrors.email = "Please enter a valid email address";
    if (!addressLine1.trim())
      newErrors.addressLine1 = "Street address is required";
    if (!city.trim()) newErrors.city = "City is required";
    if (!state) newErrors.state = "State is required";
    if (!zipCode.trim()) newErrors.zipCode = "ZIP code is required";
    else if (zipCode.length !== 5)
      newErrors.zipCode = "ZIP code must be 5 digits";
    if (differentBilling) {
      if (!billingAddressLine1.trim())
        newErrors.billingAddressLine1 = "Billing street address is required";
      if (!billingCity.trim()) newErrors.billingCity = "Billing city is required";
      if (!billingState) newErrors.billingState = "Billing state is required";
      if (!billingZipCode.trim())
        newErrors.billingZipCode = "Billing ZIP code is required";
      else if (billingZipCode.length !== 5)
        newErrors.billingZipCode = "Billing ZIP code must be 5 digits";
    }
    // Card field validation is handled by Stripe Elements — no need to check raw card state here.
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [
    firstName,
    lastName,
    phone,
    email,
    addressLine1,
    city,
    state,
    zipCode,
    differentBilling,
    billingAddressLine1,
    billingCity,
    billingState,
    billingZipCode,
    validateEmail,
  ]);

  const trackPurchase = (
    orderId: string | number,
    value: number,
    currency: string,
    items: Array<{
      item_id: string | number;
      item_name: string;
      price: number;
      quantity: number;
    }>,
  ) => {
    if (typeof window !== "undefined" && (window as any).dataLayer) {
      (window as any).dataLayer.push({
        event: "purchase",
        ecommerce: {
          transaction_id: String(orderId),
          value,
          currency,
          items,
        },
      });
    }
  };

  const createStripePaymentIntent = useCallback(
    async (planOverride?: string): Promise<string> => {
      const planType = planOverride || selectedPlan;
      const product = getProductByPlanmedberri(medicationProducts, planType);

      // Debug — log what plan and product we're creating the intent for
      console.log("[createStripePaymentIntent] planType:", planType, "| product:", product?.product_name, "| price:", product?.price);

      if (!product) throw new Error("Please select a product first");

      let subtotal =
        memberPrice && planType === "monthly"
          ? parseFloat(memberPrice)
          : parseProductPrice(product.price);
      let discount = 0;
      if (appliedCoupon) {
        if (appliedCoupon.discount_percent && parseFloat(appliedCoupon.discount_percent) > 0) {
          discount = (subtotal * parseFloat(appliedCoupon.discount_percent)) / 100;
        } else if (appliedCoupon.discount_amount && parseFloat(appliedCoupon.discount_amount) > 0) {
          discount = parseFloat(appliedCoupon.discount_amount);
        }
      }
      const finalPrice = Math.max(0, subtotal - discount);
      const amountCents = Math.round(finalPrice * 100);

      console.log("[createStripePaymentIntent] subtotal:", subtotal, "| finalPrice:", finalPrice, "| amountCents:", amountCents);

      const payload: Record<string, unknown> = {
        email: email.trim(),
        productName: product.product_name || productDisplayName,
        sku: product.sku || String(product.product_id),
        amount: amountCents,
        currency: "usd",
        productId: String(product.product_id),
        phone: phone.replace(/\D/g, ""),
        address: addressLine1.trim(),
        city: city.trim(),
        state: state,
        zip: zipCode.trim(),
      };

      // Only include coupon if one has been applied
      if (appliedCoupon && couponCode.trim()) {
        payload.coupon = couponCode.trim();
      }

      const response = await axios.post(
        "https://panel.whitelabelmd.com/idunrx/api/stripe/create-payment-intent",
        payload,
        { headers: { "Content-Type": "application/json" } },
      );

      // Debug — log full response so we can see the exact shape
      console.log("create-payment-intent raw response:", JSON.stringify(response.data, null, 2));

      // API may return clientSecret directly or nested in data/result
      const raw = response.data;
      const clientSecret: string =
        raw?.clientSecret ??
        raw?.client_secret ??
        raw?.data?.clientSecret ??
        raw?.data?.client_secret ??
        raw?.result?.clientSecret ??
        raw?.result?.client_secret;

      if (!clientSecret) {
        throw new Error("Failed to create payment intent — no clientSecret returned.");
      }

      return clientSecret;
    },
    [
      selectedPlan,
      medicationProducts,
      memberPrice,
      appliedCoupon,
      email,
      phone,
      addressLine1,
      city,
      state,
      zipCode,
      couponCode,
      productDisplayName,
    ],
  );

  const submitOrder = useCallback(
    async (planOverride?: string, stripePaymentIntentId?: string) => {
      setIsSubmitting(true);
      const planType = planOverride || selectedPlan;
      try {
        const product = getProductByPlanmedberri(medicationProducts, planType);
        if (!product) throw new Error("Please select a product first");

        let subtotal =
          memberPrice && planType === "monthly"
            ? parseFloat(memberPrice)
            : parseProductPrice(product.price);
        let discount = 0;
        if (appliedCoupon) {
          if (appliedCoupon.discount_percent && parseFloat(appliedCoupon.discount_percent) > 0) {
            discount = (subtotal * parseFloat(appliedCoupon.discount_percent)) / 100;
          } else if (appliedCoupon.discount_amount && parseFloat(appliedCoupon.discount_amount) > 0) {
            discount = parseFloat(appliedCoupon.discount_amount);
          }
        }
        const finalPrice = Math.max(0, subtotal - discount);
        const originalPrice = parseProductPrice(product.price);

        const contactDetailsId =
          (location.state as { contact_details_id?: string | number } | null)
            ?.contact_details_id ??
          searchParams.get("contact_details_id") ??
          "";
        const campaignId =
          (location.state as { campaign_id?: string | number } | null)
            ?.campaign_id ??
          searchParams.get("campaign_id") ??
          "";
        const promoCodeApplied = appliedCoupon && couponCode.trim() ? couponCode.trim() : "";

        // Build JSON body — matches createOrderStripe.js in idunrx_checkout reference
        const sameAsShipping = !differentBilling;
        const orderBody: Record<string, unknown> = {
          email: email.trim(),
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone: phone.replace(/\D/g, ""),
          address: addressLine1.trim(),
          city_name: city.trim(),
          state_name: state,
          zip_code: zipCode.trim(),
          start_url: window.location.href,
          contact_details_id: String(contactDetailsId ?? ""),
          promo_codes: promoCodeApplied || null,
          campaign_id: String(campaignId ?? ""),
          payment_token: stripePaymentIntentId ?? "",
          stripe_payment_intent_id: stripePaymentIntentId ?? "",
          product_id: String(product.product_id),
          product_price: String(finalPrice),
          original_price: String(originalPrice),
          gateway_id: "stripe",
          billing_model_id: "3",
          qty: "1",
          billingSameAsShipping: sameAsShipping ? "YES" : "NO",
        };

        if (sameAsShipping) {
          orderBody.billing_address = addressLine1.trim();
          orderBody.billing_city_name = city.trim();
          orderBody.billing_state_name = state;
          orderBody.billing_zip_code = zipCode.trim();
        } else {
          orderBody.billing_address = billingAddressLine1.trim();
          orderBody.billing_city_name = billingCity.trim();
          orderBody.billing_state_name = billingState;
          orderBody.billing_zip_code = billingZipCode.trim();
        }

        // Debug log — remove before go-live
        console.log("createOrder_stripe payload:", JSON.stringify(orderBody, null, 2));

        const response = await axios.post(
          "https://panel.whitelabelmd.com/idunrx/api/createOrder_stripe",
          orderBody,
          { headers: { "Content-Type": "application/json" } },
        );

        const responseRow = parseCreateOrderResponse(response.data);
        if (responseRow && responseRow.status === 1) {
          const orderId = responseRow.order_id ?? "";
          const promoCode = appliedCoupon
            ? String(
                appliedCoupon.data?.code ||
                  appliedCoupon.code ||
                  couponCode ||
                  "",
              )
            : "";

          trackPurchase(orderId, finalPrice, "USD", [
            {
              item_id: product.product_id,
              item_name: product.product_name || "Product",
              price: finalPrice,
              quantity: 1,
            },
          ]);

          const impactCategory = getProductCategoryForTracking(
            medicationType,
            product,
          );

          const impactTracking: ImpactConversionInput = {
            orderId,
            total: finalPrice,
            coupon: promoCode,
            email,
            products: [
              {
                product_price: originalPrice,
                product_sku: product.sku,
                product_id: product.product_id,
                product_name: product.product_name || "Product",
                category: impactCategory,
                quantity: 1,
              },
            ],
            discountPercent: appliedCoupon?.discount_percent ?? null,
            discountAmount: appliedCoupon?.discount_amount ?? null,
          };

          saveImpactOrderContext(impactTracking);

          try {
            const orderResult = parseCreateOrderResult(response.data);
            await registerYourCoachAfterOrder(
              orderResult,
              {
                first_name: firstName,
                last_name: lastName,
                email,
                phone: phone.replace(/\D/g, ""),
                state_name: state,
                zip_code: zipCode,
                date_of_birth: formatDateOfBirthForYourCoach(),
                gender: "",
              },
              product.product_id,
              product,
              { medicationType },
            );
          } catch (yourCoachErr) {
            console.error("[YourCoach register] failed", yourCoachErr);
          }

          sessionStorage.removeItem(STORAGE_KEY);
          toast({
            title: "Payment Successful!",
            description: "Your order has been confirmed.",
          });
          navigate("/thank-you", {
            state: {
              email,
              orderId,
              amount: finalPrice,
              productId: product.product_id,
              productName: product.product_name || "Product",
              impactTracking,
            },
          });
        } else {
          throw new Error(responseRow?.message || "Payment processing failed");
        }
      } catch (error) {
        console.error("Payment error:", error);
        if (axios.isAxiosError(error)) {
          console.error("API response status:", error.response?.status);
          console.error("API response data:", JSON.stringify(error.response?.data, null, 2));
        }
        let description =
          error instanceof Error
            ? error.message
            : "There was an error processing your payment. Please try again.";
        if (axios.isAxiosError(error) && error.response?.data !== undefined) {
          const errRow = parseCreateOrderResponse(error.response.data);
          if (errRow?.message) description = errRow.message;
        }
        toast({
          title: "Payment Failed",
          description,
          variant: "destructive",
        });
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      selectedPlan,
      medicationType,
      medicationProducts,
      cardNumber,
      expiry,
      cvc,
      memberPrice,
      appliedCoupon,
      couponCode,
      differentBilling,
      email,
      firstName,
      lastName,
      phone,
      addressLine1,
      city,
      state,
      zipCode,
      cardHolderName,
      billingAddressLine1,
      billingCity,
      billingState,
      billingZipCode,
      navigate,
      toast,
      location,
      searchParams,
    ],
  );

  const value = useMemo(
    () => ({
      isHydrated,
      hydrateFromQuestionnaire,
      tryRestoreFromStorage,
      bootstrapFromSearchParams,
      medicationType,
      setMedicationType,
      semaglutideProducts,
      tirzepatideProducts,
      medicationProducts,
      loadingProducts,
      selectedPlan,
      setSelectedPlan,
      firstName,
      setFirstName,
      lastName,
      setLastName,
      phone,
      setPhone,
      email,
      setEmail,
      state,
      setState,
      cardNumber,
      setCardNumber,
      expiry,
      setExpiry,
      cvc,
      setCvc,
      addressLine1,
      setAddressLine1,
      addressLine2,
      setAddressLine2,
      city,
      setCity,
      zipCode,
      setZipCode,
      differentBilling,
      setDifferentBilling,
      billingAddressLine1,
      setBillingAddressLine1,
      billingAddressLine2,
      setBillingAddressLine2,
      billingCity,
      setBillingCity,
      billingState,
      setBillingState,
      billingZipCode,
      setBillingZipCode,
      cardHolderName,
      setCardHolderName,
      selectedProductId,
      setSelectedProductId,
      memberPrice,
      setMemberPrice,
      couponCode,
      setCouponCode,
      appliedCoupon,
      setAppliedCoupon,
      checkingCoupon,
      couponError,
      setCouponError,
      isSubmitting,
      errors,
      setErrors,
      isEmailValid,
      setIsEmailValid,
      checkingMemberPrice,
      getProductByPlan,
      calculateSavings,
      calculateDiscountedPrice,
      calculateFinalPrice,
      getPricePerDay,
      getTotalSavingsDisplay,
      getPlanShippingInterval,
      productDisplayName,
      fetchSemaglutideProducts,
      fetchTirzepatideProducts,
      fetchAntiAgingProducts,
      checkCouponCode,
      removeCoupon,
      validateEmail,
      validateContactForm,
      validateShippingForm,
      validateCardForm,
      validateOrderBeforePayment,
      checkMemberPrice,
      submitOrder,
      createStripePaymentIntent,
      couponAutoAppliedRef,
    }),
    [
      isHydrated,
      hydrateFromQuestionnaire,
      tryRestoreFromStorage,
      bootstrapFromSearchParams,
      medicationType,
      setMedicationType,
      semaglutideProducts,
      tirzepatideProducts,
      medicationProducts,
      loadingProducts,
      selectedPlan,
      firstName,
      lastName,
      phone,
      email,
      state,
      cardNumber,
      expiry,
      cvc,
      addressLine1,
      addressLine2,
      city,
      zipCode,
      differentBilling,
      billingAddressLine1,
      billingAddressLine2,
      billingCity,
      billingState,
      billingZipCode,
      cardHolderName,
      selectedProductId,
      memberPrice,
      couponCode,
      appliedCoupon,
      checkingCoupon,
      couponError,
      isSubmitting,
      errors,
      isEmailValid,
      checkingMemberPrice,
      getProductByPlan,
      calculateSavings,
      calculateDiscountedPrice,
      calculateFinalPrice,
      getPricePerDay,
      getTotalSavingsDisplay,
      getPlanShippingInterval,
      productDisplayName,
      fetchSemaglutideProducts,
      fetchTirzepatideProducts,
      fetchAntiAgingProducts,
      checkCouponCode,
      removeCoupon,
      validateEmail,
      validateContactForm,
      validateShippingForm,
      validateCardForm,
      validateOrderBeforePayment,
      checkMemberPrice,
      submitOrder,
      createStripePaymentIntent,
    ],
  );

  return (
    <CheckoutFlowContext.Provider value={value}>
      {children}
    </CheckoutFlowContext.Provider>
  );
}

export function useCheckoutFlow() {
  const ctx = useContext(CheckoutFlowContext);
  if (!ctx) {
    throw new Error("useCheckoutFlow must be used within CheckoutFlowProvider");
  }
  return ctx;
}
