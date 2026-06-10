import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  captureImpactClickId,
  identifyImpactUser,
} from "@/lib/impactCom";

export function ImpactTracking() {
  const location = useLocation();

  useEffect(() => {
    captureImpactClickId();
  }, [location.pathname, location.search]);

  useEffect(() => {
    void identifyImpactUser();
  }, [location.pathname]);

  return null;
}
