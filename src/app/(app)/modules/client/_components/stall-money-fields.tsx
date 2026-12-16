"use client";

import { useState } from "react";
import { Alert, Field, Input, Select } from "@/components/ui";
import { fmtMoney } from "@/lib/clients";

export type StallMoney = { deal_amount: string; gst_rate: string; advance_payment: string; received_payment: string };

// Rates offered in the list; anything else is typed in as a custom rate.
export const GST_PRESETS = [18, 5, 0];
export const DEFAULT_GST = "18";
const GST_MAX = 40;

const num = (v: string) => Number(v || 0);
const paise = (n: number) => Math.round(n * 100) / 100;

/** Deal (before GST), the GST on it, and what the client owes in all. */
export function stallMoney(m: StallMoney) {
  const deal = num(m.deal_amount);
  const rate = num(m.gst_rate);
  const gst = paise((deal * rate) / 100);
  return { deal, rate, gst, total: paise(deal + gst), paid: paise(num(m.advance_payment) + num(m.received_payment)) };
}

export function gstRateInvalid(m: StallMoney): boolean {
  const rate = Number(m.gst_rate);
  return m.gst_rate.trim() === "" || !Number.isFinite(rate) || rate < 0 || rate > GST_MAX;
}

/** A stall can't be paid more than its deal amount with GST (the backend refuses it too). */
export function stallOverpaid(m: StallMoney): boolean {
  const { total, paid } = stallMoney(m);
  return paid > total;
}

/** Whether the money fields can't be saved yet. */
export function stallMoneyInvalid(m: StallMoney): boolean {
  return stallOverpaid(m) || gstRateInvalid(m);
}

// Deal amount and GST, then advance and received, each payment capped at what's
// left of the deal with GST.
export function StallMoneyFields({
  value,
  onChange,
  required = false,
}: {
  value: StallMoney;
  onChange: (key: keyof StallMoney, v: string) => void;
  required?: boolean;
}) {
  const [custom, setCustom] = useState(() => value.gst_rate.trim() !== "" && !GST_PRESETS.includes(Number(value.gst_rate)));
  const { deal, rate, gst, total, paid } = stallMoney(value);
  const advance = num(value.advance_payment);
  const received = num(value.received_payment);
  const overpaid = paid > total;
  const badRate = gstRateInvalid(value);
  const advanceMax = Math.max(0, paise(total - received));
  const receivedMax = Math.max(0, paise(total - advance));

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Deal amount" hint="Before GST">
          {(id) => (
            <Input id={id} type="number" inputMode="decimal" required={required} min={0} step="any" value={value.deal_amount} onChange={(e) => onChange("deal_amount", e.target.value)} />
          )}
        </Field>
        <Field label="GST" hint={custom ? `0 to ${GST_MAX}%` : "Added on top of the deal amount"}>
          {(id) => (
            <div className="flex gap-2">
              <Select
                id={id}
                value={custom ? "custom" : value.gst_rate}
                onChange={(e) => {
                  if (e.target.value === "custom") {
                    setCustom(true);
                    onChange("gst_rate", "");
                  } else {
                    setCustom(false);
                    onChange("gst_rate", e.target.value);
                  }
                }}
                className={custom ? "w-32 shrink-0" : undefined}
              >
                {GST_PRESETS.map((r) => (
                  <option key={r} value={String(r)}>
                    {r === 0 ? "No GST (0%)" : `${r}%`}
                  </option>
                ))}
                <option value="custom">Custom…</option>
              </Select>
              {custom && (
                <div className="relative flex-1">
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={GST_MAX}
                    step="any"
                    autoFocus
                    required
                    value={value.gst_rate}
                    onChange={(e) => onChange("gst_rate", e.target.value)}
                    aria-label="Custom GST rate in percent"
                    aria-invalid={badRate || undefined}
                    className="pr-8"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">%</span>
                </div>
              )}
            </div>
          )}
        </Field>
      </div>

      {deal > 0 && !badRate && (
        <p className="-mt-1 rounded-lg bg-surface-2/60 px-3 py-2 text-sm">
          {fmtMoney(deal)} + GST {rate}% {fmtMoney(gst)} = <span className="font-semibold tabular-nums">{fmtMoney(total)}</span> to be paid
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Advance paid" hint={`Up to ${fmtMoney(advanceMax)}`}>
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              required={required}
              min={0}
              max={advanceMax}
              step="any"
              value={value.advance_payment}
              onChange={(e) => onChange("advance_payment", e.target.value)}
              aria-invalid={overpaid || undefined}
            />
          )}
        </Field>
        <Field label="Received" hint={`Up to ${fmtMoney(receivedMax)}`}>
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              required={required}
              min={0}
              max={receivedMax}
              step="any"
              value={value.received_payment}
              onChange={(e) => onChange("received_payment", e.target.value)}
              aria-invalid={overpaid || undefined}
            />
          )}
        </Field>
      </div>
      {badRate && custom && value.gst_rate.trim() !== "" && <Alert>GST must be from 0% to {GST_MAX}%.</Alert>}
      {overpaid && (
        <Alert>
          Total paid ({fmtMoney(advance + received)}) can&apos;t be more than the deal amount with GST ({fmtMoney(total)}). Lower the payments or raise the deal amount.
        </Alert>
      )}
    </>
  );
}
