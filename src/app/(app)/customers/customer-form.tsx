"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { saveCustomer } from "@/app/actions/customers";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { CUSTOMER_TYPES } from "@/lib/constants";
import type { Option } from "../leads/lead-form";

export type CustomerFormValues = {
  id: string;
  type: string;
  salutation: string | null;
  firstName: string;
  lastName: string;
  company: string | null;
  vatId: string | null;
  email: string | null;
  phone: string | null;
  street: string | null;
  zip: string | null;
  city: string | null;
  country: string;
  notes: string | null;
  ownerId: string | null;
  consentEmail: boolean;
  consentPhone: boolean;
  consentWhatsapp: boolean;
};

export function CustomerForm({ open, onOpenChange, customer, users, onSaved }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  customer?: CustomerFormValues;
  users: Option[];
  onSaved?: (id?: string) => void;
}) {
  const { t } = useI18n();
  const { pending, run } = useAction();
  const [type, setType] = useState(customer?.type ?? "PRIVATE");

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={customer ? t.common.edit : t.customers.new} wide>
      <form
        action={(fd) => run(() => saveCustomer(customer?.id ?? null, fd), { onSuccess: (id) => { onOpenChange(false); onSaved?.(id ?? undefined); } })}
        className="grid gap-4 sm:grid-cols-6"
      >
        <Field label={t.customers.type} className="sm:col-span-2">
          <Select name="type" value={type} onChange={(e) => setType(e.target.value)} options={enumOptions(t.enums.customerType, CUSTOMER_TYPES)} />
        </Field>
        <Field label={t.customers.salutation} className="sm:col-span-2">
          <Select name="salutation" defaultValue={customer?.salutation ?? ""} placeholder="—" options={enumOptions(t.enums.salutation, ["MR", "MS", "DIVERSE"] as const)} />
        </Field>
        <Field label={t.common.assignedTo} className="sm:col-span-2">
          <Select name="ownerId" defaultValue={customer?.ownerId ?? ""} placeholder={t.common.unassigned} options={users} />
        </Field>
        <Field label={t.leads.firstName} className="sm:col-span-3"><Input name="firstName" required maxLength={80} defaultValue={customer?.firstName} /></Field>
        <Field label={t.leads.lastName} className="sm:col-span-3"><Input name="lastName" required maxLength={80} defaultValue={customer?.lastName} /></Field>
        {type === "BUSINESS" && (
          <>
            <Field label={t.customers.company} className="sm:col-span-4"><Input name="company" maxLength={160} defaultValue={customer?.company ?? ""} /></Field>
            <Field label={t.customers.vatId} className="sm:col-span-2"><Input name="vatId" maxLength={15} pattern="[A-Z]{2}[A-Z0-9]{2,13}" placeholder="DE123456789" defaultValue={customer?.vatId ?? ""} /></Field>
          </>
        )}
        <Field label={t.leads.email} className="sm:col-span-3"><Input name="email" type="email" maxLength={200} defaultValue={customer?.email ?? ""} /></Field>
        <Field label={t.leads.phone} className="sm:col-span-3"><Input name="phone" type="tel" maxLength={40} defaultValue={customer?.phone ?? ""} /></Field>
        <Field label={t.customers.street} className="sm:col-span-3"><Input name="street" maxLength={160} defaultValue={customer?.street ?? ""} /></Field>
        <Field label={t.customers.zip} className="sm:col-span-1"><Input name="zip" maxLength={10} defaultValue={customer?.zip ?? ""} /></Field>
        <Field label={t.customers.city} className="sm:col-span-2"><Input name="city" maxLength={100} defaultValue={customer?.city ?? ""} /></Field>
        <input type="hidden" name="country" value={customer?.country ?? "DE"} />
        <Field label={t.common.notes} className="sm:col-span-6"><Textarea name="notes" maxLength={4000} defaultValue={customer?.notes ?? ""} /></Field>

        <fieldset className="rounded-xl bg-emerald-500/[0.05] p-4 ring-1 ring-emerald-400/15 sm:col-span-6">
          <legend className="flex items-center gap-1.5 px-1 text-xs font-semibold text-emerald-300"><ShieldCheck className="h-3.5 w-3.5" />{t.customers.consent}</legend>
          <div className="flex flex-wrap gap-6">
            <Checkbox name="consentEmail" label={t.customers.consentEmail} defaultChecked={customer?.consentEmail} />
            <Checkbox name="consentPhone" label={t.customers.consentPhone} defaultChecked={customer?.consentPhone} />
            <Checkbox name="consentWhatsapp" label={t.customers.consentWhatsapp} defaultChecked={customer?.consentWhatsapp} />
          </div>
        </fieldset>

        <div className="flex justify-end gap-2 sm:col-span-6">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{t.common.cancel}</Button>
          <Button type="submit" loading={pending}>{customer ? t.common.save : t.common.create}</Button>
        </div>
      </form>
    </Dialog>
  );
}
