import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { CheckoutFlowProvider } from "@/context/CheckoutFlowContext";
import { LowStockBannerProvider } from "@/components/LowStockBanner";
import Plans from "./pages/Plans";
import Shipping from "./pages/Shipping";
import Payment from "./pages/Payment";
import ThankYou from "./pages/ThankYou";
import { ImpactTracking } from "@/components/ImpactTracking";

const queryClient = new QueryClient();

/** Keeps `?product=…&plan=…` when redirecting (e.g. unknown path → checkout root). */
function NavigatePreserveSearch({ to }: { to: string }) {
  const { search } = useLocation();
  const qs = search.startsWith("?") ? search.slice(1) : search;
  return <Navigate to={{ pathname: to, search: qs || undefined }} replace />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter basename="/wl_checkout">
        <CheckoutFlowProvider>
          <ImpactTracking />
          <LowStockBannerProvider initialMinutes={15}>
            <Routes>
              {/* Canonical entry: https://checkout.medberri.com/wl_checkout/?product=semaglutide */}
              <Route path="/" element={<Plans />} />
              <Route path="/plans" element={<Plans />} />
              <Route path="/shipping" element={<Shipping />} />
              <Route path="/payment" element={<Payment />} />
              <Route path="/thank-you" element={<ThankYou />} />
              <Route path="*" element={<NavigatePreserveSearch to="/" />} />
            </Routes>
          </LowStockBannerProvider>
        </CheckoutFlowProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
