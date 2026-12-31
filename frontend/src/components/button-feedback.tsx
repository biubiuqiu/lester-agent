"use client";

import { useEffect } from "react";
import { installButtonFeedback } from "@/lib/button-feedback";

export function ButtonFeedback() {
  useEffect(installButtonFeedback, []);
  return null;
}
