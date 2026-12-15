import { confirmed, impact, type Area, type Plans } from "./model";

export function coverage(areas: Area[], plans: Plans, ids: string[]) {
  return areas
    .map((area) => {
      const plan = plans[area.id];
      const { owned, exposed } = impact(area, ids, plan);
      const practiced = confirmed(area, plan) && !ids.includes(plan.backup.id);
      const others = area.ranked.filter((r) => !ids.includes(r.person.id));
      const candidate = practiced ? plan.backup : others[0]?.person;
      return {
        area,
        owned,
        candidate,
        others,
        state: exposed ? "gap" : practiced ? "ready" : "review",
      };
    })
    .filter((r) => r.owned > 0)
    .sort(
      (a, b) =>
        Number(b.state === "gap") - Number(a.state === "gap") ||
        Number(a.state === "ready") - Number(b.state === "ready") ||
        b.owned - a.owned ||
        a.area.area.localeCompare(b.area.area),
    );
}
