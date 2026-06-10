import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CreditCard, Sparkles, TrendingDown, Check, X, Badge } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import medberriLogo from "@/assets/gettrim_logo.png";

import productDescription from "@/assets/products.json";
import dollarIcon from "@/assets/icon/dollar-icon.svg";
import shippingIcon from "@/assets/icon/shipping-icon.svg";
import chatIcon from "@/assets/icon/chat-icon.svg";
import clinicIcon from "@/assets/icon/clinic-icon.svg";
import productThumb from "@/assets/product.png";

type BillingPlanId = "monthly" | "3-month" | "6-month" | "12-month";

const PLAN_MONTHS: Record<BillingPlanId, number> = {
  monthly: 1,
  "3-month": 3,
  "6-month": 6,
  "12-month": 12,
};

function planMonths(planType: string): number {
  return PLAN_MONTHS[planType as BillingPlanId] ?? 1;
}

/** Normalize API/catalog price strings like "$1,349.00" or "1349" */
function parseProductPrice(raw: unknown): number {
  if (raw == null || raw === "") return 0;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const cleaned = String(raw).replace(/[^0-9.]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function formatMoneyNumber(n: number): string {
  const x = Number.isFinite(n) ? n : 0;
  return x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type CreateOrderRow = {
  status: number;
  order_id?: string;
  message?: string;
};

/** Unwrap when the server returns JSON as a string (or double-encoded). */
function unwrapJsonValue(data: unknown): unknown {
  let v: unknown = data;
  for (let i = 0; i < 3; i++) {
    if (typeof v !== "string") break;
    const s = v.trim();
    if (!s || (!s.startsWith("[") && !s.startsWith("{"))) break;
    try {
      v = JSON.parse(s) as unknown;
    } catch {
      break;
    }
  }
  return v;
}

/**
 * createOrder_test returns either an object or an array like:
 * `[{"status":1,"message":"Success","order_id":"276752"}]`
 * Status may be number or string.
 */
function parseCreateOrderResponse(data: unknown): CreateOrderRow | null {
  const unwrapped = unwrapJsonValue(data);
  let row: unknown = unwrapped;
  if (Array.isArray(unwrapped)) {
    row = unwrapped[0];
  }
  if (!row || typeof row !== "object") return null;
  const o = row as Record<string, unknown>;
  const status = Number(o.status);
  if (!Number.isFinite(status)) return null;
  const order_id =
    o.order_id !== undefined && o.order_id !== null ? String(o.order_id) : undefined;
  const message =
    o.message !== undefined && o.message !== null ? String(o.message) : undefined;
  return { status, order_id, message };
}

/** Matches Checkout2.js `checkout_api` card_type values. */
function createOrderCardType(cardNoDigits: string): string {
  const d = cardNoDigits.replace(/\D/g, "");
  if (d.startsWith("4")) return "visa";
  if (d.startsWith("5")) return "mastercard";
  if (d.startsWith("6")) return "discover";
  if (d.startsWith("3")) return "american express";
  return "visa";
}

const Payment = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  // Get medication type from URL parameter, default to semaglutide
  const getMedicationType = () => {
    const productParam = searchParams.get("product");
    if (productParam === "tirzepatide" || productParam === "semaglutide") {
      return productParam;
    }
    return "semaglutide"; // Default to semaglutide
  };

  const [medicationType, setMedicationType] = useState<string>("semaglutide");
  
  // Helper function to map plan number to plan string
  const getPlanFromNumber = (planNum: string | null): string => {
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
        return "3-month";
    }
  };

  const [selectedPlan, setSelectedPlan] = useState<string>(() => {
    const planParam = searchParams.get("plan");
    return getPlanFromNumber(planParam);
  });
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [differentBilling, setDifferentBilling] = useState(false);
  const [billingAddressLine1, setBillingAddressLine1] = useState("");
  const [billingAddressLine2, setBillingAddressLine2] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [billingState, setBillingState] = useState("");
  const [billingZipCode, setBillingZipCode] = useState("");
  const [showSavingsModal, setShowSavingsModal] = useState(false);
  const [modalSelectedPlan, setModalSelectedPlan] = useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cardHolderName, setCardHolderName] = useState("");
  const [isEmailValid, setIsEmailValid] = useState(false);
  const [statesList, setStatesList] = useState<
    Array<{ name: string; state_code: string }>
  >([]);
  const [medicationProducts, setMedicationProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(
    null
  );
  const [memberPrice, setMemberPrice] = useState<string | null>(null);
  const [checkingMemberPrice, setCheckingMemberPrice] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [isGoogleMapsLoaded, setIsGoogleMapsLoaded] = useState(false);

  // Refs for Google Maps Autocomplete
  const shippingAddressRef = useRef<HTMLInputElement>(null);
  const billingAddressRef = useRef<HTMLInputElement>(null);

  // Store autocomplete instances to prevent duplicates
  const shippingAutocompleteRef = useRef<any>(null);
  const billingAutocompleteRef = useRef<any>(null);
  
  // Track if coupon from URL has been applied to prevent multiple calls
  const couponAppliedFromUrlRef = useRef<boolean>(false);

  // Helper function to convert full state name to state code
  const getStateCode = (stateName: string): string => {
    if (!stateName) return "";

    // If it's already a 2-letter code, return it as is
    if (stateName.length === 2) return stateName.toUpperCase();

    const stateMap: { [key: string]: string } = {
      'Alabama': 'AL', 'Alaska': 'AK', 'Arizona': 'AZ', 'Arkansas': 'AR',
      'California': 'CA', 'Colorado': 'CO', 'Connecticut': 'CT', 'Delaware': 'DE',
      'Florida': 'FL', 'Georgia': 'GA', 'Hawaii': 'HI', 'Idaho': 'ID',
      'Illinois': 'IL', 'Indiana': 'IN', 'Iowa': 'IA', 'Kansas': 'KS',
      'Kentucky': 'KY', 'Louisiana': 'LA', 'Maine': 'ME', 'Maryland': 'MD',
      'Massachusetts': 'MA', 'Michigan': 'MI', 'Minnesota': 'MN', 'Mississippi': 'MS',
      'Missouri': 'MO', 'Montana': 'MT', 'Nebraska': 'NE', 'Nevada': 'NV',
      'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
      'North Carolina': 'NC', 'North Dakota': 'ND', 'Ohio': 'OH', 'Oklahoma': 'OK',
      'Oregon': 'OR', 'Pennsylvania': 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC',
      'South Dakota': 'SD', 'Tennessee': 'TN', 'Texas': 'TX', 'Utah': 'UT',
      'Vermont': 'VT', 'Virginia': 'VA', 'Washington': 'WA', 'West Virginia': 'WV',
      'Wisconsin': 'WI', 'Wyoming': 'WY'
    };

    return stateMap[stateName] || stateName;
  };

  // Fetch medication products based on type from URL parameter
  useEffect(() => {
    const productParam = searchParams.get("product");
    const newMedicationType = productParam === "tirzepatide" || productParam === "semaglutide" 
      ? productParam 
      : "semaglutide";
    
    setMedicationType(newMedicationType);

    // Handle plan parameter from URL
    const planParam = searchParams.get("plan");
    const planFromUrl = getPlanFromNumber(planParam);
    setSelectedPlan(planFromUrl);

    // Fetch medication products based on type
    if (newMedicationType === "tirzepatide") {
      fetchTirzepatideProducts();
    } else {
      fetchSemaglutideProducts();
    }
  }, [searchParams]);

  // Handle coupon code from URL parameter
  useEffect(() => {
    const couponCodeParam = searchParams.get("coupon_code");
    if (couponCodeParam) {
      const upperCouponCode = couponCodeParam.toUpperCase();
      // If the coupon code in URL is different from current, reset the ref
      if (couponCode.toUpperCase() !== upperCouponCode) {
        couponAppliedFromUrlRef.current = false;
      }
      setCouponCode(upperCouponCode);
    } else {
      // If no coupon code in URL, reset the ref
      couponAppliedFromUrlRef.current = false;
    }
  }, [searchParams]);

  // Auto-apply coupon code when product is selected and coupon code is in URL
  useEffect(() => {
    const couponCodeParam = searchParams.get("coupon_code");
    
    // Reset the ref when coupon code in URL changes
    if (couponCodeParam) {
      const upperCouponCode = couponCodeParam.toUpperCase();
      // If coupon code in URL is different from what we applied, reset the ref
      if (appliedCoupon && couponAppliedFromUrlRef.current) {
        const appliedCode = couponCode.toUpperCase();
        if (appliedCode !== upperCouponCode) {
          couponAppliedFromUrlRef.current = false;
        }
      }
    } else {
      // If no coupon code in URL, reset the ref
      couponAppliedFromUrlRef.current = false;
    }
    
    if (
      couponCodeParam && 
      selectedProductId && 
      !appliedCoupon && 
      !checkingCoupon &&
      !couponAppliedFromUrlRef.current &&
      medicationProducts.length > 0 // Ensure products are loaded
    ) {
      // Mark that we're attempting to apply the coupon
      couponAppliedFromUrlRef.current = true;
      
      // Ensure coupon code is set in state
      const upperCouponCode = couponCodeParam.toUpperCase();
      if (couponCode.toUpperCase() !== upperCouponCode) {
        setCouponCode(upperCouponCode);
      }
      
      // Small delay to ensure product is fully loaded and state is updated
      const timer = setTimeout(() => {
        // Create a function to apply the coupon with the code from URL
        const applyCouponFromUrl = async () => {
          if (!selectedProductId || appliedCoupon) {
            couponAppliedFromUrlRef.current = false;
            return;
          }
          
          setCheckingCoupon(true);
          setCouponError("");

          try {
            const product = getProductByPlan(selectedPlan);
            if (!product) {
              throw new Error("Product not found");
            }

            const response = await axios.post(
              "https://panel.whitelabelmd.com/medberri/api/check_coupons",
              {
                amount: parseProductPrice(product.price),
                campaign_id: null,
                promo_codes: upperCouponCode,
              }
            );

            console.log("Coupon Response (from URL):", response.data);

            if (response.data.status === 1) {
              setAppliedCoupon(response.data);
              toast({
                title: "Coupon Applied!",
                description: `Your coupon has been successfully applied.`,
              });
            } else {
              setCouponError(response.data.message || "Invalid coupon code");
              setAppliedCoupon(null);
              couponAppliedFromUrlRef.current = false; // Reset on failure so user can retry
            }
          } catch (error) {
            console.error("Error checking coupon:", error);
            setCouponError("Failed to apply coupon. Please try again.");
            setAppliedCoupon(null);
            couponAppliedFromUrlRef.current = false; // Reset on error so user can retry
          } finally {
            setCheckingCoupon(false);
          }
        };

        applyCouponFromUrl();
      }, 1500);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProductId, medicationProducts.length, selectedPlan]);

  // Scroll to top when component mounts and fetch states
  useEffect(() => {
    window.scrollTo(0, 0);
    fetchStates();
  }, []);

  // Auto-select product when medicationProducts are loaded or plan changes
  useEffect(() => {
    if (medicationProducts.length === 0) return;

    const preference: BillingPlanId[] = ["12-month", "6-month", "3-month", "monthly"];
    let plan = selectedPlan as BillingPlanId;
    let product = getProductByPlan(plan);

    if (!product) {
      const fallback = preference.find((p) => getProductByPlan(p));
      if (fallback) {
        plan = fallback;
        product = getProductByPlan(fallback);
        if (fallback !== selectedPlan) {
          setSelectedPlan(fallback);
        }
      }
    }

    if (product && (!selectedProductId || selectedProductId !== product.product_id)) {
      setSelectedProductId(product.product_id);
      console.log("Auto-selected Product ID:", product.product_id);
      console.log("Auto-selected Plan:", plan);
      console.log("Product Details:", product);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medicationProducts, selectedPlan]);

  // Load Google Maps API script
  useEffect(() => {
    const loadGoogleMapsScript = () => {
      // Check if script is already loaded
      if (window.google && window.google.maps && window.google.maps.places) {
        setIsGoogleMapsLoaded(true);
        initializeAutocomplete();
        return;
      }

      // Check if script tag already exists
      const existingScript = document.querySelector(
        'script[src*="maps.googleapis.com/maps/api/js"]'
      );

      if (existingScript) {
        // Script exists but may not be loaded yet
        existingScript.addEventListener("load", () => {
          setIsGoogleMapsLoaded(true);
          initializeAutocomplete();
        });
        return;
      }

      // Create and load script
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=AIzaSyDqypMXRxstlMdPZ-LUGWb4w36I0ENsu9U&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        setIsGoogleMapsLoaded(true);
        initializeAutocomplete();
      };
      script.onerror = () => {
        console.error("Google Maps script failed to load.");
      };
      document.head.appendChild(script);
    };

    loadGoogleMapsScript();
  }, []);

  // Initialize autocomplete when Google Maps is loaded and refs are ready
  useEffect(() => {
    if (isGoogleMapsLoaded && shippingAddressRef.current) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        initializeAutocomplete();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isGoogleMapsLoaded]);

  // Re-initialize autocomplete when billing address section is toggled
  useEffect(() => {
    if (isGoogleMapsLoaded) {
      const timer = setTimeout(() => {
        initializeAutocomplete();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [differentBilling, isGoogleMapsLoaded]);

  const fetchStates = async () => {
    try {
      const res = await axios.post(
        "https://panel.whitelabelmd.com/wlmdbackend/api/get_all_states",
        {
          country: "United States",
        }
      );
      console.log("sfsdcs---->", res.data);
      setStatesList(res.data.data.states);
    } catch (err) {
      console.error("Error fetching states:", err);
    }
  };

  const fetchSemaglutideProducts = async () => {
    setLoadingProducts(true);
    try {
      const response = await axios.get(
        ""
      );
      if (Number(response.data.status) === 1 && Array.isArray(response.data.data)) {
        setMedicationProducts(response.data.data);
        console.log("Semaglutide Products:", response.data.data);
      }
    } catch (error) {
      console.error("Error fetching semaglutide products:", error);
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchTirzepatideProducts = async () => {
    setLoadingProducts(true);
    try {
      const response = await axios.get(
        "https://panel.whitelabelmd.com/medberri/api/get_all_tirz"
      );
      if (Number(response.data.status) === 1 && Array.isArray(response.data.data)) {
        setMedicationProducts(response.data.data);
        console.log("Tirzepatide Products:", response.data.data);
      }
    } catch (error) {
      console.error("Error fetching tirzepatide products:", error);
    } finally {
      setLoadingProducts(false);
    }
  };

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const checkCouponCode = async () => {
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
      const product = getProductByPlan(selectedPlan);
      if (!product) {
        throw new Error("Product not found");
      }

      const response = await axios.post(
        "https://panel.whitelabelmd.com/medberri/api/check_coupons",
        {
          amount: parseProductPrice(product.price),
          campaign_id: null,
          promo_codes: couponCode.trim(),
        }
      );

      console.log("Coupon Response:", response.data);

      if (response.data.status === 1) {
        setAppliedCoupon(response.data);
        toast({
          title: "Coupon Applied!",
          description: `Your coupon has been successfully applied.`,
        });
      } else {
        setCouponError(response.data.message || "Invalid coupon code");
        setAppliedCoupon(null);
      }
    } catch (error) {
      console.error("Error checking coupon:", error);
      setCouponError("Failed to apply coupon. Please try again.");
      setAppliedCoupon(null);
    } finally {
      setCheckingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setCouponCode("");
    setAppliedCoupon(null);
    setCouponError("");
    couponAppliedFromUrlRef.current = false; // Reset ref when coupon is removed
    toast({
      title: "Coupon Removed",
      description: "The coupon has been removed from your order.",
    });
  };

  // Parse address components from Google Places
  const parseAddressComponents = (place: any) => {
    let stateName = "";
    let stateCode = "";
    let city = "";
    let postalCode = "";

    if (place && place.address_components) {
      place.address_components.forEach((component: any) => {
        const types = component.types;
        if (types.includes("administrative_area_level_1")) {
          stateName = component.long_name;
          stateCode = component.short_name;
        }
        if (types.includes("locality")) {
          city = component.long_name;
        }
        if (types.includes("postal_code")) {
          postalCode = component.long_name;
        }
      });
    }

    return { stateName, stateCode, city, postalCode };
  };

  // Clean address to get only street address
  const cleanAddress = (formattedAddress: string) => {
    const addressParts = formattedAddress.split(",");
    return addressParts[0].trim();
  };

  // Initialize Google Maps Autocomplete
  const initializeAutocomplete = () => {
    if (!window.google || !window.google.maps || !window.google.maps.places) {
      console.error("Google Maps API not available.");
      return;
    }

    // Initialize Autocomplete for shipping address
    if (shippingAddressRef.current && !shippingAutocompleteRef.current) {
      const autocomplete = new window.google.maps.places.Autocomplete(
        shippingAddressRef.current,
        {
          types: ["address"],
          componentRestrictions: { country: "us" },
        }
      );

      shippingAutocompleteRef.current = autocomplete;

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        console.log("Place details (shipping):", place);

        if (place) {
          const { stateName, stateCode, city, postalCode } =
            parseAddressComponents(place);
          const cleanedAddress = cleanAddress(place.formatted_address || "");

          // Set address
          setAddressLine1(cleanedAddress);

          // Set city
          if (city) {
            setCity(city);
          }

          // Set state code if available
          if (stateCode) {
            setState(stateCode);
          }

          // Set zip code
          if (postalCode) {
            setZipCode(postalCode);
          }

          // Clear errors
          setErrors((prev) => ({
            ...prev,
            addressLine1: "",
            city: "",
            state: "",
            zipCode: "",
          }));
        }
      });
    }

    // Initialize Autocomplete for billing address
    if (billingAddressRef.current && differentBilling && !billingAutocompleteRef.current) {
      const autocomplete = new window.google.maps.places.Autocomplete(
        billingAddressRef.current,
        {
          types: ["address"],
          componentRestrictions: { country: "us" },
        }
      );

      billingAutocompleteRef.current = autocomplete;

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        console.log("Place details (billing):", place);

        if (place) {
          const { stateName, stateCode, city, postalCode } =
            parseAddressComponents(place);
          const cleanedAddress = cleanAddress(place.formatted_address || "");

          // Set address
          setBillingAddressLine1(cleanedAddress);

          // Set city
          if (city) {
            setBillingCity(city);
          }

          // Set state code if available
          if (stateCode) {
            setBillingState(stateCode);
          }

          // Set zip code
          if (postalCode) {
            setBillingZipCode(postalCode);
          }

          // Clear errors
          setErrors((prev) => ({
            ...prev,
            billingAddressLine1: "",
            billingCity: "",
            billingState: "",
            billingZipCode: "",
          }));
        }
      });
    }

    // Clean up billing autocomplete when different billing is disabled
    if (!differentBilling && billingAutocompleteRef.current) {
      billingAutocompleteRef.current = null;
    }
  };

  const checkMemberPrice = async (userEmail: string) => {
    // Only check for monthly plan with semaglutide or tirzepatide
    if (
      selectedPlan !== "monthly" ||
      !selectedProductId ||
      (medicationType !== "semaglutide" &&
        medicationType !== "tirzepatide")
    ) {
      return;
    }

    if (!validateEmail(userEmail)) {
      return;
    }

    setCheckingMemberPrice(true);
    try {
      const response = await axios.post(
        "https://panel.whitelabelmd.com/medberri/api/member_view",
        {
          email: userEmail,
          product_id: selectedProductId,
        }
      );

      if (response.data.status === 1 && response.data.m_price) {
        setMemberPrice(response.data.m_price);
        console.log("Member Price:", response.data.m_price);
      } else {
        setMemberPrice(null);
      }
    } catch (error) {
      console.error("Error checking member price:", error);
      setMemberPrice(null);
    } finally {
      setCheckingMemberPrice(false);
    }
  };

  const getProductByPlan = (planType: string) => {
    if (!medicationProducts?.length) return null;

    const norm = (s: string) => String(s || "").toLowerCase();
    const matches = (p: any, fn: (name: string, sku: string) => boolean) =>
      fn(norm(p.product_name), norm(p.sku));

    switch (planType) {
      case "12-month":
        return (
          medicationProducts.find((p) =>
            matches(p, (name, sku) => {
              if (name.includes("3 month") || name.includes("6 month")) return false;
              return (
                /\b12\s*month\b/.test(name) ||
                name.includes("12-month") ||
                name.includes("12 month") ||
                name.includes("1 year") ||
                sku.includes("12m") ||
                sku.includes("-12") ||
                /(^|[^0-9])12([^0-9]|$)/.test(sku)
              );
            })
          ) || null
        );

      case "6-month":
        return (
          medicationProducts.find((p) =>
            matches(p, (name, sku) => {
              if (name.includes("12 month") || name.includes("1 year")) return false;
              return (
                name.includes("6 month") ||
                sku.includes("6m") ||
                sku.includes("-6") ||
                /(^|[^0-9])6([^0-9]|$)/.test(sku)
              );
            })
          ) || null
        );

      case "3-month":
        return (
          medicationProducts.find((p) =>
            matches(p, (name, sku) => {
              if (name.includes("6 month") || name.includes("12 month") || name.includes("1 year"))
                return false;
              return name.includes("3 month") || sku.includes("3-") || sku.includes("3m");
            })
          ) || null
        );

      case "monthly": {
        let product =
          medicationProducts.find((p) =>
            matches(p, (name) => /\b1\s*month\b/.test(name) || /\bone\s*month\b/.test(name))
          ) || null;
        if (!product) {
          product =
            medicationProducts.find((p) =>
              matches(p, (name, sku) => {
                const isMulti =
                  name.includes("3 month") ||
                  name.includes("6 month") ||
                  name.includes("12 month") ||
                  name.includes("1 year");
                if (isMulti) return false;
                return (
                  sku.includes("cr1") ||
                  sku.includes("-cr1") ||
                  name.includes("monthly") ||
                  (name.includes("month") && !name.includes("3") && !name.includes("6") && !name.includes("12"))
                );
              })
            ) || null;
        }
        return product;
      }

      default:
        return null;
    }
  };

  const prepaidPerMonth = (planType: string): string | null => {
    const p = getProductByPlan(planType);
    if (!p) return null;
    const months = planMonths(planType);
    if (months < 1) return null;
    return formatMoneyNumber(parseProductPrice(p.price) / months);
  };

  const savingsVsPayingMonthly = (planType: string): number | null => {
    if (planType === "monthly") return null;
    const prepaid = getProductByPlan(planType);
    const monthly = getProductByPlan("monthly");
    if (!prepaid || !monthly) return null;
    const months = planMonths(planType);
    const baseline = parseProductPrice(monthly.price) * months;
    const diff = baseline - parseProductPrice(prepaid.price);
    return diff > 0 ? diff : null;
  };

  // Helper function to get the display price (considering member price)
  const getDisplayPrice = (): string => {
    const product = getProductByPlan(selectedPlan);
    if (!product) return "0.00";

    if (memberPrice && selectedPlan === "monthly") {
      return parseFloat(memberPrice).toFixed(2);
    }

    return formatMoneyNumber(parseProductPrice(product.price));
  };

  // Helper function to calculate final price with discount
  const calculateFinalPrice = (): { subtotal: string; discount: string; total: string } => {
    const product = getProductByPlan(selectedPlan);
    if (!product) return { subtotal: "0.00", discount: "0.00", total: "0.00" };

    let subtotal = memberPrice && selectedPlan === "monthly"
      ? parseFloat(memberPrice)
      : parseProductPrice(product.price);

    let discount = 0;

    if (appliedCoupon) {
      if (appliedCoupon.discount_percent && parseFloat(appliedCoupon.discount_percent) > 0) {
        // Percentage discount
        discount = (subtotal * parseFloat(appliedCoupon.discount_percent)) / 100;
      } else if (appliedCoupon.discount_amount && parseFloat(appliedCoupon.discount_amount) > 0) {
        // Fixed amount discount
        discount = parseFloat(appliedCoupon.discount_amount);
      }
    }

    const total = Math.max(0, subtotal - discount); // Ensure total is not negative

    return {
      subtotal: subtotal.toFixed(2),
      discount: discount.toFixed(2),
      total: total.toFixed(2)
    };
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // Name validation
    if (!firstName.trim()) {
      newErrors.firstName = "First name is required";
    }

    if (!lastName.trim()) {
      newErrors.lastName = "Last name is required";
    }

    // Phone validation
    if (!phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (phone.replace(/\D/g, "").length !== 10) {
      newErrors.phone = "Phone number must be exactly 10 digits";
    }

    // Email validation
    if (!email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Please enter a valid email address";
    }

    // Card validation
    if (!cardNumber.trim()) {
      newErrors.cardNumber = "Card number is required";
    } else if (cardNumber.replace(/\s/g, "").length < 13) {
      newErrors.cardNumber = "Please enter a valid card number";
    }

    if (!expiry.trim()) {
      newErrors.expiry = "Expiry date is required";
    } else if (expiry.length < 5) {
      newErrors.expiry = "Please enter a valid expiry date (MM/YY)";
    }

    if (!cvc.trim()) {
      newErrors.cvc = "CVV is required";
    } else if (cvc.length < 3) {
      newErrors.cvc = "CVV must be at least 3 digits";
    }

    // Shipping address validation
    if (!addressLine1.trim()) {
      newErrors.addressLine1 = "Street address is required";
    }

    if (!city.trim()) {
      newErrors.city = "City is required";
    }

    if (!state) {
      newErrors.state = "State is required";
    }

    if (!zipCode.trim()) {
      newErrors.zipCode = "ZIP code is required";
    } else if (zipCode.length !== 5) {
      newErrors.zipCode = "ZIP code must be 5 digits";
    }

    // Billing address validation (if different billing address is selected)
    if (differentBilling) {
      if (!billingAddressLine1.trim()) {
        newErrors.billingAddressLine1 = "Billing street address is required";
      }

      if (!billingCity.trim()) {
        newErrors.billingCity = "Billing city is required";
      }

      if (!billingState) {
        newErrors.billingState = "Billing state is required";
      }

      if (!billingZipCode.trim()) {
        newErrors.billingZipCode = "Billing ZIP code is required";
      } else if (billingZipCode.length !== 5) {
        newErrors.billingZipCode = "Billing ZIP code must be 5 digits";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const submitOrder = async (planToSubmit?: string) => {
    setIsSubmitting(true);

    try {
      // Use the provided plan or fall back to selectedPlan
      const planType = planToSubmit || selectedPlan;

      // Get the selected product
      const product = getProductByPlan(planType);

      if (!product) {
        throw new Error("Please select a product first");
      }

      const cardNo = cardNumber.replace(/\s/g, "");
      const cardType = createOrderCardType(cardNo);

      // Split expiry into month and year
      const [exMonth, exYear] = expiry.split("/");

      // Calculate final price with discount
      let subtotal = memberPrice && planType === "monthly"
        ? parseFloat(memberPrice)
        : parseProductPrice(product.price);

      let discount = 0;

      if (appliedCoupon) {
        if (appliedCoupon.discount_percent && parseFloat(appliedCoupon.discount_percent) > 0) {
          // Percentage discount
          discount = (subtotal * parseFloat(appliedCoupon.discount_percent)) / 100;
        } else if (appliedCoupon.discount_amount && parseFloat(appliedCoupon.discount_amount) > 0) {
          // Fixed amount discount
          discount = parseFloat(appliedCoupon.discount_amount);
        }
      }

      const finalPrice = Math.max(0, subtotal - discount); // Ensure total is not negative
      const originalPrice = parseProductPrice(product.price);

      // Same request shape as src/pages/Checkout2.js `checkout_api` (FormData + multipart).
      const formData = new FormData();
      const sameAsShipping = !differentBilling;
      const contactDetailsId =
        (location.state as { contact_details_id?: string | number } | null)?.contact_details_id ??
        searchParams.get("contact_details_id") ??
        "";
      const campaignId =
        (location.state as { campaign_id?: string | number } | null)?.campaign_id ??
        searchParams.get("campaign_id") ??
        "";
      const promoCodeApplied = appliedCoupon && couponCode.trim() ? couponCode.trim() : "";

      formData.append("billingSameAsShipping", sameAsShipping ? "YES" : "NO");
      formData.append("email", email.trim());
      formData.append("first_name", firstName.trim());
      formData.append("last_name", lastName.trim());
      formData.append("phone", phone.replace(/\D/g, ""));
      formData.append("address", addressLine1.trim());
      formData.append("city_name", city.trim());
      formData.append("state_name", state);
      formData.append("zip_code", zipCode.trim());
      formData.append("card_type", cardType);
      formData.append("card_no", cardNo);
      formData.append("ex_month", exMonth);
      formData.append("ex_year", exYear);
      formData.append("cvv_no", cvc);
      formData.append("card_holder_name", (cardHolderName || `${firstName} ${lastName}`).trim());
      formData.append("start_url", window.location.href);
      formData.append("contact_details_id", String(contactDetailsId ?? ""));
      formData.append("promo_codes", promoCodeApplied);
      formData.append("campaign_id", String(campaignId));

      if (!sameAsShipping) {
        formData.append("billingFirstName", firstName.trim());
        formData.append("billingLastName", lastName.trim());
        formData.append("billingAddress", billingAddressLine1.trim());
        formData.append("billingCity", billingCity.trim());
        formData.append("billingState", billingState);
        formData.append("billingZip", billingZipCode.trim());
        formData.append("billingCountry", "US");
      }

      const gatewayId = "1";
      const billingModelId = "3";
      // Checkout2 keeps line-level promoCodes[] as "0" on the product map; coupon goes in promo_codes.
      formData.append("product_id[]", String(product.product_id));
      formData.append("product_price[]", String(finalPrice));
      formData.append("original_price[]", String(originalPrice));
      formData.append("gateway_id[]", gatewayId);
      formData.append("billing_model_id[]", billingModelId);
      formData.append("promoCodes[]", "0");
      formData.append("qty[]", "1");

      console.log("Order FormData (create order):", [...formData.entries()]);

      const response = await axios.post(
        "https://panel.whitelabelmd.com/medberri/api/createOrder_test",
        formData
      );

      console.log("Order Response:", response.data);

      const responseRow = parseCreateOrderResponse(response.data);

      if (responseRow && responseRow.status === 1) {
        const orderId = responseRow.order_id ?? "";

        // GTM Tracking - Purchase Event
        trackPurchase(
          orderId,
          finalPrice,
          "USD",
          [
            {
              item_id: product.product_id,
              item_name: product.product_name || "Product",
              price: finalPrice,
              quantity: 1,
            },
          ]
        );

        // Success - navigate to thank you page
        toast({
          title: "Payment Successful!",
          description: "Your order has been confirmed.",
        });

        navigate("/thank-you", { state: { email, orderId } });
      } else {
        throw new Error(
          responseRow?.message || "Payment processing failed"
        );
      }
    } catch (error) {
      console.error("Payment error:", error);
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
      setShowSavingsModal(false);
    }
  };

  const handleSubmit = async () => {
    // Validate form
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields correctly.",
        variant: "destructive",
      });
      return;
    }

    // Show savings modal if monthly plan is selected
    if (selectedPlan === "monthly") {
      setModalSelectedPlan(null);
      setShowSavingsModal(true);
      return;
    }

    // Submit order for non-monthly plans
    await submitOrder();
  };

  const proceedWithMonthly = async () => {
    setShowSavingsModal(false);

    // Get the monthly product and set the product_id
    const product = getProductByPlan("monthly");
    if (product) {
      setSelectedProductId(product.product_id);
      setSelectedPlan("monthly");
      console.log("Selected Product ID (Monthly):", product.product_id);
      console.log("Selected Plan: monthly");
      console.log("Product Details:", product);

      toast({
        title: "Plan Selected!",
        description: `You've selected the monthly plan - ${product.product_name}`,
      });
    }
  };

  const proceedWithSelectedPlan = async () => {
    const finalPlan = modalSelectedPlan || selectedPlan;

    // Get the product for the selected plan
    const product = getProductByPlan(finalPlan);
    if (!product) {
      toast({
        title: "Error",
        description: "Product not found for selected plan",
        variant: "destructive",
      });
      return;
    }

    console.log("Selected Product ID:", product.product_id);
    console.log("Selected Plan:", finalPlan);
    console.log("Product Details:", product);

    // Update the selected plan and product ID in state
    setSelectedProductId(product.product_id);
    setSelectedPlan(finalPlan);
    setShowSavingsModal(false);

    // Submit order with the selected plan
    await submitOrder(finalPlan);
  };

  const formatCardNumber = (value: string) => {
    const cleaned = value.replace(/\s/g, "");
    const match = cleaned.match(/.{1,4}/g);
    return match ? match.join(" ") : cleaned;
  };

  const formatExpiry = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    if (cleaned.length >= 2) {
      return cleaned.slice(0, 2) + "/" + cleaned.slice(2, 4);
    }
    return cleaned;
  };

  // GTM Tracking - Purchase Event
  const trackPurchase = (
    orderId: string | number,
    value: number,
    currency: string,
    items: Array<{
      item_id: string | number;
      item_name: string;
      price: number;
      quantity: number;
    }>
  ) => {
    // Ensure dataLayer exists
    if (typeof window !== "undefined" && window.dataLayer) {
      window.dataLayer.push({
        event: "purchase",
        ecommerce: {
          transaction_id: orderId.toString(),
          value: value,
          currency: currency,
          items: items,
        },
      });
      console.log("GTM Purchase Event Tracked:", {
        transaction_id: orderId,
        value: value,
        currency: currency,
        items: items,
      });
    }
  };

  // Handle plan selection and set product_id
  const handlePlanSelection = (planType: string) => {
    setSelectedPlan(planType);
    const product = getProductByPlan(planType);
    if (product) {
      setSelectedProductId(product.product_id);
      console.log("Selected Plan:", planType);
      console.log("Selected Product ID:", product.product_id);
      console.log("Product Details:", product);
    }

    // Reset member price if switching away from monthly or if email is entered, re-check
    if (planType !== "monthly") {
      setMemberPrice(null);
    } else if (email.trim() && validateEmail(email)) {
      // Re-check member price for monthly plan when switching back to it
      setTimeout(() => {
        checkMemberPrice(email);
      }, 100);
    }

    // Reset coupon when changing plans
    if (appliedCoupon) {
      setAppliedCoupon(null);
      setCouponCode("");
      setCouponError("");
    }
  };

  const productData = productDescription[medicationType];

  const planStatic = (plan: string) => {
    const plans = productData.plans as Record<string, (typeof productData.plans)["monthly"]>;
    return plans[plan] ?? plans["3-month"];
  };

  return (
    <div className="min-h-screen bg-white py-4 md:py-6 px-0 md:px-3 lg:px-4">
      <div className="container mx-auto max-w-7xl px-0 md:px-4">
        {/* Logo */}
        <div className="flex justify-center mb-6 md:mb-12 px-4 md:px-0">
          <img src={medberriLogo} alt="medberri" className="h-10 md:h-10" />
        </div>

        <div className="grid lg:grid-cols-[1fr,1.1fr] gap-4 md:gap-6 items-start px-4 md:px-0">
          {/* Left Column - Payment Form */}
          <div className="order-2 lg:order-1 lg:border-r lg:border-primary/30 lg:pr-6">
            <Card className="p-4 md:p-6 shadow-lg border-2 md:border-2 border-y-2 border-x-0 md:border-x-2 border-primary/30 backdrop-blur-sm bg-secondary/50 rounded-none md:rounded-xl">
              {/* Header */}
              <div className="mb-6 pb-4 border-b border-primary/30">
                <h1 className="text-2xl md:text-3xl font-bold mb-2 text-gray-900">
                  Payment Details
                </h1>
                <p className="text-sm md:text-base text-gray-900">
                  Secure checkout • SSL encrypted
                </p>
              </div>

              {/* Contact Information Section */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-4 text-gray-900">
                    Contact Information
                  </h3>

                  <div className="space-y-4">
                    {/* Name Fields */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label
                          htmlFor="firstName"
                          className="text-lg font-medium mb-2 block"
                        >
                          First Name
                        </Label>
                        <Input
                          id="firstName"
                          placeholder="John"
                          value={firstName}
                          onChange={(e) => {
                            setFirstName(e.target.value);
                            if (errors.firstName) {
                              setErrors((prev) => ({ ...prev, firstName: "" }));
                            }
                          }}
                          className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.firstName ? "border-red-500" : ""
                            }`}
                        />
                        {errors.firstName && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.firstName}
                          </p>
                        )}
                      </div>
                      <div>
                        <Label
                          htmlFor="lastName"
                          className="text-lg font-medium mb-2 block"
                        >
                          Last Name
                        </Label>
                        <Input
                          id="lastName"
                          placeholder="Doe"
                          value={lastName}
                          onChange={(e) => {
                            setLastName(e.target.value);
                            if (errors.lastName) {
                              setErrors((prev) => ({ ...prev, lastName: "" }));
                            }
                          }}
                          className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.lastName ? "border-red-500" : ""
                            }`}
                        />
                        {errors.lastName && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.lastName}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Phone */}
                    <div>
                      <Label
                        htmlFor="phone"
                        className="text-lg font-medium mb-2 block"
                      >
                        Phone Number
                      </Label>
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="(555) 555-5555"
                        value={phone}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/\D/g, "");
                          if (cleaned.length <= 10) {
                            setPhone(e.target.value);
                          }
                          if (errors.phone) {
                            setErrors((prev) => ({ ...prev, phone: "" }));
                          }
                        }}
                        maxLength={14}
                        className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.phone ? "border-red-500" : ""
                          }`}
                      />
                      {errors.phone && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.phone}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label
                        htmlFor="email"
                        className="text-lg font-medium mb-2 block"
                      >
                        Email Address{" "}
                        {!selectedProductId && (
                          <span className="text-xs text-muted-foreground">
                            (Select a plan first)
                          </span>
                        )}
                      </Label>
                      <div className="relative">
                        <Input
                          id="email"
                          type="email"
                          placeholder={
                            selectedProductId
                              ? "your@email.com"
                              : "Select a plan first"
                          }
                          value={email}
                          disabled={!selectedProductId}
                          onChange={(e) => {
                            const newEmail = e.target.value;
                            setEmail(newEmail);

                            // Real-time validation
                            if (newEmail.trim()) {
                              const isValid = validateEmail(newEmail);
                              setIsEmailValid(isValid);

                              if (isValid && errors.email) {
                                setErrors((prev) => ({ ...prev, email: "" }));
                              }
                            } else {
                              setIsEmailValid(false);
                            }

                            if (errors.email) {
                              setErrors((prev) => ({ ...prev, email: "" }));
                            }

                            // Reset member price when email changes
                            if (memberPrice) {
                              setMemberPrice(null);
                            }
                          }}
                          onBlur={() => {
                            // Validate on blur as well
                            if (email.trim() && !validateEmail(email)) {
                              setErrors((prev) => ({
                                ...prev,
                                email: "Please enter a valid email address",
                              }));
                            }

                            // Check member price for monthly plans
                            if (
                              email.trim() &&
                              validateEmail(email) &&
                              selectedProductId
                            ) {
                              checkMemberPrice(email);
                            }
                          }}
                          className={`h-14 text-lg pr-12 focus:ring-2 focus:ring-primary/20 ${errors.email
                            ? "border-red-500"
                            : email.trim() && isEmailValid
                              ? "border-green-500"
                              : ""
                            } ${!selectedProductId
                              ? "cursor-not-allowed opacity-60"
                              : ""
                            }`}
                        />
                        {/* Validation Icon */}
                        {email.trim() && (
                          <div className="absolute right-4 top-1/2 -translate-y-1/2">
                            {isEmailValid ? (
                              <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                                <Check className="w-4 h-4 text-gray-900 stroke-[3]" />
                              </div>
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
                                <X className="w-4 h-4 text-gray-900 stroke-[3]" />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      {errors.email && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.email}
                        </p>
                      )}
                      {email.trim() &&
                        isEmailValid &&
                        !errors.email &&
                        !checkingMemberPrice &&
                        !memberPrice && (
                          <p className="text-green-600 text-sm mt-1 flex items-center gap-1">
                            <Check className="w-4 h-4" />
                            Email is valid
                          </p>
                        )}
                      {checkingMemberPrice && (
                        <p className="text-blue-600 text-sm mt-1 flex items-center gap-1">
                          <svg
                            className="animate-spin h-4 w-4"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          Checking member price...
                        </p>
                      )}
                      {/* {memberPrice && selectedPlan === "monthly" && (
                        <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <p className="text-sm font-semibold text-green-800 flex items-center gap-1">
                            <Check className="w-4 h-4" />
                            Member Price Available!
                          </p>
                          <p className="text-lg font-bold text-green-700 mt-1">
                            Your Price: ${memberPrice}
                          </p>
                          <p className="text-xs text-green-600 mt-1">
                            Special member pricing applied for first month
                          </p>
                        </div>
                      )} */}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-4 text-gray-900">
                    Card Information
                  </h3>

                  <div className="space-y-4">
                    <div>
                      <Label
                        htmlFor="cardHolderName"
                        className="text-lg font-medium mb-2 block"
                      >
                        Cardholder Name
                      </Label>
                      <Input
                        id="cardHolderName"
                        placeholder="John Doe"
                        value={cardHolderName}
                        onChange={(e) => setCardHolderName(e.target.value)}
                        className="h-14 text-lg focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    <div>
                      <Label
                        htmlFor="cardNumber"
                        className="text-lg font-medium mb-2 block"
                      >
                        Card Number
                      </Label>
                      <div className="relative">
                        <Input
                          id="cardNumber"
                          placeholder="1234 5678 9012 3456"
                          value={cardNumber}
                          onChange={(e) => {
                            setCardNumber(formatCardNumber(e.target.value));
                            if (errors.cardNumber) {
                              setErrors((prev) => ({
                                ...prev,
                                cardNumber: "",
                              }));
                            }
                          }}
                          maxLength={19}
                          className={`h-14 text-lg pl-12 focus:ring-2 focus:ring-primary/20 ${errors.cardNumber ? "border-red-500" : ""
                            }`}
                        />
                        <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      </div>
                      {errors.cardNumber && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.cardNumber}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label
                          htmlFor="expiry"
                          className="text-lg font-medium mb-2 block"
                        >
                          Expiry
                        </Label>
                        <Input
                          id="expiry"
                          placeholder="MM/YY"
                          value={expiry}
                          onChange={(e) => {
                            setExpiry(formatExpiry(e.target.value));
                            if (errors.expiry) {
                              setErrors((prev) => ({ ...prev, expiry: "" }));
                            }
                          }}
                          maxLength={5}
                          className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.expiry ? "border-red-500" : ""
                            }`}
                        />
                        {errors.expiry && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.expiry}
                          </p>
                        )}
                      </div>
                      <div>
                        <Label
                          htmlFor="cvc"
                          className="text-lg font-medium mb-2 block"
                        >
                          CVV
                        </Label>
                        <Input
                          id="cvc"
                          placeholder="123"
                          value={cvc}
                          onChange={(e) => {
                            setCvc(e.target.value.replace(/\D/g, ""));
                            if (errors.cvc) {
                              setErrors((prev) => ({ ...prev, cvc: "" }));
                            }
                          }}
                          maxLength={4}
                          className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.cvc ? "border-red-500" : ""
                            }`}
                        />
                        {errors.cvc && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.cvc}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Shipping Address */}
                <div className="pt-2 space-y-4">
                  <h3 className="text-xl font-semibold text-gray-900">
                    Shipping Address
                  </h3>
                  <div>
                    <Label
                      htmlFor="addressLine1"
                      className="text-lg font-medium mb-2 block"
                    >
                      Street Address
                    </Label>
                    <Input
                      ref={shippingAddressRef}
                      id="addressLine1"
                      placeholder="Enter your address"
                      value={addressLine1}
                      onChange={(e) => {
                        setAddressLine1(e.target.value);
                        if (errors.addressLine1) {
                          setErrors((prev) => ({ ...prev, addressLine1: "" }));
                        }
                      }}
                      className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.addressLine1 ? "border-red-500" : ""
                        }`}
                    />
                    {errors.addressLine1 && (
                      <p className="text-red-500 text-sm mt-1">
                        {errors.addressLine1}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label
                      htmlFor="addressLine2"
                      className="text-lg font-medium mb-2 block"
                    >
                      Apartment, Suite, etc. (Optional)
                    </Label>
                    <Input
                      id="addressLine2"
                      placeholder="Apt 4B"
                      value={addressLine2}
                      onChange={(e) => setAddressLine2(e.target.value)}
                      className="h-14 text-lg focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label
                        htmlFor="city"
                        className="text-lg font-medium mb-2 block"
                      >
                        City
                      </Label>
                      <Input
                        id="city"
                        placeholder="New York"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          if (errors.city) {
                            setErrors((prev) => ({ ...prev, city: "" }));
                          }
                        }}
                        className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.city ? "border-red-500" : ""
                          }`}
                      />
                      {errors.city && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.city}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label
                        htmlFor="state"
                        className="text-lg font-medium mb-2 block"
                      >
                        State
                      </Label>
                      <Select
                        value={state}
                        onValueChange={(value) => {
                          setState(value);
                          if (errors.state) {
                            setErrors((prev) => ({ ...prev, state: "" }));
                          }
                        }}
                      >
                        <SelectTrigger
                          className={`h-14 text-lg ${errors.state ? "border-red-500" : ""
                            }`}
                        >
                          <SelectValue placeholder="State" />
                        </SelectTrigger>
                        <SelectContent className="max-h-[300px]">
                          {statesList.map((usState) => (
                            <SelectItem
                              key={usState.state_code}
                              value={usState.state_code}
                              className="text-lg py-2"
                            >
                              {usState.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.state && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.state}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <Label
                      htmlFor="zipCode"
                      className="text-lg font-medium mb-2 block"
                    >
                      ZIP Code
                    </Label>
                    <Input
                      id="zipCode"
                      placeholder="10001"
                      value={zipCode}
                      onChange={(e) => {
                        setZipCode(e.target.value.replace(/\D/g, ""));
                        if (errors.zipCode) {
                          setErrors((prev) => ({ ...prev, zipCode: "" }));
                        }
                      }}
                      maxLength={5}
                      className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.zipCode ? "border-red-500" : ""
                        }`}
                    />
                    {errors.zipCode && (
                      <p className="text-red-500 text-sm mt-1">
                        {errors.zipCode}
                      </p>
                    )}
                  </div>
                </div>

                {/* Different Billing Address Checkbox */}
                <div className="pt-2 flex items-center space-x-3">
                  <Checkbox
                    id="differentBilling"
                    checked={differentBilling}
                    onCheckedChange={(checked) =>
                      setDifferentBilling(checked as boolean)
                    }
                    className="h-5 w-5"
                  />
                  <Label
                    htmlFor="differentBilling"
                    className="text-lg font-medium cursor-pointer"
                  >
                    Use different billing address
                  </Label>
                </div>

                {/* Billing Address (conditional) */}
                {differentBilling && (
                  <div className="pt-2 space-y-4">
                    <h3 className="text-xl font-semibold pt-2 text-gray-900">
                      Billing Address
                    </h3>

                    <div>
                      <Label
                        htmlFor="billingAddressLine1"
                        className="text-lg font-medium mb-2 block"
                      >
                        Street Address
                      </Label>
                      <Input
                        ref={billingAddressRef}
                        id="billingAddressLine1"
                        placeholder="Enter your address"
                        value={billingAddressLine1}
                        onChange={(e) => {
                          setBillingAddressLine1(e.target.value);
                          if (errors.billingAddressLine1) {
                            setErrors((prev) => ({
                              ...prev,
                              billingAddressLine1: "",
                            }));
                          }
                        }}
                        className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.billingAddressLine1 ? "border-red-500" : ""
                          }`}
                      />
                      {errors.billingAddressLine1 && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.billingAddressLine1}
                        </p>
                      )}
                    </div>

                    <div>
                      <Label
                        htmlFor="billingAddressLine2"
                        className="text-lg font-medium mb-2 block"
                      >
                        Apartment, Suite, etc. (Optional)
                      </Label>
                      <Input
                        id="billingAddressLine2"
                        placeholder="Apt 4B"
                        value={billingAddressLine2}
                        onChange={(e) => setBillingAddressLine2(e.target.value)}
                        className="h-14 text-lg focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label
                          htmlFor="billingCity"
                          className="text-lg font-medium mb-2 block"
                        >
                          City
                        </Label>
                        <Input
                          id="billingCity"
                          placeholder="New York"
                          value={billingCity}
                          onChange={(e) => {
                            setBillingCity(e.target.value);
                            if (errors.billingCity) {
                              setErrors((prev) => ({
                                ...prev,
                                billingCity: "",
                              }));
                            }
                          }}
                          className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.billingCity ? "border-red-500" : ""
                            }`}
                        />
                        {errors.billingCity && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.billingCity}
                          </p>
                        )}
                      </div>
                      <div>
                        <Label
                          htmlFor="billingState"
                          className="text-lg font-medium mb-2 block"
                        >
                          State
                        </Label>
                        <Select
                          value={billingState}
                          onValueChange={(value) => {
                            setBillingState(value);
                            if (errors.billingState) {
                              setErrors((prev) => ({
                                ...prev,
                                billingState: "",
                              }));
                            }
                          }}
                        >
                          <SelectTrigger
                            className={`h-14 text-lg ${errors.billingState ? "border-red-500" : ""
                              }`}
                          >
                            <SelectValue placeholder="State" />
                          </SelectTrigger>
                          <SelectContent className="max-h-[300px]">
                            {statesList.map((usState) => (
                              <SelectItem
                                key={usState.state_code}
                                value={usState.state_code}
                                className="text-lg py-2"
                              >
                                {usState.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.billingState && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.billingState}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <Label
                        htmlFor="billingZipCode"
                        className="text-lg font-medium mb-2 block"
                      >
                        ZIP Code
                      </Label>
                      <Input
                        id="billingZipCode"
                        placeholder="10001"
                        value={billingZipCode}
                        onChange={(e) => {
                          setBillingZipCode(e.target.value.replace(/\D/g, ""));
                          if (errors.billingZipCode) {
                            setErrors((prev) => ({
                              ...prev,
                              billingZipCode: "",
                            }));
                          }
                        }}
                        maxLength={5}
                        className={`h-14 text-lg focus:ring-2 focus:ring-primary/20 ${errors.billingZipCode ? "border-red-500" : ""
                          }`}
                      />
                      {errors.billingZipCode && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.billingZipCode}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Submit Button */}
                <div className="pt-6">
                  <Button
                    variant="hero"
                    size="lg"
                    className="w-full py-6 text-lg font-bold shadow-lg md:hover:shadow-xl transition-shadow active:scale-[0.98]"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? "Processing..."
                      : "Complete Secure Checkout"}
                  </Button>
                </div>

                {/* Security Badge */}
                <div className="flex items-center justify-center gap-2 text-xs text-gray-400 pt-2 md:pt-3">
                  <svg
                    className="w-4 h-4"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="font-medium">
                    Secured by 256-bit SSL encryption
                  </span>
                </div>

                {/* Terms */}
                <p className="text-[10px] md:text-xs text-gray-400 text-center leading-relaxed pt-2 opacity-80 px-2">
                  By completing checkout, you agree to our terms and authorize
                  recurring payments according to your selected plan.
                </p>
              </div>
            </Card>
          </div>

          {/* Right Column - Plan Selection */}
          <div className="order-1 lg:order-2 md:sticky md:top-0">
            <div className="mb-4 text-center lg:text-left">
              <h2 className="text-2xl md:text-3xl font-bold mb-2 text-gray-900">
                Choose Your Plan
              </h2>
              <p className="text-sm md:text-base text-gray-900">
                {medicationType === "tirzepatide"
                  ? "All plans include free shipping and automatic refills. Cancel or change anytime."
                  : "All plans include free shipping, automatic refills, and the flexibility to cancel or change anytime."
                }
              </p>

              <div className="relative flex cursor-pointer items-center justify-center">
                <div
                  className="toggle peer flex items-center rounded-sm text-white font-bold text-center p-2 mt-4"
                >
                  <div className={`grow py-1 px-6 rounded ${medicationType == 'tirzepatide' ? 'bg-white text-primary' : ''}`} onClick={() => { navigate('/?product=tirzepatide', { replace: true }) }}>Tirzepatide</div>
                  <div className={`grow py-1 px-6 rounded ${medicationType == 'semaglutide' ? 'bg-white text-primary' : ''}`} onClick={() => { navigate('/?product=semaglutide', { replace: true }) }}>Semaglutide</div>
                </div>
              </div>
              {/* Selected Product Info */}
              {/* {selectedProductId && (
                <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm font-semibold text-green-800">
                    ✓ Selected Product ID: {selectedProductId}
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    Plan: {selectedPlan}
                  </p>
                </div>
              )} */}
            </div>

            <div className="space-y-3">
              {/* Monthly Plan — prices from API */}
              <Card
                className={`p-4 md:p-5 rounded-xl cursor-pointer transition-colors duration-200 ${selectedPlan === "monthly"
                  ? "border-2 border-primary bg-primary text-primary-foreground shadow-xl ring-2 ring-primary/30"
                  : "border-[4px] border-border md:hover:border-primary/50 md:hover:shadow-lg bg-card"
                  }`}
                onClick={() => handlePlanSelection("monthly")}
              >
                <div className="text-center">
                  <h3 className="text-base md:text-lg font-bold">Monthly Plan</h3>
                  {planStatic("monthly").promo ? (
                    <p className={`text-sm mt-1 ${selectedPlan === "monthly" ? "text-primary-foreground/90" : "text-gray-600"}`}>
                      {planStatic("monthly").promo}
                    </p>
                  ) : null}
                  {loadingProducts ? (
                    <p className="text-xl md:text-2xl font-bold mt-2">Loading...</p>
                  ) : (
                    (() => {
                      const product = getProductByPlan("monthly");
                      if (!product) {
                        return (
                          <p className={`text-sm mt-2 ${selectedPlan === "monthly" ? "text-primary-foreground/90" : "text-amber-700"}`}>
                            Monthly plan pricing is unavailable. Please refresh the page.
                          </p>
                        );
                      }
                      const list = parseProductPrice(product.price);
                      const effective =
                        memberPrice && selectedPlan === "monthly"
                          ? parseFloat(memberPrice)
                          : list;
                      return (
                        <>
                          <p className="text-xl md:text-2xl font-bold mt-2">
                            ${formatMoneyNumber(effective)}
                            <span className="text-sm opacity-90"> / month</span>
                          </p>
                          {planStatic("monthly").afterpromo ? (
                            <p className={`text-sm mt-1 ${selectedPlan === "monthly" ? "opacity-90" : "text-gray-600"}`}>
                              {planStatic("monthly").afterpromo}
                            </p>
                          ) : null}
                          <p className={`text-xs mt-2 ${selectedPlan === "monthly" ? "opacity-80" : "text-gray-500"}`}>
                            {product.product_name}
                          </p>
                          {/* <div className={`mt-3 text-xs space-y-0.5 ${selectedPlan === "monthly" ? "text-primary-foreground/90" : "text-gray-600"}`}>
                            <p>📦 1-month supply delivered monthly</p>
                            {medicationType === "tirzepatide" ? (
                              <>
                                <p>❌ No savings — pay as you go</p>
                                <p>✅ Perfect if you&apos;re trying it for the first time</p>
                              </>
                            ) : (
                              <>
                                <p>💸 Pay as you go — no long-term commitment</p>
                                <p>✅ Great if you&apos;re trying it for the first time</p>
                              </>
                            )}
                          </div> */}
                        </>
                      );
                    })()
                  )}
                </div>
              </Card>

              {/* 3-Month Plan */}
              <Card
                className={`p-4 md:p-5 rounded-xl cursor-pointer transition-colors duration-200 ${selectedPlan === "3-month"
                  ? "border-2 border-primary bg-primary text-primary-foreground shadow-xl ring-2 ring-primary/30"
                  : "border-[4px] border-border md:hover:border-primary/50 md:hover:shadow-lg bg-card"
                  }`}
                onClick={() => handlePlanSelection("3-month")}
              >
                <div className="text-center">
                  <h3 className="text-base md:text-lg font-bold">3-Month Plan</h3>
                  {loadingProducts ? (
                    <p className="text-xl md:text-2xl font-bold mt-2">Loading...</p>
                  ) : (
                    (() => {
                      const product = getProductByPlan("3-month");
                      const pm = prepaidPerMonth("3-month");
                      const save = savingsVsPayingMonthly("3-month");
                      if (!product) {
                        return (
                          <p className={`text-sm mt-2 ${selectedPlan === "3-month" ? "text-primary-foreground/90" : "text-amber-700"}`}>
                            3-month plan not found in catalog. Please refresh.
                          </p>
                        );
                      }
                      const total = parseProductPrice(product.price);
                      return (
                        <>
                          {pm ? (
                            <p className={`text-lg md:text-xl font-bold mt-2`}>
                              ${pm}/month
                            </p>
                          ) : null}
                          <p className={`text-sm mt-1`}>
                            ${formatMoneyNumber(total)} total (3 months)
                          </p>
                          {save != null ? (
                            <p
                              className={`text-sm font-semibold mt-1 ${selectedPlan === "3-month" ? "text-green-300" : "text-green-600"}`}
                            >
                              Save ${formatMoneyNumber(save)} vs. paying monthly
                            </p>
                          ) : null}
                          <p className={`text-xs mt-2 ${selectedPlan === "3-month" ? "opacity-80" : "text-gray-500"}`}>
                            {planStatic("3-month").shippingInterval}
                          </p>
                        </>
                      );
                    })()
                  )}
                </div>
              </Card>

              <p className="text-md font-bold text-green-600 text-center">
                Lock in a longer plan today
                <br />
                so you don&apos;t run out!
              </p>

              {/* 6-Month Plan */}
              <Card
                style={{ borderColor: "rgb(74 222 128 / var(--tw-text-opacity, 1))" }}
                className={`p-4 md:p-5 rounded-xl cursor-pointer transition-colors duration-200 ${selectedPlan === "6-month"
                  ? "border-2 border-primary bg-primary text-primary-foreground shadow-xl ring-2 ring-primary/30"
                  : "border-[4px] border-border md:hover:border-primary/50 md:hover:shadow-lg bg-card"
                  }`}
                onClick={() => handlePlanSelection("6-month")}
              >
                <div className="text-center">
                  <h3 className="text-base md:text-lg lg:text-xl font-bold">6-Month Plan</h3>
                  {loadingProducts ? (
                    <p className="text-xl md:text-2xl font-bold mt-2">Loading...</p>
                  ) : (
                    (() => {
                      const product = getProductByPlan("6-month");
                      const pm = prepaidPerMonth("6-month");
                      const save = savingsVsPayingMonthly("6-month");
                      if (!product) {
                        return (
                          <p className={`text-sm mt-2 ${selectedPlan === "6-month" ? "text-primary-foreground/90" : "text-amber-700"}`}>
                            6-month plan not found in catalog. Please refresh.
                          </p>
                        );
                      }
                      const total = parseProductPrice(product.price);
                      return (
                        <>
                          {pm ? (
                            <p className="text-lg md:text-xl font-bold mt-2">
                              ${pm}/month
                            </p>
                          ) : null}
                          <p className="text-sm mt-1">${formatMoneyNumber(total)} total (6 months)</p>
                          {save != null ? (
                            <p
                              className={`text-sm font-semibold mt-1 ${selectedPlan === "6-month" ? "text-green-300" : "text-green-600"}`}
                            >
                              Save ${formatMoneyNumber(save)} vs. paying monthly
                            </p>
                          ) : null}
                          <p className={`text-xs mt-2 ${selectedPlan === "6-month" ? "opacity-80" : "text-gray-500"}`}>
                            {planStatic("6-month").shippingInterval}
                          </p>
                        </>
                      );
                    })()
                  )}
                </div>
              </Card>

              {/* 12-Month Plan */}
              <Card
                className={`p-4 md:p-5 rounded-xl cursor-pointer transition-colors duration-200 ${selectedPlan === "12-month"
                  ? "border-2 border-primary bg-primary text-primary-foreground shadow-xl ring-2 ring-primary/30"
                  : "border-[4px] border-border md:hover:border-primary/50 md:hover:shadow-lg bg-card"
                  }`}
                onClick={() => handlePlanSelection("12-month")}
              >
                <div className="text-center">
                  <h3 className="text-base md:text-lg font-bold">12-Month Plan</h3>
                  {loadingProducts ? (
                    <p className="text-xl md:text-2xl font-bold mt-2">Loading...</p>
                  ) : (
                    (() => {
                      const product = getProductByPlan("12-month");
                      const pm = prepaidPerMonth("12-month");
                      const save = savingsVsPayingMonthly("12-month");
                      if (!product) {
                        return (
                          <p className={`text-sm mt-2 ${selectedPlan === "12-month" ? "text-primary-foreground/90" : "text-amber-700"}`}>
                            12-month plan not found in catalog. It may be unavailable for this medication.
                          </p>
                        );
                      }
                      const total = parseProductPrice(product.price);
                      return (
                        <>
                          {pm ? (
                            <p className="text-lg md:text-xl font-bold mt-2">
                              ${pm}/month
                            </p>
                          ) : null}
                          <p className="text-sm mt-1">${formatMoneyNumber(total)} total (12 months)</p>
                          {save != null ? (
                            <p
                              className={`text-sm font-semibold mt-1 ${selectedPlan === "12-month" ? "text-green-300" : "text-green-600"}`}
                            >
                              Save ${formatMoneyNumber(save)} vs. paying monthly
                            </p>
                          ) : null}
                          <p className={`text-xs mt-2 ${selectedPlan === "12-month" ? "opacity-80" : "text-gray-500"}`}>
                            {planStatic("12-month").shippingInterval}
                          </p>
                        </>
                      );
                    })()
                  )}
                </div>
              </Card>

              {/* What's Included */}
              <Card className="p-4 md:p-5 bg-secondary/50 border border-primary/30 shadow-md md:px-8">

                <div className="space-y-4">
                  <div className="flex mt-6">

                    <img className="me-2" height={70} style={{ height: '70px' }} src={productThumb} />
                    <div>
                      <h2 className="text-primary font-extrabold">{productData.name}</h2>
                      <p className="text-grey text-xxs leading-none">{productData.description}</p>
                      <p className="text-grey text-xxs leading-none">{planStatic(selectedPlan).shippingInterval}</p>
                    </div>
                    <div className="flex-1"></div>
                    <div>
                      {/* Display member price if available for monthly plan, otherwise show regular price */}
                      <h2 className="text-primary font-extrabold text-lg">
                        ${getDisplayPrice()}
                        {memberPrice && selectedPlan === "monthly" && (
                          <span className="block text-xs text-green-600 font-semibold">Member Price</span>
                        )}
                      </h2>
                      <p className="text-grey text-xxs text-right leading-none">{planStatic(selectedPlan).billingInterval}</p>
                    </div>
                  </div>
                  <hr />
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs md:text-sm">
                      <span className="text-primary text-lg font-extrabold flex items-center">
                        <img className="float-left mr-3 summary-icon" src={dollarIcon} />
                        All Dosages Same Price
                      </span>
                      <span className="font-extrabold text-sm uppercase text-green-600">
                        Free
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs md:text-sm">
                      <span className="text-primary text-lg font-extrabold flex items-center">
                        <img className="float-left mr-3 summary-icon" src={clinicIcon} />
                        Telehealth Visits*
                      </span>
                      <span className="font-extrabold text-sm uppercase text-green-600">
                        Free
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs md:text-sm">
                      <span className="text-primary text-lg font-extrabold flex items-center">
                        <img className="float-left mr-3 summary-icon" src={chatIcon} />
                        Unlimited Clinical Chat*
                      </span>
                      <span className="font-extrabold text-sm uppercase text-green-600">
                        Free
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs md:text-sm">
                      <span className="text-primary text-lg font-extrabold flex items-center">
                        <img className="float-left mr-3 summary-icon" src={shippingIcon} />
                        Express Cold Shipping
                      </span>
                      <span className="font-extrabold text-sm uppercase text-green-600">
                        Free
                      </span>
                    </div>
                    {(selectedPlan === "6-month" || selectedPlan === "12-month") && (
                      <div className="flex items-center justify-between text-xs md:text-sm pt-1.5 border-t border-primary/20">
                        <span className="text-primary text-lg font-extrabold">Priority Support</span>
                        <span className="font-extrabold text-sm uppercase text-green-600">
                          Free
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <hr className="mt-5" />
                <p className="text-xxs leading-none mt-1">
                  *The clinician consultation fee is included in the program cost and is paid directly to our independent doctor network partners. This fee is processed regardless of whether you qualify for treatment or receive a prescription. If your consultation results in a denial, you will not be responsible for this payment.
                </p>

                <h2 className="mt-5 text-primary font-bold text-lg">
                  {planStatic(selectedPlan).planDuration} Plan
                  <span className="bg-green-600 rounded-full font-bold text-white text-sm py-1 px-3 ms-2">
                    {planStatic(selectedPlan).badge}
                  </span>
                </h2>

                <h3 className="mt-5 text-primary font-extrabold text-md">{planStatic(selectedPlan).amountSaved}</h3>
                <p className="text-base text-sm">{planStatic(selectedPlan).amountSavedDescription}</p>
                <h3 className="mt-5 text-primary font-extrabold text-md">{planStatic(selectedPlan).percentageSaved}</h3>
                <p className="text-base text-sm">{planStatic(selectedPlan).percentageSavedDescription}</p>

                {/* Coupon Code Section */}
                <Card className="p-4 md:p-5  border border-primary/30  mt-5">
                  <h3 className="text-base md:text-lg font-bold mb-3 text-gray-900">
                    Have a Coupon Code?
                  </h3>
                  {!appliedCoupon ? (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <Input
                          placeholder="Enter coupon code"
                          value={couponCode}
                          onChange={(e) => {
                            setCouponCode(e.target.value.toUpperCase());
                            setCouponError("");
                          }}
                          className="h-12 text-base flex-1"
                          disabled={checkingCoupon || !selectedProductId}
                        />
                        <Button
                          onClick={checkCouponCode}
                          disabled={checkingCoupon || !couponCode.trim() || !selectedProductId}
                          className="h-12 px-6 font-semibold whitespace-nowrap"
                          variant="default"
                        >
                          {checkingCoupon ? "Checking..." : "Apply"}
                        </Button>
                      </div>
                      {couponError && (
                        <p className="text-red-500 text-sm flex items-center gap-1">
                          <X className="w-4 h-4" />
                          {couponError}
                        </p>
                      )}
                      {!selectedProductId && (
                        <p className="text-amber-600 text-sm">
                          Please select a plan first to apply coupon
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-green-800 flex items-center gap-1">
                            <Check className="w-4 h-4" />
                            Coupon Applied: {couponCode}
                          </p>
                          {appliedCoupon.discount_percent && parseFloat(appliedCoupon.discount_percent) > 0 && (
                            <p className="text-lg font-bold text-green-700 mt-1">
                              {appliedCoupon.discount_percent}% OFF
                            </p>
                          )}
                          {appliedCoupon.discount_amount && parseFloat(appliedCoupon.discount_amount) > 0 && (
                            <p className="text-lg font-bold text-green-700 mt-1">
                              ${appliedCoupon.discount_amount} OFF
                            </p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={removeCoupon}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>

                {/* Order Summary */}
                {selectedProductId && (
                  <Card className="p-4 md:p-5 bg-gradient-to-br from-primary/5 to-primary/10 border-2 border-primary  mt-5">
                    <h3 className="text-base md:text-lg font-bold mb-4 text-center text-gray-900">
                      Order Summary
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center pb-2 border-b border-primary/20">
                        <span className="text-sm md:text-base text-gray-900">
                          Subtotal:
                          {memberPrice && selectedPlan === "monthly" && (
                            <span className="block text-xs text-green-600 font-semibold">Member Price Applied</span>
                          )}
                        </span>
                        <span className="text-base md:text-lg font-semibold text-gray-900">
                          ${calculateFinalPrice().subtotal}
                        </span>
                      </div>
                      {appliedCoupon && parseFloat(calculateFinalPrice().discount) > 0 && (
                        <div className="flex justify-between items-center pb-2 border-b border-primary/20">
                          <span className="text-sm md:text-base text-green-700 font-medium">
                            Discount:
                          </span>
                          <span className="text-base md:text-lg font-bold text-green-700">
                            -${calculateFinalPrice().discount}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-2">
                        <span className="text-base md:text-lg font-bold text-gray-900">Total:</span>
                        <span className="text-xl md:text-2xl font-bold text-primary">
                          ${calculateFinalPrice().total}
                        </span>
                      </div>
                    </div>
                  </Card>
                )}

              </Card>




            </div>
          </div>
        </div>

        {/* Savings Modal */}
        <Dialog open={showSavingsModal} onOpenChange={setShowSavingsModal}>
          <DialogContent className="max-w-xl p-0 overflow-hidden border-2 border-primary/20">
            {/* Header with gradient */}
            <div className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-5 text-center relative overflow-hidden">
              <div className="absolute inset-0 opacity-10">
                <div className="absolute top-0 left-0 w-24 h-24 bg-white rounded-full -translate-x-12 -translate-y-12"></div>
                <div className="absolute bottom-0 right-0 w-32 h-32 bg-white rounded-full translate-x-16 translate-y-16"></div>
              </div>
              <div className="relative">
                <div className="flex justify-center mb-3">
                  <div className="bg-gray-100 border border-gray-600/30 p-3 rounded-full backdrop-blur-sm">
                    <Sparkles className="w-8 h-8" />
                  </div>
                </div>
                <DialogTitle className="text-2xl md:text-3xl font-bold mb-2">
                  Wait! Unlock Huge Savings 💰
                </DialogTitle>
                <p className="text-base md:text-lg text-primary-foreground/90">
                  Switch to a multi-month plan and save big on your weight loss
                  journey
                </p>
              </div>
            </div>

            {/* Savings Cards */}
            <div className="p-5 space-y-3 bg-gradient-to-b from-background to-secondary/30">
              {!modalSelectedPlan ? (
                <>
                  {/* 3 Month Plan */}
                  {(() => {
                    const product = getProductByPlan("3-month");
                    const save = savingsVsPayingMonthly("3-month");
                    return product ? (
                      <Card
                        className="p-4 border-2 border-primary/20 hover:border-primary/40 transition-all cursor-pointer hover:shadow-lg bg-white"
                        onClick={() => setModalSelectedPlan("3-month")}
                      >
                        <div className="flex items-center justify-between flex-wrap gap-3">
                          <div className="flex-1 min-w-[160px]">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-lg font-bold">3-Month Plan</h3>
                            </div>
                            <p className="text-muted-foreground text-sm">
                              ${formatMoneyNumber(parseProductPrice(product.price))} total
                              {prepaidPerMonth("3-month") ? (
                                <span className="block text-xs mt-0.5">
                                  (${prepaidPerMonth("3-month")}/mo)
                                </span>
                              ) : null}
                            </p>
                            {save != null ? (
                              <p className="text-xs text-green-700 font-semibold mt-1">
                                Save ${formatMoneyNumber(save)} vs. monthly
                              </p>
                            ) : null}
                          </div>
                          <div className="text-right">
                            <div className="flex items-center gap-2 text-green-600 font-bold text-base mb-1">
                              <TrendingDown className="w-4 h-4" />
                              Great Value
                            </div>
                          </div>
                        </div>
                      </Card>
                    ) : null;
                  })()}

                  {/* 6 Month Plan */}
                  {(() => {
                    const product = getProductByPlan("6-month");
                    const save = savingsVsPayingMonthly("6-month");
                    return product ? (
                      <Card
                        className="p-4 border-2 border-primary/20 hover:border-primary/40 transition-all cursor-pointer hover:shadow-lg bg-white"
                        onClick={() => setModalSelectedPlan("6-month")}
                      >
                        <div className="flex items-center justify-between flex-wrap gap-3">
                          <div className="flex-1 min-w-[160px]">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-lg font-bold">⚡ 6-Month Plan</h3>
                            </div>
                            <p className="text-muted-foreground text-sm">
                              ${formatMoneyNumber(parseProductPrice(product.price))} total
                              {prepaidPerMonth("6-month") ? (
                                <span className="block text-xs mt-0.5">
                                  (${prepaidPerMonth("6-month")}/mo)
                                </span>
                              ) : null}
                            </p>
                            {save != null ? (
                              <p className="text-xs text-green-700 font-semibold mt-1">
                                Save ${formatMoneyNumber(save)} vs. monthly
                              </p>
                            ) : null}
                            <div className="text-xs text-gray-600 space-y-0.5 mt-2">
                              <p>📦 {planStatic("6-month").shippingInterval}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="flex items-center gap-2 text-green-600 font-bold text-base mb-1">
                              <TrendingDown className="w-4 h-4" />
                              Better Value
                            </div>
                          </div>
                        </div>
                      </Card>
                    ) : null;
                  })()}

                  {/* 12 Month Plan */}
                  {(() => {
                    const product = getProductByPlan("12-month");
                    const save = savingsVsPayingMonthly("12-month");
                    return product ? (
                      <Card
                        className="p-4 border-2 border-primary/20 hover:border-primary/40 transition-all cursor-pointer hover:shadow-lg bg-white"
                        onClick={() => setModalSelectedPlan("12-month")}
                      >
                        <div className="flex items-center justify-between flex-wrap gap-3">
                          <div className="flex-1 min-w-[160px]">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-lg font-bold">🏆 12-Month Plan</h3>
                            </div>
                            <p className="text-muted-foreground text-sm">
                              ${formatMoneyNumber(parseProductPrice(product.price))} total
                              {prepaidPerMonth("12-month") ? (
                                <span className="block text-xs mt-0.5">
                                  (${prepaidPerMonth("12-month")}/mo)
                                </span>
                              ) : null}
                            </p>
                            {save != null ? (
                              <p className="text-xs text-green-700 font-semibold mt-1">
                                Save ${formatMoneyNumber(save)} vs. monthly
                              </p>
                            ) : null}
                            <div className="text-xs text-gray-600 space-y-0.5 mt-2">
                              <p>📦 {planStatic("12-month").shippingInterval}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="flex items-center gap-2 text-green-600 font-bold text-base mb-1">
                              <TrendingDown className="w-4 h-4" />
                              Best savings
                            </div>
                          </div>
                        </div>
                      </Card>
                    ) : null;
                  })()}

                  {/* Continue with Monthly Button */}
                  <div className="pt-3 space-y-2">
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={async () => {
                        setShowSavingsModal(false);
                        await submitOrder("monthly");
                      }}
                      disabled={isSubmitting}
                      className="w-full text-base py-5 border-2 font-semibold hover:bg-accent/50"
                    >
                      {isSubmitting
                        ? "Processing..."
                        : "No thanks, continue with monthly plan"}
                    </Button>
                    <p className="text-center text-sm text-muted-foreground font-medium">
                      {(() => {
                        const monthlyProduct = getProductByPlan("monthly");
                        if (!monthlyProduct) {
                          return "Unable to load monthly pricing. Please refresh.";
                        }

                        let monthlyPrice =
                          memberPrice && selectedPlan === "monthly"
                            ? parseFloat(memberPrice)
                            : parseProductPrice(monthlyProduct.price);

                        let monthlyDiscount = 0;

                        if (appliedCoupon) {
                          if (appliedCoupon.discount_percent && parseFloat(appliedCoupon.discount_percent) > 0) {
                            monthlyDiscount = (monthlyPrice * parseFloat(appliedCoupon.discount_percent)) / 100;
                          } else if (appliedCoupon.discount_amount && parseFloat(appliedCoupon.discount_amount) > 0) {
                            monthlyDiscount = parseFloat(appliedCoupon.discount_amount);
                          }
                        }

                        const finalMonthlyPrice = Math.max(0, monthlyPrice - monthlyDiscount);

                        if (appliedCoupon && monthlyDiscount > 0) {
                          return `You'll pay $${finalMonthlyPrice.toFixed(2)}/month with your discount`;
                        }

                        return `You'll pay $${formatMoneyNumber(monthlyPrice)}/month without multi-month savings`;
                      })()}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* Selected Plan Review */}
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-bold mb-1">
                      Review Your Selection
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      You've chosen a great plan with huge savings!
                    </p>
                  </div>

                  <Card className="p-5 border-2 border-green-500 bg-gradient-to-br from-green-50 to-green-100/50">
                    <div className="flex items-center justify-center mb-3">
                      <div className="bg-green-500 text-gray-900 px-3 py-1 rounded-full text-sm font-bold">
                        {modalSelectedPlan === "12-month"
                          ? "BEST VALUE ⭐"
                          : modalSelectedPlan === "6-month"
                            ? "EXCELLENT VALUE ✓"
                            : "GREAT CHOICE ✓"}
                      </div>
                    </div>

                    <div className="text-center space-y-3">
                      <h4 className="text-2xl font-bold">
                        {modalSelectedPlan === "3-month" && "3-Month Plan"}
                        {modalSelectedPlan === "6-month" && "6-Month Plan"}
                        {modalSelectedPlan === "12-month" && "12-Month Plan"}
                      </h4>

                      {(() => {
                        const product = modalSelectedPlan ? getProductByPlan(modalSelectedPlan) : null;
                        return product ? (
                          <>
                            <div className="flex items-center justify-center gap-2">
                              <span className="text-3xl font-bold text-green-700">
                                ${formatMoneyNumber(parseProductPrice(product.price))}
                              </span>
                            </div>

                            <div className="bg-white rounded-lg p-4 space-y-2">
                              <div className="flex justify-between items-center">
                                <span className="text-base">Product:</span>
                                <span className="text-sm font-bold text-right">
                                  {product.product_name}
                                </span>
                              </div>
                              <div className="flex justify-between items-center pt-2 border-t">
                                <span className="text-base font-semibold">
                                  Total Price:
                                </span>
                                <span className="text-2xl font-bold text-green-600">
                                  ${formatMoneyNumber(parseProductPrice(product.price))}
                                </span>
                              </div>
                            </div>
                          </>
                        ) : null;
                      })()}
                    </div>
                  </Card>

                  {/* Action Buttons */}
                  <div className="space-y-2 pt-3">
                    <Button
                      variant="hero"
                      size="lg"
                      onClick={proceedWithSelectedPlan}
                      className="w-full text-lg py-5 font-bold"
                    >
                      Proceed to Checkout
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => setModalSelectedPlan(null)}
                      className="w-full text-base py-4 border-2"
                    >
                      ← Choose Different Plan
                    </Button>
                  </div>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default Payment;
