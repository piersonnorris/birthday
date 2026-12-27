// Builds the four cards and locks the address, the time and the photos.
// Usage: node build.mjs   (reads details.local.json and photos.local/, prints the links to send)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { webcrypto as crypto } from "node:crypto";

const SITE = "https://piersonnorris.github.io/birthday/";
const ROUNDS = 310000;
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"; // no look-alikes such as l and 1
const here = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(here(p), "utf8").trim();

const CARDS = {
  house: { name: "Snowy house", photo: "blue.jpg", still: "dancer.webp", moving: "dancing.webp", theme: "#23409a", font: "Bagel+Fat+One" },
  envelope: { name: "Envelope", photo: "blue.jpg", theme: "#0f6b4f", font: "Caprasimo" },
  fridge: { name: "Fridge", photo: "dance.jpg", gif: "dance.gif", theme: "#f2a71b", font: "Sniglet:wght@800" },
  candles: { name: "Candles", photo: "blue.jpg", theme: "#4b1d7a", font: "Shrikhand" },
};

// 1. Lock the details.
const details = JSON.parse(read("details.local.json"));
if (!details.key) {
  details.key = Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => LETTERS[n % LETTERS.length]).join("");
  writeFileSync(here("details.local.json"), JSON.stringify(details, null, 2) + "\n");
}
const { key, ...secret } = details;
const salt = crypto.getRandomValues(new Uint8Array(16));
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), "PBKDF2", false, ["deriveKey"]);
const aes = await crypto.subtle.deriveKey(
  { name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS },
  base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
// Every locked file is 12 random bytes, then the encrypted content.
const lock = async (content) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return Buffer.concat([iv, Buffer.from(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, content))]);
};
const data = await lock(new TextEncoder().encode(JSON.stringify(secret)));
mkdirSync(here("locked/"), { recursive: true });
for (const file of new Set(Object.values(CARDS).flatMap((c) => [c.photo, c.gif, c.still, c.moving]).filter(Boolean)))
  writeFileSync(here(`locked/${file}.bin`), await lock(readFileSync(here(`photos.local/${file}`))));
const b64 = (b) => Buffer.from(b).toString("base64");
writeFileSync(here("sealed.js"),
  `window.SEALED = ${JSON.stringify({ rounds: ROUNDS, salt: b64(salt), data: b64(data) })};\n`);

// 2. Write the pages.
const head = (title, theme, fonts, up, image) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="Open your invite.">
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="${theme}">
  <!-- No og:url or canonical link on purpose: some apps would swap it in and drop the end of the link. -->
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="Open your invite.">
  <meta property="og:image" content="${SITE}${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${up}icon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts.map((f) => `family=${f}`).join("&")}&family=Figtree:wght@450;600;700&display=swap">
  <link rel="stylesheet" href="${up}card.css">
</head>`;

const shelf = read("covers/shelf.svg"), table = read("covers/table.svg");
const facts = `<p class="facts"><span id="day"></span> <span id="time"></span> <span id="where"></span></p>`;
const links = `<p class="links"><a id="map" target="_blank" rel="noopener">Get directions</a> <a id="cal" download="pierces-birthday.ics">Add to calendar</a></p>`;
const backup = `<p class="backup">If no email opens, write to <span id="email"></span>. <button id="copy" type="button">Copy the address</button></p>`;

// The snowy house, the card Pierce picked: short, with Pierce dancing on the ping-pong table.
const basement = (c) => `
        <div class="scene"><img id="dancer" data-still="${c.still}" data-moving="${c.moving}" alt="Pierce dancing in a suit on a ping-pong table">${table}</div>
        <h1 id="title" tabindex="-1">It’s Pierce’s 22nd birthday</h1>
        <div class="when"><img id="photo" class="photo" data-photo="${c.photo}" alt="Pierce">${facts}</div>
        ${links}
        <p class="gift">Ping-pong and beer pong in the basement. Bring $10 worth of snacks or drinks. That’s all the present I need, and a good time.</p>
        <p class="guests">Want to bring people? Check with me first.</p>
        <a id="yes" class="yes">Email me what you’re bringing</a>
        <a id="no" class="no">I can’t make it</a>
        <p id="status" class="status" role="status"></p>
        ${backup}`;

const classic = (id, card) => `
        <div class="top"><div class="frame"><img id="photo" class="photo" data-photo="${card.photo}"${card.gif ? ` data-gif="${card.gif}" alt="Pierce dancing on a rooftop in a suit"` : ` alt="Pierce"`}></div>${id === "fridge" ? shelf : ""}</div>
        <h1 id="title" tabindex="-1">It’s Pierce’s 22nd birthday</h1>
        ${facts}
        ${links}
        <p class="gift">Please come with $10 worth of snacks or drinks. That’s all the present I need, and a good time.</p>
        <p class="guests">Bring as many people as you want, but check with me first so it doesn’t get too full.</p>
        <a id="yes" class="yes">Email me what you’re bringing</a>
        <p id="status" class="status" role="status">The email is already started. Add your snack or drink, and anyone you’d like to bring.</p>
        <a id="no" class="no">I can’t make it</a>
        ${backup}`;
for (const [id, card] of Object.entries(CARDS)) {
  const cover = read(`covers/${id}.svg`);
  mkdirSync(here(`${id}/`), { recursive: true });
  writeFileSync(here(`${id}/index.html`), `${head("Pierce’s 22nd birthday", card.theme, [card.font], "../", `${id}/og.png`)}
<body class="${id}">
  <div class="stage">
    <main class="sheet" id="sheet" inert>
      <div id="invite" hidden>${card.moving ? basement(card) : classic(id, card)}
      </div>
      <div id="locked" hidden>
        <h1>The end of this link is missing</h1>
        <p>The full link ends with a # and 12 letters and numbers. Ask Pierce to send it to you again, then tap it instead of typing it.</p>
      </div>
      <noscript><p>This invite needs JavaScript. Turn it on, or ask Pierce for the details.</p></noscript>
    </main>
    <button class="cover" id="cover" type="button" aria-label="Pierce’s 22nd birthday. Open the invite">${cover}</button>
  </div>
  <script src="../sealed.js"></script>
  <script src="../card.js"></script>
</body>
</html>
`);
  // The picture that shows under the link in a text message.
  mkdirSync(here(".og/"), { recursive: true });
  writeFileSync(here(`.og/${id}.html`), `${head("og", card.theme, [card.font], "../", "")}
<body class="${id} lit og"><div class="mini">${cover}</div></body></html>
`);
}

// The short link goes straight to the snowy house and keeps the key.
writeFileSync(here("index.html"), `${head("Pierce’s 22nd birthday", CARDS.house.theme, ["Bagel+Fat+One"], "", "house/og.png")}
<body class="house">
  <script>location.replace("house/" + location.hash);</script>
  <noscript><p>This invite needs JavaScript. Turn it on, or ask Pierce for the details.</p></noscript>
</body>
</html>
`);

console.log(`Short link: ${SITE}#${key}`);
for (const id of Object.keys(CARDS)) console.log(`${CARDS[id].name}: ${SITE}${id}/#${key}`);
