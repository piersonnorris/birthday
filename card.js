const $ = (id) => document.getElementById(id);
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let open; // unlocks one file: 12 random bytes, then the encrypted content

async function unseal(key) {
  const { rounds, salt, data } = window.SEALED;
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), "PBKDF2", false, ["deriveKey"]);
  const aes = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(salt), iterations: rounds },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  open = (b) => crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, aes, b.slice(12));
  return JSON.parse(new TextDecoder().decode(await open(bytes(data))));
}

async function picture(file) {
  const res = await fetch(`../locked/${file}.bin`);
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return URL.createObjectURL(new Blob([await open(new Uint8Array(await res.arrayBuffer()))]));
}

// The snowy house: a still picture of the dancing first, then the moving one.
async function showDance() {
  const { still, moving } = $("dancer").dataset;
  $("dancer").src = await picture(still);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    picture(moving).then((src) => { $("dancer").src = src; }).catch(() => {});
}

// The photo first, because it is small. The GIF takes its place once it has loaded.
async function showPhoto() {
  const { photo, gif } = $("photo").dataset;
  $("photo").src = await picture(photo);
  if (gif && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    picture(gif).then((src) => { $("photo").src = src; }).catch(() => {});
}

function calendarFile(d) {
  const start = new Date(d.start).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const text = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pierce//Birthday//EN", "BEGIN:VEVENT",
    "UID:pierce-birthday-2026@piersonnorris.github.io", `DTSTAMP:${start}`, `DTSTART:${start}`,
    "SUMMARY:Pierce's 22nd birthday", `LOCATION:${d.mapQuery.replace(/,/g, "\\,")}`,
    "DESCRIPTION:Bring $10 worth of snacks or drinks.",
    "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  return URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
}

const mail = (to, subject, lines) =>
  `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;

function fill(d) {
  $("day").textContent = d.day;
  $("time").textContent = d.time;
  $("where").textContent = `${d.street}, ${d.town}`;
  $("map").href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.mapQuery)}`;
  $("cal").href = calendarFile(d);
  $("email").textContent = d.email;
  $("yes").href = mail(d.email, "Birthday RSVP: Yes",
    ["Hey Pierce,", "", "I'm coming on December 30.", "", "I'm bringing: ", "", "People I'd like to bring (if any): ", "", "My name: "]);
  $("no").href = mail(d.email, "Birthday RSVP: No",
    ["Hey Pierce,", "", "I can't make it on December 30.", "", "My name: "]);

  $("yes").addEventListener("click", () => { $("status").textContent = "Your email is ready. Add what you’re bringing and who’s with you, then press send."; });
  $("no").addEventListener("click", () => { $("status").textContent = "Your email is ready. Add your name, then press send."; });
  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(d.email);
      $("copy").textContent = "Copied";
    } catch {
      getSelection().selectAllChildren($("email"));
    }
  });
}

const ready = unseal(decodeURIComponent(location.hash.slice(1)).trim())
  .then((d) => { fill(d); $("invite").hidden = false; return Promise.allSettled([showPhoto(), $("dancer") && showDance()]); })
  .catch(() => { $("locked").hidden = false; });

document.body.classList.add("lit");

$("cover").addEventListener("click", async () => {
  if (document.body.classList.contains("open")) return;
  await ready;
  document.body.classList.add("open");
  $("sheet").inert = false;
  const moving = $("cover").getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations !== Infinity);
  await Promise.allSettled(moving.map((a) => a.finished));
  $("cover").hidden = true;
  $("title").focus({ preventScroll: true });
});

addEventListener("hashchange", () => location.reload());
