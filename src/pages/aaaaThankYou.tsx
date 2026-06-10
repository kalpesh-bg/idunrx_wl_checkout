import { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Mail, FileText, UserCheck } from "lucide-react";
import medberri_logo from "@/assets/gettrim_logo.png";
import { cn } from "@/lib/utils";

const ThankYou = () => {
  const location = useLocation();
  const email = location.state?.email || "your email";
  const orderIdFromOrder = useMemo(() => {
    const raw = location.state?.orderId;
    if (raw === undefined || raw === null) return null;
    const s = String(raw).trim();
    return s.length > 0 ? s : null;
  }, [location.state?.orderId]);

  const orderNumber =
    orderIdFromOrder ||
    Math.random().toString(36).substring(2, 10).toUpperCase();

  const onboardingIntakeUrl = orderIdFromOrder
    ? `https://medberri.com/onboarding/?order_id=${encodeURIComponent(orderIdFromOrder)}`
    : null;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div
      className={cn(
        "relative flex min-h-screen items-center justify-center overflow-hidden p-2 sm:p-4",
        "bg-gradient-to-b from-[hsl(26_40%_97%)] via-background to-secondary/40",
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,hsl(var(--primary)/0.18),transparent)]"
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
      </div>

      <Card
        className={cn(
          "relative z-10 mx-auto w-full max-w-2xl border-2 border-primary/20 bg-card/95 text-card-foreground shadow-xl backdrop-blur-sm",
          "rounded-2xl p-6 md:px-10 md:py-10",
        )}
      >
        <div className="flex flex-col items-center">
          <div className="mb-6 animate-fade-in px-2 md:mb-8 md:px-0">
            <img
              src={medberri_logo}
              alt="medberri"
              className="h-11 object-contain md:h-12"
            />
          </div>

          <div className="mb-4 flex w-full max-w-xl items-start justify-center gap-3 text-left">
            <div
              className={cn(
                "mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                "bg-gradient-to-b from-primary to-primary/85 text-primary-foreground shadow-md ring-4 ring-primary/15",
              )}
            >
              <Check className="h-5 w-5 stroke-[3]" aria-hidden />
            </div>
            <h1 className="text-2xl font-black leading-tight text-foreground md:text-3xl">
              Thank You for Your Order!
            </h1>
          </div>

          <div
            className="mb-8 w-full max-w-xl text-center animate-fade-in"
            style={{ animationDelay: "0.05s", animationFillMode: "both" }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/[0.06] px-5 py-2.5 shadow-sm">
              <span className="text-sm text-muted-foreground">Order Number:</span>
              <span className="text-lg font-bold text-primary">#{orderNumber}</span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              A confirmation email has been sent to{" "}
              <span className="font-semibold text-primary">{email}</span>
            </p>
            {onboardingIntakeUrl ? (
              <div className="mx-auto mt-8 w-full max-w-md px-1">
                <Button
                  variant="default"
                  className={cn(
                    "h-auto w-full rounded-xl border-0 py-5 text-[17px] font-extrabold uppercase tracking-[0.08em] text-primary-foreground",
                    "bg-gradient-to-b from-primary to-primary/80 shadow-[0_8px_32px_-6px_hsl(var(--primary)/0.55)]",
                    "transition-all duration-300 hover:from-primary/92 hover:to-primary/72 hover:shadow-[0_12px_40px_-8px_hsl(var(--primary)/0.45)]",
                  )}
                  asChild
                >
                  <a href={onboardingIntakeUrl}>Complete Your Intake</a>
                </Button>
              </div>
            ) : null}
          </div>

          <div className="w-full space-y-4">
            <div
              className="animate-fade-in"
              style={{ animationDelay: "0.1s", animationFillMode: "both" }}
            >
              <div
                className={cn(
                  "flex w-full gap-3 rounded-lg border border-primary/20 bg-primary/[0.06] p-4 text-left shadow-sm",
                  "transition-colors duration-200 hover:border-primary/35",
                )}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-sm font-bold text-primary">
                  1
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="mb-1.5 flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <h3 className="text-base font-bold text-foreground">
                      Credentials Emailed
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Your member portal credentials have been sent to:
                  </p>
                  <p className="mt-1 text-sm font-semibold text-primary">{email}</p>
                </div>
              </div>
            </div>

            <div
              className="animate-fade-in"
              style={{ animationDelay: "0.15s", animationFillMode: "both" }}
            >
              <div
                className={cn(
                  "flex w-full gap-3 rounded-lg border border-primary/20 bg-primary/[0.06] p-4 text-left shadow-sm",
                  "transition-colors duration-200 hover:border-primary/35",
                )}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-sm font-bold text-primary">
                  2
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="mb-1.5 flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <h3 className="text-base font-bold text-foreground">
                      Complete Medical Intake
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Login to your member portal and complete your medical intake form.
                  </p>
                </div>
              </div>
            </div>

            <div
              className="animate-fade-in"
              style={{ animationDelay: "0.2s", animationFillMode: "both" }}
            >
              <div
                className={cn(
                  "flex w-full gap-3 rounded-lg border border-primary/20 bg-primary/[0.06] p-4 text-left shadow-sm",
                  "transition-colors duration-200 hover:border-primary/35",
                )}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-sm font-bold text-primary">
                  3
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="mb-1.5 flex items-center gap-2">
                    <UserCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <h3 className="text-base font-bold text-foreground">
                      Approval in 24 Hours
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Your case will be submitted to your doctor and approved within 24 hours.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 w-full border-t border-border pt-6 text-center text-xs text-muted-foreground animate-fade-in">
            <p>Questions? Our support team is here to help.</p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default ThankYou;
