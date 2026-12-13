"use client";

import React, { useRef, useState } from "react";

export interface NumberInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange" | "min" | "max" | "step"
  > {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  allowNegative?: boolean;
  allowDecimal?: boolean;
}

function sanitizeNumericText(
  raw: string,
  allowNegative: boolean,
  allowDecimal: boolean
): string {
  let cleaned = raw;

  if (allowNegative && allowDecimal) {
    cleaned = cleaned.replace(/[^0-9.-]/g, "");
  } else if (allowNegative) {
    cleaned = cleaned.replace(/[^0-9-]/g, "");
  } else if (allowDecimal) {
    cleaned = cleaned.replace(/[^0-9.]/g, "");
  } else {
    cleaned = cleaned.replace(/[^0-9]/g, "");
  }

  // Keep only a single leading minus sign when negative numbers are allowed
  if (allowNegative) {
    const isNeg = cleaned.startsWith("-");
    cleaned = cleaned.replace(/-/g, "");
    if (isNeg) cleaned = "-" + cleaned;
  }

  // Keep only the first decimal point when decimals are allowed
  if (allowDecimal) {
    const parts = cleaned.split(".");
    if (parts.length > 2) {
      cleaned = parts[0] + "." + parts.slice(1).join("");
    }
  }

  // Remove redundant leading zeros before another digit (e.g. "0100000" -> "100000", "-05" -> "-5")
  cleaned = cleaned.replace(/^(-?)0+(?=\d)/, "$1");

  return cleaned;
}

export function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  allowNegative = false,
  allowDecimal = false,
  placeholder = "0",
  onFocus,
  onBlur,
  onKeyDown,
  onMouseUp,
  ...rest
}: NumberInputProps) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const justFocusedRef = useRef(false);

  const displayValue = isFocused ? draft : String(safeValue);

  function handleFocus(e: React.FocusEvent<HTMLInputElement>) {
    setIsFocused(true);
    if (safeValue === 0) {
      setDraft("");
      justFocusedRef.current = false;
    } else {
      setDraft(String(safeValue));
      justFocusedRef.current = true;
      const inputEl = e.currentTarget;
      requestAnimationFrame(() => {
        inputEl.select();
      });
    }
    onFocus?.(e);
  }

  function handleMouseUp(e: React.MouseEvent<HTMLInputElement>) {
    if (justFocusedRef.current) {
      e.preventDefault();
      justFocusedRef.current = false;
      e.currentTarget.select();
    }
    onMouseUp?.(e);
  }

  function handleBlur(e: React.FocusEvent<HTMLInputElement>) {
    justFocusedRef.current = false;
    setIsFocused(false);
    onBlur?.(e);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const cleaned = sanitizeNumericText(e.target.value, allowNegative, allowDecimal);
    setDraft(cleaned);

    if (cleaned === "" || cleaned === "-" || cleaned === "." || cleaned === "-.") {
      onChange(0);
      return;
    }

    const parsed = allowDecimal ? parseFloat(cleaned) : parseInt(cleaned, 10);
    onChange(Number.isFinite(parsed) ? parsed : 0);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const delta = e.key === "ArrowUp" ? step : -step;
      let next = safeValue + delta;
      if (!allowNegative && next < 0) next = 0;
      if (min !== undefined && next < min) next = min;
      if (max !== undefined && next > max) next = max;
      setDraft(next === 0 ? "" : String(next));
      onChange(next);
    }
    onKeyDown?.(e);
  }

  return (
    <input
      {...rest}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      value={displayValue}
      placeholder={placeholder}
      onFocus={handleFocus}
      onMouseUp={handleMouseUp}
      onBlur={handleBlur}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
    />
  );
}
