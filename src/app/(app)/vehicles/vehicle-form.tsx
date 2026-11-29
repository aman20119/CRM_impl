"use client";

import { useState } from "react";
import { saveVehicle } from "@/app/actions/vehicles";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea, toDateInput } from "@/components/ui/form";
import { enumOptions, useAction } from "@/components/ui/use-action";
import { useI18n } from "@/i18n/client";
import { EU_MAKES, FUELS, TAXATIONS, TITLE_LOCATIONS, TRANSMISSIONS, VEHICLE_CONDITIONS, VEHICLE_STATUSES } from "@/lib/constants";

export type VehicleFormValues = {
  id: string;
  condition: string;
  make: string;
  model: string;
  variant: string | null;
  vin: string;
  hsn: string | null;
  tsn: string | null;
  year: number;
  firstRegistration: string | null;
  mileageKm: number;
  fuel: string;
  transmission: string;
  powerKw: number | null;
  color: string | null;
  bodyType: string | null;
  previousOwners: number;
  nextInspection: string | null;
  purchasePrice: number;
  listPrice: number;
  taxation: string;
  status: string;
  titleLocation: string;
  imageUrl: string | null;
  features: string | null;
};

export function VehicleForm({ open, onOpenChange, vehicle, onSaved }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  vehicle?: VehicleFormValues;
  onSaved?: (id?: string) => void;
}) {
  const { t } = useI18n();
  const { pending, run } = useAction();
  const [condition, setCondition] = useState(vehicle?.condition ?? "USED");
  const section = "sm:col-span-6 mt-2 text-[11px] font-semibold uppercase tracking-widest text-brand-300/80";

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={vehicle ? t.common.edit : t.vehicles.new} wide>
      <form
        action={(fd) => run(() => saveVehicle(vehicle?.id ?? null, fd), { onSuccess: (id) => { onOpenChange(false); onSaved?.(id ?? undefined); } })}
        className="grid gap-4 sm:grid-cols-6"
      >
        <p className={section}>{t.common.details}</p>
        <Field label={t.vehicles.condition} className="sm:col-span-2">
          <Select name="condition" value={condition} onChange={(e) => setCondition(e.target.value)} options={enumOptions(t.enums.condition, VEHICLE_CONDITIONS)} />
        </Field>
        <Field label={t.vehicles.make} className="sm:col-span-2">
          <Input name="make" required maxLength={60} list="eu-makes" defaultValue={vehicle?.make} />
          <datalist id="eu-makes">{EU_MAKES.map((m) => <option key={m} value={m} />)}</datalist>
        </Field>
        <Field label={t.vehicles.model} className="sm:col-span-2"><Input name="model" required maxLength={60} defaultValue={vehicle?.model} /></Field>
        <Field label={t.vehicles.variant} className="sm:col-span-3"><Input name="variant" maxLength={120} defaultValue={vehicle?.variant ?? ""} /></Field>
        <Field label={t.vehicles.vin} className="sm:col-span-3"><Input name="vin" required minLength={17} maxLength={17} pattern="[A-HJ-NPR-Za-hj-npr-z0-9]{17}" className="font-mono uppercase" defaultValue={vehicle?.vin} /></Field>
        <Field label={t.vehicles.hsn} className="sm:col-span-1"><Input name="hsn" maxLength={4} pattern="\d{4}" defaultValue={vehicle?.hsn ?? ""} /></Field>
        <Field label={t.vehicles.tsn} className="sm:col-span-1"><Input name="tsn" maxLength={3} defaultValue={vehicle?.tsn ?? ""} /></Field>
        <Field label={t.vehicles.year} className="sm:col-span-2"><Input name="year" type="number" required min={1950} max={new Date().getFullYear() + 1} defaultValue={vehicle?.year ?? new Date().getFullYear()} /></Field>
        <Field label={t.vehicles.firstRegistration} className="sm:col-span-2"><Input name="firstRegistration" type="date" defaultValue={toDateInput(vehicle?.firstRegistration)} /></Field>

        <p className={section}>{t.vehicles.fuel} · {t.vehicles.transmission}</p>
        <Field label={t.vehicles.mileage} className="sm:col-span-2"><Input name="mileageKm" type="number" required min={0} defaultValue={vehicle?.mileageKm ?? 0} /></Field>
        <Field label={t.vehicles.fuel} className="sm:col-span-2"><Select name="fuel" defaultValue={vehicle?.fuel ?? "PETROL"} options={enumOptions(t.enums.fuel, FUELS)} /></Field>
        <Field label={t.vehicles.transmission} className="sm:col-span-2"><Select name="transmission" defaultValue={vehicle?.transmission ?? "AUTOMATIC"} options={enumOptions(t.enums.transmission, TRANSMISSIONS)} /></Field>
        <Field label={t.vehicles.power} className="sm:col-span-2"><Input name="powerKw" type="number" min={1} defaultValue={vehicle?.powerKw ?? ""} /></Field>
        <Field label={t.vehicles.color} className="sm:col-span-2"><Input name="color" maxLength={60} defaultValue={vehicle?.color ?? ""} /></Field>
        <Field label={t.vehicles.bodyType} className="sm:col-span-2"><Input name="bodyType" maxLength={60} defaultValue={vehicle?.bodyType ?? ""} /></Field>
        <Field label={t.vehicles.previousOwners} className="sm:col-span-2"><Input name="previousOwners" type="number" min={0} max={20} defaultValue={vehicle?.previousOwners ?? 0} /></Field>
        <Field label={t.vehicles.nextInspection} className="sm:col-span-2"><Input name="nextInspection" type="date" defaultValue={toDateInput(vehicle?.nextInspection)} /></Field>
        <Field label={t.vehicles.titleLocation} className="sm:col-span-2"><Select name="titleLocation" defaultValue={vehicle?.titleLocation ?? "SAFE"} options={enumOptions(t.enums.titleLocation, TITLE_LOCATIONS)} /></Field>

        <p className={section}>{t.deals.calculation}</p>
        <Field label={t.vehicles.purchasePrice} className="sm:col-span-2"><Input name="purchasePrice" type="number" required min={0} step={100} defaultValue={vehicle?.purchasePrice} /></Field>
        <Field label={t.vehicles.listPrice} className="sm:col-span-2"><Input name="listPrice" type="number" required min={0} step={100} defaultValue={vehicle?.listPrice} /></Field>
        <Field label={t.vehicles.taxation} className="sm:col-span-2">
          <Select name="taxation" disabled={condition === "NEW"} defaultValue={vehicle?.taxation ?? "MARGIN"} options={enumOptions(t.enums.taxation, TAXATIONS)} />
          {condition === "NEW" && <input type="hidden" name="taxation" value="REGULAR" />}
        </Field>
        <Field label={t.common.status} className="sm:col-span-2"><Select name="status" defaultValue={vehicle?.status ?? "IN_STOCK"} options={enumOptions(t.enums.vehicleStatus, VEHICLE_STATUSES)} /></Field>
        <Field label={t.vehicles.imageUrl} className="sm:col-span-4"><Input name="imageUrl" type="url" pattern="https://.*" maxLength={500} placeholder="https://…" defaultValue={vehicle?.imageUrl ?? ""} /></Field>
        <Field label={t.vehicles.features} className="sm:col-span-6"><Textarea name="features" maxLength={2000} defaultValue={vehicle?.features ?? ""} /></Field>

        <div className="flex justify-end gap-2 sm:col-span-6">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{t.common.cancel}</Button>
          <Button type="submit" loading={pending}>{vehicle ? t.common.save : t.common.create}</Button>
        </div>
      </form>
    </Dialog>
  );
}
