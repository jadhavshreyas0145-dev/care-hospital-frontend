/* Photos of individual doctors, supplied by the hospital. A doctor is matched by the words of the name,
   so "Dr. Prashant Jain" in the live list finds the "prashant jain" entry. To add one: put the image in
   public/img/doctors/ and add a line here. `focus` is where the face sits in the picture (for round crops).
   `cut` is the same photo with the background removed, shown directly on the speciality card's own background.
   `zoom` makes every doctor the same size there whatever the original framing: a close-up photo is 1,
   a photo taken from further away gets a larger number so the head ends up the same size. */
const PHOTOS = [
  { match: ["prashant", "jain"], src: "/img/doctors/prashant-jain.jpg", focus: "50% 18%", cut: "/img/doctors/prashant-jain-cut.webp", zoom: 1.5 },
  { match: ["amey", "adate"], src: "/img/doctors/amey-adate.jpg", focus: "50% 28%", cut: "/img/doctors/amey-adate-cut.webp", zoom: 1 },
];

/** The photo entry for a doctor name, or null when the hospital has not supplied one. */
export function doctorPhoto(name) {
  const n = String(name || "").toLowerCase();
  return PHOTOS.find(p => p.match.every(w => n.includes(w))) || null;
}

/* One photo of two doctors together, supplied by the hospital. It is used wherever both of them are listed
   under the same speciality. `people` is in the order they stand in the picture, left to right. */
const PAIRS = [
  { src: "/img/doctors/amey-prashant.jpg", people: [["amey", "adate"], ["prashant", "jain"]] },
];

/** The joint photo for a list of doctor names when it shows exactly those two, else null.
    Returns { src, order } where order holds the two names as they stand, left then right. */
export function pairPhoto(names) {
  const low = names.map(n => String(n || "").toLowerCase());
  for (const p of PAIRS) {
    const order = p.people.map(words => names[low.findIndex(n => words.every(w => n.includes(w)))]);
    if (order.every(Boolean)) return { src: p.src, order };
  }
  return null;
}
