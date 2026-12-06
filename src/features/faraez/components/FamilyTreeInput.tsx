"use client";

import { useState } from "react";
import { Users, Plus, Minus, ChevronDown, ChevronUp, UserCheck } from "lucide-react";
import { HeirsInput } from "@/src/modules/faraez/types";
import { toBn } from "@/src/shared/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/src/shared/ui/Card";
import { Button } from "@/src/shared/ui/button";

interface Props {
  heirs: HeirsInput;
  setHeirs: React.Dispatch<React.SetStateAction<HeirsInput>>;
  gender: "male" | "female";
}

export default function FamilyTreeInput({ heirs, setHeirs, gender }: Props) {
  const [closedSections, setClosedSections] = useState<number[]>([1, 2, 3]);

  const updateCount = (key: keyof HeirsInput, delta: number, max: number) => {
    setHeirs((prev) => ({
      ...prev,
      [key]: Math.min(max, Math.max(0, prev[key] + delta)),
    }));
  };

  const groups = [
    {
      id: 0,
      title: "স্বামী/স্ত্রী, পিতা-মাতা ও সন্তান",
      desc: "মৃত ব্যক্তির সবচেয়ে কাছের আত্মীয়",
      theme: "success",
      controls: [
        { key: "spouse", label: gender === "male" ? "স্ত্রী" : "স্বামী", max: gender === "male" ? 4 : 1 },
        { key: "father", label: "পিতা", max: 1 },
        { key: "mother", label: "মাতা", max: 1 },
        { key: "sons", label: "পুত্র", max: 20 },
        { key: "deadSons", label: "মৃত পুত্র", max: 20 },
        { key: "daughters", label: "কন্যা", max: 20 },
        { key: "deadDaughters", label: "মৃত কন্যা", max: 20 },
      ]
    },
    {
      id: 1,
      title: "দাদা-দাদি ও নানি",
      desc: "পিতামহ ও মাতামহীর তথ্য",
      theme: "primary",
      controls: [
        { key: "paternalGrandFather", label: "দাদা", max: 1 },
        { key: "paternalGrandMother", label: "দাদি", max: 1 },
        { key: "maternalGrandMother", label: "নানি", max: 1 },
      ]
    },
    {
      id: 2,
      title: "ভাই-বোন ও তাঁদের সন্তান",
      desc: "ভাই-বোন ও তাঁদের বংশধর — যোগ্যতা হিসাবের সময় নির্ধারিত হবে",
      theme: "warning",
      controls: [
        { key: "fullBrothers", label: "সহোদর ভাই", max: 20 },
        { key: "fullSisters", label: "সহোদর বোন", max: 20 },
        { key: "consanguineBrothers", label: "সৎ ভাই (বৈমাত্রেয়)", max: 20 },
        { key: "consanguineSisters", label: "সৎ বোন (বৈমাত্রেয়)", max: 20 },
        { key: "uterineBrothers", label: "সৎ ভাই (বৈপিত্রেয়)", max: 20 },
        { key: "uterineSisters", label: "সৎ বোন (বৈপিত্রেয়)", max: 20 },
        { key: "fullBrotherSon", label: "সহোদর ভাইয়ের পুত্র", max: 20 },
        { key: "consBrotherSon", label: "সৎ ভাই(বৈমাত্রেয়)-এর পুত্র", max: 20 },
        { key: "fullBrotherSonSon", label: "সহোদর ভাইয়ের পুত্রের পুত্র", max: 20 },
        { key: "consBrotherSonSon", label: "সৎ ভাই(বৈমাত্রেয়)-এর পুত্রের পুত্র", max: 20 },
      ]
    },
    {
      id: 3,
      title: "চাচা ও তাঁদের বংশধর",
      desc: "দূরবর্তী আত্মীয় — যোগ্যতা হিসাবের সময় নির্ধারিত হবে",
      theme: "danger",
      controls: [
        { key: "fullPaternalUncle", label: "চাচা", max: 20 },
        { key: "consPaternalUncle", label: "চাচা (বৈমাত্রেয়)", max: 20 },
        { key: "fullCousin", label: "চাচাতো ভাই", max: 20 },
        { key: "consCousin", label: "চাচাতো ভাই (বৈমাত্রেয়)", max: 20 },
        { key: "fullCousinSon", label: "চাচাতো ভাইয়ের পুত্র", max: 20 },
        { key: "consCousinSon", label: "চাচাতো ভাই(বৈমাত্রেয়)-এর পুত্র", max: 20 },
        { key: "fullCousinSonSon", label: "চাচাতো ভাইয়ের পুত্রের পুত্র", max: 20 },
        { key: "consCousinSonSon", label: "চাচাতো ভাই(বৈমাত্রেয়)-এর পুত্রের পুত্র", max: 20 },
      ]
    }
  ];

  const totalSelected = Object.values(heirs).reduce((a, b) => a + b, 0) - heirs.deadSons - heirs.deadDaughters;

  return (
    <Card className="mb-0">
      <CardHeader className="bg-[var(--primary)] text-[var(--primary-foreground)] !px-3 !py-3 rounded-t-xl !flex-row !items-center justify-between gap-2 !space-y-0 sm:!p-4">
        <CardTitle className="!text-base !text-white flex min-w-0 items-center m-0 sm:!text-lg">
          <Users size={18} className="mr-2 shrink-0" /> 
          <span>ওয়ারিশ নির্বাচন</span>
        </CardTitle>
        <div className="bg-[var(--card-bg)] text-[var(--primary)] shrink-0 px-2 py-1 rounded-lg text-xs font-bold flex items-center">
          <UserCheck size={14} className="mr-1.5" /> জীবিত: {toBn(totalSelected)} জন
        </div>
      </CardHeader>
      
      <CardContent className="bg-white !p-2 sm:!p-4 space-y-2 sm:space-y-3">
        {groups.map((group) => {
          const isOpen = !closedSections.includes(group.id);
          const groupCount = group.controls.reduce((sum, ctrl) => sum + heirs[ctrl.key as keyof HeirsInput], 0);

          return (
            <Card key={group.id} className="overflow-hidden border-border !shadow-none">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faraez-heirs-group-${group.id}`}
                onClick={() => setClosedSections(prev => isOpen ? [...prev, group.id] : prev.filter(id => id !== group.id))}
                className={`w-full min-h-14 text-left flex justify-between items-center gap-2 p-2.5 sm:p-4 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${
                  isOpen ? "bg-[var(--brand-green-faint)] text-primary" : "bg-card text-foreground hover:bg-muted/50"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <h6 className="font-bold flex items-center text-sm sm:text-base">
                    {group.title} 
                    
                  </h6>
                  <small className="hidden sm:block text-muted-foreground text-xs">
                    {group.desc}
                  </small>
                </div>
                <span className="shrink-0 rounded-md bg-white border border-border px-2 py-1 text-xs font-bold">{toBn(groupCount)} জন</span>
                {isOpen ? <ChevronUp size={18} className="shrink-0" /> : <ChevronDown size={18} className="shrink-0 text-muted-foreground" />}
              </button>

              {isOpen && (
                <div id={`faraez-heirs-group-${group.id}`} className="p-1.5 sm:p-3 bg-card border-t border-border">
                  <div className="grid grid-cols-1 gap-1 sm:gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {group.controls.map((ctrl) => {
                      const count = heirs[ctrl.key as keyof HeirsInput];
                      const isActive = count > 0;

                      return (
                        <div 
                          key={ctrl.key} 
                          className={`flex min-w-0 items-center justify-between gap-1.5 px-2 py-1 rounded-lg border transition-colors sm:gap-3 sm:p-3 ${
                            isActive ? "border-primary/40 bg-primary/5" : "border-transparent bg-[var(--canvas)]"
                          }`}
                        >
                          <span className={`min-w-0 flex-1 break-words font-semibold text-sm sm:text-base ${isActive ? "text-primary" : "text-muted-foreground"}`}>
                            {ctrl.label}
                          </span>
                          
                          <div className="flex shrink-0 items-center bg-white rounded-lg border border-border">
                            <Button
                              variant="ghost"
                              size="icon"
                              type="button"
                              aria-label={`${ctrl.label} একজন কমান`}
                              onClick={() => updateCount(ctrl.key as keyof HeirsInput, -1, ctrl.max)}
                              disabled={count === 0}
                              className={`!h-11 !w-11 min-h-11 min-w-11 rounded-md ${
                                count === 0 ? "text-muted-foreground opacity-50" : "text-destructive hover:bg-destructive/10 hover:text-destructive"
                              }`}
                            >
                              <Minus size={16} />
                            </Button>
                            
                            <span className="font-bold text-center w-7 text-sm tabular-nums">
                              {toBn(count)}
                            </span>
                            
                            <Button
                              variant="ghost"
                              size="icon"
                              type="button"
                              aria-label={`${ctrl.label} একজন যোগ করুন`}
                              onClick={() => updateCount(ctrl.key as keyof HeirsInput, 1, ctrl.max)}
                              disabled={count >= ctrl.max}
                              className={`!h-11 !w-11 min-h-11 min-w-11 rounded-md ${
                                count >= ctrl.max ? "text-muted-foreground opacity-50" : "text-success hover:bg-success/10 hover:text-success"
                              }`}
                            >
                              <Plus size={14} />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </CardContent>
    </Card>
  );
}