import { useEffect, useState, useCallback, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import CheckOutHeader from "@/components/CheckOutHeader";
import LowStockBanner from "@/components/LowStockBanner";
import { Check, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import tirzepatideImage from "@/assets/product_image.png";
import semaglutideImage from "@/assets/product_image.png";
import nasalsprayImage from "@/assets/nasal.png";
// import tirzepatideImage from "@/assets/trizepatide-fmmeds-bottle-withShadow.png";
// import semaglutideImage from "@/assets/semaglutide-fmmeds-bottle-withShadow.png";
import fedExIcon from "@/assets/fedex_icon.svg";
import giftIcon from "@/assets/gift_icon.png";
import priceTagIcon from "@/assets/price_tag_icon.svg";
import includesIcon1 from "@/assets/includes_icon_1.png";
import includesIcon2 from "@/assets/includes_icon_2.png";
import includesIcon3 from "@/assets/black_logo.png";
import includesIcon4 from "@/assets/includes_icon_4.png";
import doctorIcon from "@/assets/icon_pc.png";
import {
  useCheckoutFlow,
  isAntiAgingMedication,
  parseMedicationTypeFromProductParam,
  type QuestionnaireCheckoutState,
} from "@/context/CheckoutFlowContext";
import { formatSavingsUsdDisplay, parseProductPrice } from "@/lib/checkoutHelpers";
import { affiliateSearchForNavigate, mergeAffiliateIntoSearch } from "@/lib/affiliateTracking";
import CheckoutFooter from "./questions/checkout-footer";

const Plans = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { search } = location;
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [bootDone, setBootDone] = useState(false);
  const [showCoupon, setShowCoupon] = useState(false);
  const bootOnce = useRef(false);

  const {
    hydrateFromQuestionnaire,
    tryRestoreFromStorage,
    bootstrapFromSearchParams,
    medicationType,
    setMedicationType,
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
    appliedCoupon,
    setAppliedCoupon,
    selectedProductId,
    couponCode,
    setCouponCode,
    couponError,
    setCouponError,
    checkingCoupon,
    checkCouponCode,
    errors,
    setErrors,
    isEmailValid,
    setIsEmailValid,
    checkingMemberPrice,
    memberPrice,
    setMemberPrice,
    getProductByPlan,
    calculateFinalPrice,
    getPricePerDay,
    getTotalSavingsDisplay,
    getPlanShippingInterval,
    productDisplayName,
    validateEmail,
    validateContactForm,
    checkMemberPrice,
    couponAutoAppliedRef,
  } = useCheckoutFlow();

  useEffect(() => {
    if (bootOnce.current) return;
    bootOnce.current = true;
    window.scrollTo(0, 0);
    const st = location.state as QuestionnaireCheckoutState | undefined;
    if (st?.medicationType) {
      hydrateFromQuestionnaire(st);
      navigate(`${location.pathname}${search}`, {
        replace: true,
        state: {},
      });
      setBootDone(true);
      return;
    }
    if (tryRestoreFromStorage()) {
      setBootDone(true);
      return;
    }
    void bootstrapFromSearchParams(searchParams).then(() => setBootDone(true));
  }, [
    hydrateFromQuestionnaire,
    navigate,
    search,
    tryRestoreFromStorage,
    bootstrapFromSearchParams,
    searchParams,
    location.pathname,
  ]);

  useEffect(() => {
    if (appliedCoupon) {
      setShowCoupon(true);
      if (appliedCoupon.data?.code)
        setCouponCode(appliedCoupon.data.code);
    }
  }, [appliedCoupon, setCouponCode]);

  useEffect(() => {
    if (
      selectedProductId &&
      couponCode === "Truelyrx15OFF" &&
      !appliedCoupon &&
      !checkingCoupon &&
      !couponAutoAppliedRef.current
    ) {
      const t = setTimeout(() => {
        void checkCouponCode();
        couponAutoAppliedRef.current = true;
      }, 500);
      return () => clearTimeout(t);
    }
  }, [
    selectedProductId,
    selectedPlan,
    couponCode,
    appliedCoupon,
    checkingCoupon,
    checkCouponCode,
    couponAutoAppliedRef,
  ]);

  const handlePlanSelection = useCallback(
    (planType: string) => {
      setSelectedPlan(planType);
      setMemberPrice(null);
      if (appliedCoupon) {
        setAppliedCoupon(null);
        setCouponError("");
        couponAutoAppliedRef.current = false;
      }
    },
    [
      setSelectedPlan,
      setMemberPrice,
      appliedCoupon,
      setAppliedCoupon,
      setCouponError,
      couponAutoAppliedRef,
    ],
  );

  const setMedicationTypeWithUrl = useCallback(
    (med: "semaglutide" | "tirzepatide") => {
      setMedicationType(med);
      const next = new URLSearchParams(searchParams);
      next.set("product", med);
      const q = mergeAffiliateIntoSearch(`?${next.toString()}`).replace(/^\?/, "");
      navigate({ pathname: location.pathname, search: q || undefined }, { replace: true });
    },
    [setMedicationType, searchParams, navigate, location.pathname],
  );

  useEffect(() => {
    const parsedMedication = parseMedicationTypeFromProductParam(
      searchParams.get("product"),
    );
    
    if (parsedMedication && parsedMedication !== medicationType) {
      setMedicationType(parsedMedication);
    }
  }, [searchParams, medicationType, setMedicationType]);

  const handleSubmit = () => {
    if (!validateContactForm()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields correctly.",
        variant: "destructive",
      });
      return;
    }
    navigate({
      pathname: "/shipping",
      search: affiliateSearchForNavigate(search),
    });
  };

  const perMonth = (planKey: string) => {
    const product = getProductByPlan(planKey);
    if (!product) return "—";
    const months =
      planKey === "monthly"
        ? 1
        : planKey === "3-month"
          ? 3
          : planKey === "6-month"
            ? 6
            : 12;
    return (parseProductPrice(product.price) / months).toFixed(2);
  };

  const planTagline = (planKey: string) => {
    const save = getTotalSavingsDisplay(planKey);
    const saveFmt = formatSavingsUsdDisplay(save);
    switch (planKey) {
      case "12-month":
        return `Save $${saveFmt} vs monthly – Maximum Savings`;
      case "6-month":
        return `Save $${saveFmt} vs monthly – Best long-term results.`;
      case "3-month":
        return save > 0
          ? `Save $${saveFmt} vs monthly – Convenient automatic deliveries.`
          : "Convenient automatic deliveries.";
      default:
        return "Low commitment - Cancel Anytime.";
    }
  };

  if (!bootDone) return null;

  const productData = {
    name: productDisplayName,
    plans: {
      monthly: { shippingInterval: getPlanShippingInterval("monthly") },
      "3-month": { shippingInterval: getPlanShippingInterval("3-month") },
      "6-month": { shippingInterval: getPlanShippingInterval("6-month") },
      "12-month": { shippingInterval: getPlanShippingInterval("12-month") },
    },
  };

  console.log("Selected Plan:", medicationType);

  const ContactInfo = (
    <div className="order-3">
      <div>
        <h3 className="mt-4 mb-4 text-xl lg:text-2xl font-bold text-foreground">
          &nbsp;&nbsp;Confirm your personal information
        </h3>
        <Card className="mt-4 p-4 md:p-4 border-2 md:border-2 border-y-2 border-x-2 md:border-x-2 border-primary/25 bg-secondary/50 rounded-xl md:rounded-xl">
          <div className="space-y-1">
            <div>
              <h4 className="text-base font-extrabold mb-1 text-foreground ms-2">
                Contact Information
              </h4>
              <div className="space-y-1">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label
                      htmlFor="firstName"
                      className="text-base font-medium mb-1 block text-foreground ms-2"
                    >
                      First Name
                    </Label>
                    <Input
                      id="firstName"
                      placeholder="John"
                      value={firstName}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                        if (errors.firstName)
                          setErrors((p) => ({ ...p, firstName: "" }));
                      }}
                      className={`h-14 text-base focus:ring-2 focus:ring-primary/20 ${errors.firstName ? "border-destructive" : ""
                        }`}
                    />
                    {errors.firstName && (
                      <p className="text-destructive text-sm mt-1">
                        {errors.firstName}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label
                      htmlFor="lastName"
                      className="text-base font-medium mb-1 block text-foreground ms-2"
                    >
                      Last Name
                    </Label>
                    <Input
                      id="lastName"
                      placeholder="Doe"
                      value={lastName}
                      onChange={(e) => {
                        setLastName(e.target.value);
                        if (errors.lastName)
                          setErrors((p) => ({ ...p, lastName: "" }));
                      }}
                      className={`h-14 text-base focus:ring-2 focus:ring-primary/20 ${errors.lastName ? "border-destructive" : ""
                        }`}
                    />
                    {errors.lastName && (
                      <p className="text-destructive text-sm mt-1">
                        {errors.lastName}
                      </p>
                    )}
                  </div>
                </div>
                <div>
                  <Label
                    htmlFor="phone"
                    className="text-base font-medium mb-1 block text-foreground ms-2"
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
                      if (cleaned.length <= 10) setPhone(e.target.value);
                      if (errors.phone)
                        setErrors((p) => ({ ...p, phone: "" }));
                    }}
                    maxLength={14}
                    className={`h-14 text-base focus:ring-2 focus:ring-primary/20 ${errors.phone ? "border-destructive" : ""
                      }`}
                  />
                  {errors.phone && (
                    <p className="text-destructive text-sm mt-1">{errors.phone}</p>
                  )}
                </div>
                <div>
                  <Label
                    htmlFor="email"
                    className="text-base font-medium mb-1 block text-foreground ms-2"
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
                        if (newEmail.trim()) {
                          const ok = validateEmail(newEmail);
                          setIsEmailValid(ok);
                          if (ok && errors.email)
                            setErrors((p) => ({ ...p, email: "" }));
                        } else setIsEmailValid(false);
                        if (errors.email)
                          setErrors((p) => ({ ...p, email: "" }));
                        if (memberPrice) setMemberPrice(null);
                      }}
                      onBlur={() => {
                        if (email.trim() && !validateEmail(email)) {
                          setErrors((p) => ({
                            ...p,
                            email: "Please enter a valid email address",
                          }));
                        }
                        if (
                          email.trim() &&
                          validateEmail(email) &&
                          selectedProductId
                        ) {
                          void checkMemberPrice(email);
                        }
                      }}
                      className={`h-14 text-base pr-12 focus:ring-2 focus:ring-primary/20 ${errors.email
                        ? "border-destructive"
                        : email.trim() && isEmailValid
                          ? "border-primary"
                          : ""
                        } ${!selectedProductId
                          ? "cursor-not-allowed opacity-60"
                          : ""
                        }`}
                    />
                    {email.trim() && (
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        {isEmailValid ? (
                          <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                            <Check className="w-4 h-4 text-primary-foreground stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-destructive flex items-center justify-center">
                            <X className="w-4 h-4 text-destructive-foreground stroke-[3]" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {errors.email && (
                    <p className="text-destructive text-sm mt-1">{errors.email}</p>
                  )}
                  {checkingMemberPrice && (
                    <p className="text-primary text-sm mt-1 flex items-center gap-1">
                      Checking member price...
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
      <div>
        <div className="pt-6">
          <Button
    variant="checkout"
    type="button"
    size="lg"
    onClick={handleSubmit}
    className="
      relative overflow-hidden
      bg-[#C8AD68]
      hover:bg-[#C8AD68]
      border border-[#C8AD68]
      text-white
      transition-all duration-300
    "
  >
    <span
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none animate-shine bg-[linear-gradient(110deg,transparent_35%,rgba(255,255,255,0.5)_50%,transparent_65%)] bg-[length:200%_100%]"
    />

    Continue to Shipping →
  </Button>
        </div>
        <p className="text-[10px] md:text-xs text-muted-foreground text-justify leading-1 pt-4 opacity-80">
          A medical provider will review your
          information and determine whether treatment is right for you. You’ll
          only be billed if a prescription is approved - otherwise, there’s no
          cost.
        </p>
      </div>
    </div>
  );

  const renderPlanButton = (
    planKey: "12-month" | "6-month" | "3-month" | "monthly",
    bestPrice?: boolean,
  ) => {
    const title =
      planKey === "12-month"
        ? "12-Month Plan"
        : planKey === "6-month"
          ? "6-Month Plan"
          : planKey === "3-month"
            ? "3-Month Plan"
            : "Monthly Plan";
    return (
      <button
  type="button"
  key={planKey}
  onClick={() => handlePlanSelection(planKey)}
  aria-pressed={selectedPlan === planKey}
  className={`
    relative rounded-xl transition-colors duration-200 w-full text-left
    focus:outline-none focus:ring-2 focus:ring-[#C8AD68] focus:ring-offset-2
    ${
      selectedPlan === planKey
        ? "border-2 border-[#C8AD68] bg-[#C8AD68]/10 text-foreground"
        : "md:hover:border-[#C8AD68]/50 border-2 border-border text-foreground"
    }
  `}
>
  <div className="flex gap-1 md:gap-3">
    <div
      className={`relative w-5 rounded-tl-[8px] rounded-bl-[8px] ${
        selectedPlan === planKey
          ? "bg-[#C8AD68] text-white"
          : "md:hover:bg-muted/50 text-foreground"
      }`}
    />

    <label
      className="flex items-center px-1 cursor-pointer"
      onClick={(e) => e.stopPropagation()}
    >
      <input
        type="checkbox"
        checked={selectedPlan === planKey}
        onChange={() => handlePlanSelection(planKey)}
        className="peer hidden"
      />

      <div className="w-5 h-5 rounded-full border-2 border-[#C8AD68] flex items-center justify-center transition-all duration-200">
        <div
          className={`relative ${
            selectedPlan === planKey
              ? "w-3 h-3 rounded-full bg-[#C8AD68] opacity-100 transition-all duration-200"
              : "md:hover:bg-muted/30 text-foreground"
          }`}
        />
      </div>
    </label>

    <div className="flex items-center justify-between w-full py-3 md:py-4 pr-3 md:pr-4">
      <div className="text-left">
        <h2 className="text-base md:text-2xl font-extrabold">
          {title}
        </h2>

        <div>
          {loadingProducts ? (
            <p className="text-xl md:text-2xl font-bold">
              Loading...
            </p>
          ) : (
            <p className="text-xs md:text-sm mt-0 md:mt-0.5 font-semibold italic text-[#C8AD68]">
              {planTagline(planKey)}
            </p>
          )}
        </div>
      </div>

      <p className="font-extrabold text-sm md:text-base underline underline-offset-1 mt-0 md:mt-1">
        ${perMonth(planKey)}
        /mo
      </p>
    </div>
  </div>

  {bestPrice && (
    <div className="absolute top-0 right-0 z-1 text-xs md:text-base font-medium px-7 md:px-6 md:px-14 py-0.5 text-white rounded-bl-xl rounded-tr-[8px] bg-[#C8AD68]">
      Best Price
    </div>
  )}
</button>
    );
  };

  return (
    <main role="main" id="main-content">
      <div className="min-h-screen w-full bg-background py-1 px-0 md:px-3 lg:px-4">
        <CheckOutHeader />
        <div className="max-w-7xl m-auto px-2 md:px-2 py-4">
          <div className="md:grid md:grid-cols-2 gap-2 md:gap-6 items-start px-0 md:px-0">
            <div>
              <div className="space-y-3 mb-4 md:mb-0">
                <div className="mb-2 mt-2 md:mt-0">
                  <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                    Choose Your Plan
                  </h1>
                  <p className="text-sm md:text-base text-foreground">
                    All plans include free shipping and on-demand refills.
                    <span className="font-bold">
                      {" "}
                      Cancel or change anytime.
                    </span>
                  </p>
                </div>
                {!isAntiAgingMedication(medicationType) && (
                  <div className="block relative cursor-pointer items-center justify-center">
                    <div className="p-1 bg-gradient-to-r from-primary/90 to-primary/70 flex items-stretch rounded-xl font-bold text-center mt-2 text-xl gap-1 shadow-inner">
                      <div
                        className={`grow py-2 md:px-6 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${medicationType === "tirzepatide"
                          ? "bg-card text-foreground shadow-sm border-2 border-primary"
                          : "text-primary-foreground border-2 border-transparent hover:bg-white/10"
                          }`}
                        onClick={() => setMedicationTypeWithUrl("tirzepatide")}
                      >
                        Tirzepatide
                      </div>
                      <div
                        className={`grow py-2 md:px-6 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${medicationType === "semaglutide"
                          ? "bg-card text-foreground shadow-sm border-2 border-primary"
                          : "text-primary-foreground border-2 border-transparent hover:bg-white/10"
                          }`}
                        onClick={() => setMedicationTypeWithUrl("semaglutide")}
                      >
                        Semaglutide
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-2 md:gap-3 w-full rounded-xl">
                  {!isAntiAgingMedication(medicationType) && renderPlanButton("12-month", true)}
                  {renderPlanButton("6-month", isAntiAgingMedication(medicationType))}
                  {renderPlanButton("3-month")}
                  {renderPlanButton("monthly")}
                </div>
              </div>
              <div className="hidden md:block">{ContactInfo}</div>
            </div>

            <div>
              <div className="md:mx-0">
                <Card className="p-4 md:pt-4 pb-6 bg-secondary/50 rounded-sm border-2 border-primary/25 md:px-8">
                  <LowStockBanner />
                  <section className="w-full">
                    <div className="mx-auto max-w-4xl pt-2 md:px-0">

                      {/* TOP ROW */}
                      <div className="flex flex-wrap md:flex-row items-start gap-3 lg:gap-8">

                        {/* IMAGE */}
                        <div className="flex-shrink-0 flex justify-center md:justify-start">
                          <img
                            src={
                              medicationType === "nad-nasal"
                                ? nasalsprayImage
                                : medicationType === "semaglutide"
                                ? semaglutideImage
                                : tirzepatideImage
                            }
                            alt="Medication"
                            className="h-48 w-auto md:h-44 object-contain"
                          />
                        </div>

                        {/* LEFT CONTENT */}
                        <div className="flex-1 text-left">
                          <h2 className="text-xl md:text-2xl font-bold text-foreground">
                            {productData.name}
                          </h2>

                          <p className="mt-1 text-[11px] font-medium md:text-xs text-muted-foreground leading-snug">
                            {
                              productData.plans[
                                selectedPlan as keyof typeof productData.plans
                              ].shippingInterval
                            }
                          </p>

                          <ul className="mt-1 md:mt-2 space-y-1 text-[11px] md:text-xs text-muted-foreground">
                            <li className="flex items-start gap-2">
                              <span className="mt-[2px] text-primary">✓</span>
                              <span>Cheaper than lunch</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-[2px] text-primary">✓</span>
                              <span>1 simple injection weekly</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-[2px] text-primary">✓</span>
                              <span>#1 choice among members</span>
                            </li>
                          </ul>
                        </div>

                        {/* RIGHT PRICE */}
                        <div className="flex-shrink-0 text-right">
                          <p className="text-[11px] md:text-xs text-muted-foreground">
                            As low as
                          </p>
                          <p className="text-xl lg:text-xl xl:text-3xl font-bold text-foreground leading-none">
                            ${getPricePerDay()}
                            <span className="text-[11px] md:text-xs text-foreground mt-1">
                              /day
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* 🔥 FULL WIDTH DISCLAIMER */}
                      <div className="mt-2 text-[11px] md:text-xs text-muted-foreground">
                        This is a compounded medication. It is not FDA-approved. Medications only issued when clinically appropriate after provider evaluation.
                        <a href="https://idunrx.com" target="_blank" rel="noopener noreferrer">idunrx.com</a> does not manufacture compounded medications. Actual product appearance and labeling of the medication you receive will differ from website images.
                      </div>

                      {/* DISCOUNT BOX */}
                      <div className="mt-3 rounded-[6px] border border-primary bg-primary/10 px-4 py-2 flex items-center justify-between text-[11px] md:text-xs text-primary">
                        <div className="flex items-center gap-2">
                          <img
                            src={priceTagIcon}
                            alt=""
                            className="h-50 w-auto md:h-50 object-contain"
                          />
                          <span>
                            Discount{" "}
                            <span className="font-semibold text-primary">
                              $
                              {formatSavingsUsdDisplay(
                                getTotalSavingsDisplay(selectedPlan),
                              )}{" "}
                              Total Savings
                            </span>
                          </span>
                        </div>
                      </div>

                    </div>
                  </section>
                  <div className="space-y-1">
                    <section className="w-full">
                      <div className="pt-2 pb-2 text-foreground text-sm md:text-base">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="capitalize">
                              {selectedPlan} Plan
                            </span>
                            <span className="text-muted-foreground">
                              ${calculateFinalPrice().subtotal}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Discount</span>
                            <span className="font-semibold text-primary">
                              INCLUDED
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Online Clinician Visit</span>
                            <span className="text-primary">
                              <span className="line-through mr-1">$49.00</span>
                              <span className="font-semibold text-primary">
                                INCLUDED
                              </span>
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Shipping 1-5 days from approval</span>
                            <span className="text-primary">
                              <span className="line-through mr-1">$19.99</span>
                              <span className="font-semibold text-primary">
                                INCLUDED
                              </span>
                            </span>
                          </div>
                          {appliedCoupon && (
                            <div className="flex items-center justify-between">
                              <span className="font-bold">
                                Coupon activated
                              </span>
                              <span className="font-bold text-foreground">
                                {appliedCoupon.discount_percent &&
                                  parseFloat(appliedCoupon.discount_percent) >
                                  0 && (
                                    <>-{appliedCoupon.discount_percent}%</>
                                  )}
                                {appliedCoupon.discount_amount &&
                                  parseFloat(appliedCoupon.discount_amount) >
                                  0 && <>-${appliedCoupon.discount_amount}</>}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="h-px w-full bg-border my-2 md:my-2" />
                        <div className="flex items-center justify-between py-2">
                          <div>
                            <p className="text-xl md:text-2xl font-bold text-foreground">
                              Total Due
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-2xl md:text-3xl font-bold text-foreground">
                              ${calculateFinalPrice().total}
                            </p>
                          </div>
                        </div>
                        {showCoupon ? (
                          <div className="mt-2 space-y-3">
                            <div className="flex gap-2">
                              <Input
                                placeholder="Enter coupon code"
                                value={couponCode}
                                onChange={(e) => {
                                  setCouponCode(e.target.value.toUpperCase());
                                  setCouponError("");
                                }}
                                className="h-10 text-base flex-1"
                                disabled={
                                  !!appliedCoupon || checkingCoupon || !showCoupon
                                }
                              />
                              <Button
                                onClick={() => void checkCouponCode()}
                                disabled={
                                  !!appliedCoupon ||
                                  checkingCoupon ||
                                  !couponCode.trim() ||
                                  !showCoupon
                                }
                                className="h-10 px-6 font-semibold whitespace-nowrap"
                              >
                                {checkingCoupon ? "Checking..." : "Apply"}
                              </Button>
                            </div>
                            {couponError && (
                              <p className="text-destructive text-sm flex items-center gap-1 font-semibold">
                                <X className="w-4 h-4" />
                                {couponError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-row justify-end">
                            <button
                              type="button"
                              onClick={() => setShowCoupon(true)}
                              className="flex flex-row gap-1 items-center"
                            >
                              <span className="font-bold text-foreground text-sm">
                                Apply Coupon Code
                              </span>
                            </button>
                          </div>
                        )}
                        <div className="h-px w-full bg-border my-4 md:mt-2 mb-3" />
                        <div className="py-4 flex justify-center items-center gap-1 text-xs md:text-sm">
                          <img
                            src={fedExIcon}
                            alt=""
                            className="h-50 w-auto md:h-50 object-contain"
                          />
                          <span className="text-foreground mr-1">
                            Express Delivery
                          </span>
                        </div>
                      </div>
                    </section>
                  </div>
                  <section className="w-full">
                    <div className="mx-auto max-w-3xl rounded-[10px] bg-primary/5 px-4 md:px-6 py-4 md:py-4 shadow-sm border border-primary/15">
                      <div className="flex items-center justify-between mb-4 md:mb-5">
                        <p className="text-sm md:text-base font-medium text-muted-foreground">
                          Your all–inclusive plan includes upgraded benefits:
                        </p>
                        <img
                          src={giftIcon}
                          alt=""
                          className="h-50 w-auto md:h-50 object-contain"
                        />
                      </div>
                      {[
                        {
                          icon: includesIcon1,
                          text: (
                            <>
                              <b>Private & Encrypted </b>- Your info stays
                              protected.
                            </>
                          ),
                          was: "$129.99",
                        },
                        {
                          icon: includesIcon2,
                          text: (
                            <>
                              <b>Unlimited </b>Chats With Clinicians
                            </>
                          ),
                          was: "$69.99",
                        },
                        {
                          icon: includesIcon3,
                          text: (
                            <>
                              <b>100% U.S. </b>Based care support agents
                            </>
                          ),
                          was: "$49.99",
                        },
                        {
                          icon: includesIcon4,
                          text: (
                            <>
                              On-Time Refills <b>Guaranteed</b>
                            </>
                          ),
                          was: "$69.99",
                        },
                        {
                          icon: doctorIcon,
                          text: (
                            <>
                              Personal <b>1 on 1 Coach</b>
                            </>
                          ),
                          was: "$720.00",
                        },
                      ].map((row, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between pb-2 pt-3 border-t border-primary/15 first:border-t-0"
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-12 w-12 rounded-[5px] overflow-hidden flex items-center justify-center">
                              <img
                                src={row.icon}
                                alt=""
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <span className="text-xs md:text-sm text-muted-foreground">
                              {row.text}
                            </span>
                          </div>
                          <div className="text-right text-xs md:text-sm">
                            <div className="text-muted-foreground line-through">
                              {row.was}
                            </div>
                            <div className="font-semibold text-primary">
                              INCLUDED
                            </div>
                          </div>
                        </div>
                      ))}
                      <div className="flex gap-4 items-center justify-between pb-2 pt-3 border-t border-primary/15">
                        <div className="flex items-center">
                          <span className="text-xs md:text-sm text-muted-foreground">
                            All approved orders are processed within 24 hours.
                            Total estimated delivery time is 1-5 business days
                            from prescription approval.
                          </span>
                        </div>
                        <div className="text-right text-xs md:text-sm">
                          <div className="text-muted-foreground line-through">
                            $19.99
                          </div>
                          <div className="font-semibold text-primary">
                            INCLUDED
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                </Card>
              </div>
            </div>
            <div className="md:invisible">{ContactInfo}</div>
          </div>
        </div>
      </div>
      <CheckoutFooter />
    </main>
  );
};

export default Plans;
