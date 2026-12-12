/* Photos of individual doctors, supplied by the hospital. A doctor is matched by the words of the name,
   so "Dr. Prashant Jain" in the live list finds the "prashant jain" entry. To add one: put the image in
   public/img/doctors/ and add a line here. `focus` is where the face sits in the picture (for round crops).
   `cut` is the same photo with the background removed, shown directly on the speciality card's own background.
   The cut-outs are prepared so every head is the same size, so `zoom` stays 1; raise it only for a photo
   that was not prepared that way. `not` keeps a photo off another doctor who shares the surname. */
const PHOTOS = [
  { match: ["prashant", "jain"], src: "/img/doctors/prashant-jain.jpg", focus: "50% 30%", cut: "/img/doctors/prashant-jain-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["swapnil", "tambe"], src: "/img/doctors/swapnil-tambe.jpg", focus: "50% 30%", cut: "/img/doctors/swapnil-tambe-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["suyog"], src: "/img/doctors/suyog-shetye.jpg", focus: "50% 30%", cut: "/img/doctors/suyog-shetye-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["deepak", "shejol"], src: "/img/doctors/deepak-shejol.jpg", focus: "50% 30%", cut: "/img/doctors/deepak-shejol-cut.webp", zoom: 1, face: [0.5077, 0.1526, 0.528] },
  { match: ["rajeev", "naik"], src: "/img/doctors/rajeev-naik.jpg", focus: "50% 30%", cut: "/img/doctors/rajeev-naik-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["prakash", "palave"], src: "/img/doctors/prakash-palave.jpg", focus: "50% 30%", cut: "/img/doctors/prakash-palave-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["sandeep", "bhurke"], src: "/img/doctors/sandeep-bhurke.jpg", focus: "50% 30%", cut: "/img/doctors/sandeep-bhurke-cut.webp", zoom: 1, face: [0.4817, 0.1658, 0.51] },
  { match: ["aslam", "khan"], src: "/img/doctors/aslam-khan.jpg", focus: "50% 30%", cut: "/img/doctors/aslam-khan-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["sachet", "chandak"], src: "/img/doctors/sachet-chandak.jpg", focus: "50% 30%", cut: "/img/doctors/sachet-chandak-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["amey", "adate"], src: "/img/doctors/amey-adate.jpg", focus: "50% 30%", cut: "/img/doctors/amey-adate-cut.webp", zoom: 1, face: [0.5, 0.1868, 0.3247] },
  { match: ["vijaya"], src: "/img/doctors/vijaya.jpg", focus: "50% 30%", cut: "/img/doctors/vijaya-cut.webp", zoom: 1, face: [0.5253, 0.1737, 0.444] },
];

/** CSS for a cut-out photo inside a frame that is `ratio` times as tall as it is wide. Every face ends up the same
    size (`size` = face width as a share of the frame width) and the same distance from the top (`at` = face top as a
    share of the frame height), whatever the original framing; `face` is [centre x, top, width] of the face in the picture.
    A picture is never made narrower than the frame, so the cut shoulders do not show their edges. */
export function cutStyle(p, ratio, size = 0.44, at = 0.19) {
  const [fc, ft, fw] = p.face || [0.5, 0.187, 0.325];
  const w = Math.max(size / fw, 1.02), imgH = w * 760 / 653;
  const top = at * ratio - ft * imgH;
  return { width: (w * 100).toFixed(1) + "%", left: ((0.5 - fc * w) * 100).toFixed(1) + "%", top: (top / ratio * 100).toFixed(1) + "%" };
}

/** The photo entry for a doctor name, or null when the hospital has not supplied one. */
export function doctorPhoto(name) {
  const n = String(name || "").toLowerCase();
  return PHOTOS.find(p => p.match.every(w => n.includes(w)) && !(p.not || []).some(w => n.includes(w))) || null;
}

/* One photo of two doctors together, supplied by the hospital. It is used wherever both of them are listed
   under the same speciality. `people` is in the order they stand in the picture, left to right. */
const PAIRS = [];   // the old joint photo is retired: every doctor now has an individual photo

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
