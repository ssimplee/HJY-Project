"use client";

import { useActionState, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Input, Label, PocBadge } from "@/components/ui/primitives";
import { ITEM_TYPES, type ItemType } from "@/lib/domain";
import { CAPS, capKey, fullSetFor, type Need } from "@/lib/presets";
import { rankLabel, SIZE_GROUP, sizeRankForChild } from "@/lib/sizes";
import { submitRequest, type RequestState } from "./actions";

const selectClass = "min-h-11 rounded-xl border border-border bg-white px-3 py-2 text-sm";
const optionClass =
    "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors " +
    "has-checked:border-primary has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary";
const ITEM_LABEL: Record<ItemType, string> = {
    shirt: "Shirt", blouse: "Blouse", shorts: "Shorts", pants: "Pants", skirt: "Skirt",
    pinafore: "Pinafore", pe_top: "PE top", pe_bottom: "PE bottom", shoes: "School shoes", socks: "Socks",
};

type Child = {
    id: string; nickname: string; school_id: string; school_name: string; level: string;
    gender: "boy" | "girl"; height_cm: number | null; shoe_size: number | null;
};

function suggestedNeed(child: Child, item_type: ItemType): Need {
    const general = item_type === "shoes" || item_type === "socks";
    return {
        item_type, gender: child.gender, school_id: general ? null : child.school_id,
        size_rank: sizeRankForChild(item_type, child) ?? (item_type === "shoes" ? 5 : 0),
        qty: 1, size_up: false,
    };
}

export function RequestForm({ child }: { child: Child }) {
    const [state, action, pending] = useActionState<RequestState, FormData>(submitRequest, {});
    const [mode, setMode] = useState<"full" | "choose">("full");
    const [needs, setNeeds] = useState<Need[]>(() => fullSetFor(child));
    const [fulfilment, setFulfilment] = useState<"collect" | "deliver">("collect");

    const allowed = useMemo(() => ITEM_TYPES.filter((type) => {
        if (child.gender === "boy" && ["blouse", "skirt", "pinafore"].includes(type)) return false;
        if (child.gender === "girl" && ["shirt", "shorts", "pants"].includes(type)) return false;
        return true;
    }), [child.gender]);

    const chooseMode = (next: "full" | "choose") => {
        setMode(next);
        setNeeds(next === "full" ? fullSetFor(child) : []);
    };
    const toggleItem = (type: ItemType) => setNeeds((current) =>
        current.some((n) => n.item_type === type)
            ? current.filter((n) => n.item_type !== type)
            : [...current, suggestedNeed(child, type)],
    );
    const update = (type: ItemType, patch: Partial<Need>) =>
        setNeeds((current) => current.map((n) => n.item_type === type ? { ...n, ...patch } : n));

    return (
        <form action={action} className="space-y-5">
            <input type="hidden" name="child_id" value={child.id} />
            <input type="hidden" name="needs" value={JSON.stringify(needs)} />

            <Card className="space-y-1 border-primary/20 bg-primary/5">
                <p className="font-semibold">For {child.nickname}</p>
                <p className="text-sm text-muted-foreground">{child.school_name} · {child.level} · {child.height_cm ?? "No height"} cm</p>
            </Card>

            <fieldset className="space-y-2">
                <legend className="font-semibold">What do you need?</legend>
                <div className="grid grid-cols-2 gap-2">
                    {([["full", "Full set"], ["choose", "Choose items"]] as const).map(([value, label]) => (
                        <label
                            key={value}
                            className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-card font-medium transition-colors has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-primary"
                        >
                            <input className="sr-only" type="radio" name="mode" value={value} checked={mode === value} onChange={() => chooseMode(value)} />
                            {label}
                        </label>
                    ))}
                </div>
            </fieldset>

            {mode === "choose" && (
                <Card className="grid grid-cols-2 gap-2 p-3">
                    {allowed.map((type) => (
                        <label key={type} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted">
                            <input className="size-4 accent-primary" type="checkbox" checked={needs.some((n) => n.item_type === type)} onChange={() => toggleItem(type)} />
                            {ITEM_LABEL[type]}
                        </label>
                    ))}
                </Card>
            )}

            <section className="space-y-3">
                {needs.length === 0 && (
                    <Card className="border-dashed text-center text-sm text-muted-foreground">Choose at least one item.</Card>
                )}
                {needs.map((need) => {
                    const group = SIZE_GROUP[need.item_type];
                    const max = CAPS[capKey(need.item_type)];
                    const ranks = group === "socks" ? [0] : group === "shoes" ? Array.from({ length: 15 }, (_, i) => i + 1) : Array.from({ length: 8 }, (_, i) => i + 1);
                    return (
                        <Card key={need.item_type} className="space-y-3 p-4">
                            <div className="flex items-center justify-between gap-3">
                                <p className="font-semibold">{ITEM_LABEL[need.item_type]}</p>
                                <button type="button" onClick={() => toggleItem(need.item_type)} className="rounded px-1 text-xs font-medium text-destructive hover:underline focus-visible:outline-2 focus-visible:outline-primary">Remove</button>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="space-y-1 text-sm font-medium">Size
                                    <select className={`${selectClass} w-full font-normal`} value={need.size_rank} onChange={(e) => update(need.item_type, { size_rank: Number(e.target.value) })}>
                                        {ranks.map((rank) => <option key={rank} value={rank}>{rankLabel(group, rank)}</option>)}
                                    </select>
                                </label>
                                <label className="space-y-1 text-sm font-medium">Quantity
                                    <select className={`${selectClass} w-full font-normal`} value={need.qty} onChange={(e) => update(need.item_type, { qty: Number(e.target.value) })}>
                                        {Array.from({ length: max }, (_, i) => i + 1).map((qty) => <option key={qty}>{qty}</option>)}
                                    </select>
                                </label>
                            </div>
                            {group !== "socks" && (
                                <label className="flex min-h-11 items-center gap-2 text-sm">
                                    <input className="size-4 accent-primary" type="checkbox" checked={need.size_up} onChange={(e) => update(need.item_type, { size_up: e.target.checked })} />
                                    Accept one size larger
                                </label>
                            )}
                        </Card>
                    );
                })}
            </section>

            <fieldset className="space-y-2">
                <legend className="font-semibold">How should we get it to you?</legend>
                <label className={optionClass}>
                    <input className="size-4 accent-primary" type="radio" name="fulfilment" value="collect" checked={fulfilment === "collect"} onChange={() => setFulfilment("collect")} />
                    <span><strong>Collect at the hub</strong><span className="block text-xs text-muted-foreground">You will receive a collection code.</span></span>
                </label>
                <label className={optionClass}>
                    <input className="size-4 accent-primary" type="radio" name="fulfilment" value="deliver" checked={fulfilment === "deliver"} onChange={() => setFulfilment("deliver")} />
                    <span><strong>Subsidised delivery</strong> <PocBadge /></span>
                </label>
            </fieldset>
            {fulfilment === "deliver" && (
                <div className="space-y-1">
                    <Label htmlFor="delivery_address">Delivery address</Label>
                    <Input id="delivery_address" name="delivery_address" autoComplete="street-address" maxLength={300} required />
                </div>
            )}

            <FormError message={state.error} />
            <Button size="lg" className="w-full" disabled={pending || needs.length === 0}>
                {pending ? "Checking stock…" : "Submit request"}
            </Button>
        </form>
    );
}