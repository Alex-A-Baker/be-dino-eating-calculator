let data;
let chart;
let activeSlot = null;

let profileCount = 0;
const profiles = [];

const PROFILE_COLORS = [
  "#4cc9f0",
  "#f72585",
  "#b5179e",
  "#7209b7",
  "#560bad",
  "#4895ef",
  "#3a86ff",
  "#ffbe0b"
];

// Wire the "Add profile" button right away (DOM already exists because script is last)
document.getElementById("addProfileBtn").onclick = createProfile;

// Load data, then build chart + initial profile
fetch("data.json")
  .then(r => r.json())
  .then(json => {
    data = json;
    initChart();
    createProfile(); // initial profile so you always start with something
  })
  .catch(err => {
    console.error("Failed to load data.json:", err);
  });

/* ---------- Utils ---------- */

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* ---------- Profiles ---------- */

function createProfile() {
  const container = document.getElementById("profiles");

  // Choose an initial color for this profile
  const color = PROFILE_COLORS[profileCount % PROFILE_COLORS.length];

  // Build DOM
  const profileEl = document.createElement("div");
  profileEl.className = "profile";

  // Apply full-box tint correctly (no box-shadow hacks)
  applyProfileColorToElement(profileEl, color);

  const row = document.createElement("div");
  row.className = "slot-row";

  // Create the profile object EARLY so buttons can reference it safely
  const profileObj = {
    id: profileCount++,
    element: profileEl,
    slots: [],
    color
  };

  // 🎨 Color button (left)
  const colorBtn = document.createElement("button");
  colorBtn.className = "profile-btn";
  colorBtn.textContent = "🎨";
  colorBtn.title = "Change profile color";
  colorBtn.onclick = () => cycleProfileColor(profileObj);
  row.appendChild(colorBtn);

  // Slots
  const slotTypes = [
    "dinosaur",
    "relic", "relic", "relic",
    "fossil", "fossil", "fossil",
    "amber"
  ];

  slotTypes.forEach(type => {
    const btn = document.createElement("button");
    btn.className = "slot";
    btn.dataset.type = type;
    btn.textContent = capitalize(type);
    btn.onclick = () => openPicker(btn);
    row.appendChild(btn);
    profileObj.slots.push(btn);
  });

  // ❌ Delete button (right)
  const deleteBtn = document.createElement("button");
  deleteBtn.className = "profile-btn";
  deleteBtn.textContent = "❌";
  deleteBtn.title = "Delete profile";
  deleteBtn.onclick = () => deleteProfile(profileObj);
  row.appendChild(deleteBtn);

  // Assemble
  profileEl.appendChild(row);

  // IMPORTANT: insert the profile ABOVE the "+ Add new Profile" row
  const addBtn = document.getElementById("addProfileBtn");
  container.insertBefore(profileEl, addBtn);

  profiles.push(profileObj);

  updateChart();
}

function applyProfileColorToElement(profileEl, color) {
  profileEl.style.border = `1px solid ${color}`;
  // Full box tint — tuned to look good in dark mode too
  profileEl.style.background = hexToRgba(color, 0.14);
}

function cycleProfileColor(profile) {
  const idx = PROFILE_COLORS.indexOf(profile.color);
  const next = PROFILE_COLORS[(idx + 1) % PROFILE_COLORS.length];

  profile.color = next;
  applyProfileColorToElement(profile.element, next);

  updateChart();
}

function deleteProfile(profile) {
  const index = profiles.indexOf(profile);
  if (index === -1) return;

  profile.element.remove();
  profiles.splice(index, 1);

  updateChart();
}

/* ---------- Picker ---------- */

function openPicker(slot) {
  activeSlot = slot;
  const type = slot.dataset.type;

  document.getElementById("pickerTitle").textContent = "Select " + capitalize(type);

  const list = document.getElementById("pickerList");
  list.innerHTML = "";

  (data[type] || []).forEach(item => {
    const div = document.createElement("div");
    div.className = "picker-item";

    const imgSrc = item.img ?? "images/placeholder.png";

    div.innerHTML = `
      <img src="${imgSrc}" alt="${item.name}">
      <span>${item.name}</span>
    `;

    div.onclick = () => {
      slot.innerHTML = `<img src="${imgSrc}" alt="${item.name}" title="${item.name}">`;
      slot.dataset.item = item.name;
      slot.classList.add("filled");
      closePicker();
      updateChart();
    };

    list.appendChild(div);
  });

  document.getElementById("pickerOverlay").classList.add("active");
}

function closePicker() {
  document.getElementById("pickerOverlay").classList.remove("active");
  activeSlot = null;
}

document.getElementById("pickerOverlay").onclick = e => {
  if (e.target.id === "pickerOverlay") closePicker();
};

/* ---------- Math ---------- */

function getItemsForProfile(profile) {
  const items = [];

  profile.slots.forEach(slot => {
    if (!slot.dataset.item) return;
    const type = slot.dataset.type;
    const name = slot.dataset.item;
    const found = (data[type] || []).find(i => i.name === name);
    if (found) items.push(found);
  });

  return items;
}

function combineMods(items) {
  const mods = {};
  items.forEach(item => {
    Object.entries(item.mods || {}).forEach(([k, v]) => {
      mods[k] = k.endsWith("Mult") ? (mods[k] ?? 1) * v : (mods[k] ?? 0) + v;
    });
  });
  return mods;
}

function computeEggsPerMin(mods) {
  const c = data.constants;

  const speed = c.baseSpeed * (mods.speedMult ?? 1);
  const size = c.baseDiameter * (mods.sizeMult ?? 1);
  const xpMult = mods.xpMult ?? 1;

  const encountersPerSec = speed * size * c.foodDensity;
  const xpPerMin = encountersPerSec * c.baseFoodXP * xpMult * 60;
  return xpPerMin / c.xpPerEgg;
}

/* ---------- Chart ---------- */

function initChart() {
  const ctx = document.getElementById("resultChart").getContext("2d");

  chart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Eggs / Min"],
      datasets: []
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: "Eggs per Minute" }
        }
      }
    }
  });
}

function updateChart() {
  if (!chart) return;

  chart.data.datasets = profiles.map((profile, idx) => {
    const items = getItemsForProfile(profile);
    const mods = combineMods(items);
    const eggs = computeEggsPerMin(mods);

    return {
      label: `Profile ${idx + 1}`,
      data: [eggs],
      backgroundColor: profile.color,
      borderColor: profile.color,
      borderWidth: 1,
      barThickness: 16
    };
  });

  chart.update();
}