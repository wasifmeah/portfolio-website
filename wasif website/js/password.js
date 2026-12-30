{
// Shows why passwords should be hashed. Nothing typed here is saved or sent.
const input = document.getElementById("secret");
const hashed = document.getElementById("hashed");
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

// The salt is random, so two people with the same password still get different results.
const salt = crypto.getRandomValues(new Uint8Array(8));
let latest = 0;

// PBKDF2 repeats the hash many times, which makes guessing passwords slow for an attacker.
async function hash(password) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 }, key, 256));
}

async function show() {
  const mine = ++latest;
  document.getElementById("plain").textContent = input.value || "(empty)";
  if (!crypto.subtle) { hashed.textContent = "Open this page over https to see this part."; return; }
  const result = await hash(input.value);
  if (mine === latest) hashed.textContent = result; // ignore slower, older answers
}
let timer;
input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(show, 120); });
show();
}
