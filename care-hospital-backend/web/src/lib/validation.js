const REQUIRED_MESSAGES = {
  name: "Please enter your name.",
  phone: "Please enter your mobile number.",
  spec: "Please select a speciality.",
  doctor: "Please select a doctor.",
  date: "Please select a date.",
  slot: "Please select a time.",
  consent: "Please give consent to continue.",
};

export function reportLocalizedValidity(form, t) {
  Array.from(form.elements).forEach(field => {
    if (typeof field.setCustomValidity !== "function") return;
    field.setCustomValidity("");
    if (!field.willValidate) return;

    if (field.validity.valueMissing) {
      field.setCustomValidity(t(REQUIRED_MESSAGES[field.name] || "Please complete this field."));
    } else if (field.validity.rangeUnderflow || field.validity.rangeOverflow) {
      field.setCustomValidity(t("Please enter an age between 0 and 120."));
    } else if (field.validity.typeMismatch || field.validity.patternMismatch || field.validity.badInput) {
      field.setCustomValidity(t("Please enter a valid value."));
    }
  });
  return form.reportValidity();
}

export function clearLocalizedValidity(event) {
  const field = event.target;
  if (field && typeof field.setCustomValidity === "function") field.setCustomValidity("");
}
