import { availability } from "../lib/availability.js";
import { useLang } from "../lib/i18n.jsx";
/** Small coloured pill: green = in OPD now, blue = later today / next day, grey = by appointment. */
export default function AvailBadge({ timing }) {
  const { t } = useLang();
  const a = availability(timing);
  const text = a.kind === "now" ? t("Available now") : a.kind === "appt" ? t("By appointment") : a.kind === "today" ? t("Today") + a.label.slice(5) : a.label.replace("Tomorrow", t("Tomorrow"));
  return <span className={"avail avail-" + a.kind}>{a.kind === "now" ? <i aria-hidden="true" /> : null}{text}</span>;
}
