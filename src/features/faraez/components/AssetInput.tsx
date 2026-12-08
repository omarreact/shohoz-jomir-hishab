"use client";

import { Wallet, Map, CircleDollarSign, Receipt, CreditCard, FileText } from "lucide-react";
import { AssetsInput } from "@/src/modules/faraez/types";
import { Card, CardHeader, CardTitle, CardContent } from "@/src/shared/ui/Card";
import { Input } from "@/src/shared/ui/Input";

interface Props {
  assets: AssetsInput;
  setAssets: React.Dispatch<React.SetStateAction<AssetsInput>>;
  landLocked?: boolean;
}

export default function AssetInput({ assets, setAssets, landLocked = false }: Props) {
  const handleChange = (key: keyof AssetsInput, value: string) => {
    const num = parseFloat(value);
    setAssets(prev => ({ ...prev, [key]: isNaN(num) ? 0 : num }));
  };

  return (
    <Card className="mb-0">
      <CardHeader className="bg-primary text-primary-foreground !p-3 rounded-t-xl sm:!p-4">
        <CardTitle className="!text-base !text-white flex items-center m-0 sm:!text-lg">
          <Wallet size={18} className="mr-2" />
          <span>সম্পত্তি ও খরচ (ঐচ্ছিক)</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="bg-white !p-3 sm:!p-6">
        <h6 className="font-bold text-foreground mb-2 border-b border-border pb-2">রেখে যাওয়া সম্পত্তি</h6>
        <div className="grid grid-cols-1 gap-2 mb-4 md:grid-cols-3 md:gap-6">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 md:block md:space-y-2">
            <label htmlFor="faraez-asset-land" className="text-sm font-bold text-muted-foreground flex min-w-0 items-center gap-1">
              <Map size={16} className="shrink-0"/> জমি (শতাংশ)
            </label>
            <Input id="faraez-asset-land" inputMode="decimal" step="any" type="number"
              placeholder="যেমন: ১০০"
              value={assets.land || ""}
              onChange={(e) => handleChange("land", e.target.value)}
              min="0"
              disabled={landLocked}
              aria-readonly={landLocked}
            />
            {landLocked && (
              <p className="col-span-2 text-xs font-semibold text-primary">GIS/RAJUK যাচাইকৃত প্লটের জমি — পরিবর্তন করা যাবে না</p>
            )}
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 md:block md:space-y-2">
            <label htmlFor="faraez-asset-gold" className="text-sm font-bold text-muted-foreground flex min-w-0 items-center gap-1">
              <CircleDollarSign size={16} className="shrink-0"/> স্বর্ণ (ভরি)
            </label>
            <Input id="faraez-asset-gold" inputMode="decimal" step="any" type="number" placeholder="যেমন: ১০" value={assets.gold || ""} onChange={(e) => handleChange("gold", e.target.value)} min="0" />
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 md:block md:space-y-2">
            <label htmlFor="faraez-asset-cash" className="text-sm font-bold text-muted-foreground flex min-w-0 items-center gap-1">
              <Wallet size={16} className="shrink-0"/> নগদ অর্থ (টাকা)
            </label>
            <Input id="faraez-asset-cash" inputMode="decimal" step="any" type="number" placeholder="যেমন: ৫০০০০" value={assets.cash || ""} onChange={(e) => handleChange("cash", e.target.value)} min="0" />
          </div>
        </div>

        <h6 className="font-bold text-destructive mb-4 border-b border-border pb-2 mt-2">খরচ ও কর্তন (নগদ অর্থ থেকে বাদ যাবে)</h6>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3 md:gap-6">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 md:block md:space-y-2">
            <label htmlFor="faraez-asset-funeralCost" className="text-sm font-bold text-muted-foreground flex min-w-0 items-center gap-1"><Receipt size={16} className="shrink-0"/> কাফন-দাফন খরচ (টাকা)</label>
            <Input id="faraez-asset-funeralCost" inputMode="decimal" step="any" type="number" className="border-destructive/50 focus-visible:ring-destructive" placeholder="যেমন: ১০০০০" value={assets.funeralCost || ""} onChange={(e) => handleChange("funeralCost", e.target.value)} min="0" />
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 md:block md:space-y-2">
            <label htmlFor="faraez-asset-debt" className="text-sm font-bold text-muted-foreground flex min-w-0 items-center gap-1"><CreditCard size={16} className="shrink-0"/> ঋণ বা দেনা (টাকা)</label>
            <Input id="faraez-asset-debt" inputMode="decimal" step="any" type="number" className="border-destructive/50 focus-visible:ring-destructive" placeholder="যেমন: ২০০০০" value={assets.debt || ""} onChange={(e) => handleChange("debt", e.target.value)} min="0" />
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 md:block md:space-y-2">
            <label htmlFor="faraez-asset-wasiyat" className="text-sm font-bold text-muted-foreground flex min-w-0 items-center gap-1"><FileText size={16} className="shrink-0"/> অসিয়ত (টাকা - সর্বোচ্চ ১/৩)</label>
            <Input id="faraez-asset-wasiyat" inputMode="decimal" step="any" type="number" className="border-destructive/50 focus-visible:ring-destructive" placeholder="যেমন: ১০০০০" value={assets.wasiyat || ""} onChange={(e) => handleChange("wasiyat", e.target.value)} min="0" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
