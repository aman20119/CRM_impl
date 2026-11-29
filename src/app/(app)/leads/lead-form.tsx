"use client";

import { createLead, updateLead } from "@/app/actions/leads";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea, toDateInput } from "@/components/ui/form";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/constants";

export type LeadFormValues = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  source: string;
  status: string;
  interest: string | null;
  budget: number | null;
  vehicleId: string | null;
  assignedToId: string | null;
  nextFollowUp: Date | string | null;
  lostReason: string | null;
  consentEmail?: boolean;
  consentWhatsapp?: boolean;
};

export type Option = { value: string; label: string };

export function LeadForm({ open, onOpenChange, lead, vehicles, users, onSaved }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  lead?: LeadFormValues;
  vehicles: Option[];
  users: Option[];
  onSaved?: (id?: string) => void;
}) {
  const { t } = useI18n();
  const { pending, run } = useAction();

  const submit = (fd: FormData) =>
    run<string | void>(() => (lead ? updateLead(lead.id, fd) : createLead(fd)), {
      onSuccess: (newId) => {
        onOpenChange(false);
        onSaved?.(typeof newId === "string" ? newId : undefined);
      },
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={lead ? t.common.edit : t.leads.new} wide>
      <form action={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label={t.leads.firstName}><Input name="firstName" required maxLength={80} defaultValue={lead?.firstName} /></Field>
        <Field label={t.leads.lastName}><Input name="lastName" required maxLength={80} defaultValue={lead?.lastName} /></Field>
        <Field label={t.leads.email}><Input name="email" type="email" maxLength={200} defaultValue={lead?.email ?? ""} /></Field>
        <Field label={t.leads.phone}><Input name="phone" type="tel" maxLength={40} defaultValue={lead?.phone ?? ""} /></Field>
        <Field label={t.leads.source}><Select name="source" defaultValue={lead?.source ?? "WEBSITE"} options={enumOptions(t.enums.leadSource, LEAD_SOURCES)} /></Field>
        <Field label={t.common.status}><Select name="status" defaultValue={lead?.status ?? "NEW"} options={enumOptions(t.enums.leadStatus, LEAD_STATUSES)} /></Field>
        <Field label={t.leads.vehicle}><Select name="vehicleId" defaultValue={lead?.vehicleId ?? ""} placeholder="—" options={vehicles} /></Field>
        <Field label={t.leads.budget}><Input name="budget" type="number" min={0} step={100} defaultValue={lead?.budget ?? ""} /></Field>
        <Field label={t.common.assignedTo}><Select name="assignedToId" defaultValue={lead?.assignedToId ?? ""} placeholder={t.common.unassigned} options={users} /></Field>
        <Field label={t.leads.nextFollowUp}><Input name="nextFollowUp" type="datetime-local" defaultValue={toDateInput(lead?.nextFollowUp, true)} /></Field>
        <Field label={t.leads.interest} className="sm:col-span-2"><Textarea name="interest" maxLength={2000} defaultValue={lead?.interest ?? ""} /></Field>
        {lead?.status === "LOST" && <Field label={t.leads.lostReason} className="sm:col-span-2"><Input name="lostReason" maxLength={300} defaultValue={lead?.lostReason ?? ""} /></Field>}
        <div className="rounded-xl bg-tint/[0.03] p-3 ring-1 ring-inset ring-border sm:col-span-2">
          <p className="label mb-2">{t.customers.consent}</p>
          <div className="flex flex-wrap gap-6">
            <Checkbox name="consentEmail" label={t.customers.consentEmail} defaultChecked={lead?.consentEmail} />
            <Checkbox name="consentWhatsapp" label={t.customers.consentWhatsapp} defaultChecked={lead?.consentWhatsapp} />
          </div>
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{t.common.cancel}</Button>
          <Button type="submit" loading={pending}>{lead ? t.common.save : t.common.create}</Button>
        </div>
      </form>
    </Dialog>
  );
}
