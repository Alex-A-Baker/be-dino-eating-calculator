let data;
let chart;
let activeSlot = null;

fetch("data.json")
    .then(r => r.json())
    .then(json => {
        data = json;
        initSlots();
        initChart();
        updateChart();
    });

function initSlots() {
    document.querySelectorAll(".slot").forEach(slot => {
        slot.onclick = () => openPicker(slot);
    });
}

function openPicker(slot) {
    activeSlot = slot;
    const type = slot.dataset.type;

    document.getElementById("pickerTitle").textContent =
        "Select " + type.charAt(0).toUpperCase() + type.slice(1);

    const list = document.getElementById("pickerList");
    list.innerHTML = "";

    data[type].forEach(item => {
        const div = document.createElement("div");
        div.className = "picker-item";
        div.textContent = item.name;

        div.onclick = () => {
            slot.textContent = item.name;
            slot.classList.add("filled");
            slot.dataset.item = item.name;
            closePicker();
            updateChart();
        };

        list.appendChild(div);
    });

    document.getElementById("pickerOverlay").classList.remove("hidden");
}

function closePicker() {
    document.getElementById("pickerOverlay").classList.add("hidden");
    activeSlot = null;
}

document.getElementById("pickerOverlay").onclick = e => {
    if (e.target.id === "pickerOverlay") closePicker();
};

function getSelectedItems() {
    const items = [];

    document.querySelectorAll(".slot.filled").forEach(slot => {
        const type = slot.dataset.type;
        const name = slot.dataset.item;
        const found = data[type].find(i => i.name === name);
        if (found) items.push(found);
    });

    return items;
}

function combineMods(items) {
    const mods = {};
    items.forEach(item => {
        Object.entries(item.mods || {}).forEach(([k, v]) => {
            mods[k] = k.endsWith("Mult")
                ? (mods[k] ?? 1) * v
                : (mods[k] ?? 0) + v;
        });
    });
    return mods;
}

function computeMetrics(mods) {
    const c = data.constants;

    const speed = c.baseSpeed * (mods.speedMult ?? 1);
    const size = c.baseDiameter * (mods.sizeMult ?? 1);
    const xpMult = mods.xpMult ?? 1;

    const encountersPerSec = speed * size * c.foodDensity;
    const xpPerMin = encountersPerSec * c.baseFoodXP * xpMult * 60;
    const eggsPerMin = xpPerMin / c.xpPerEgg;

    return eggsPerMin;
}

function initChart() {
    const ctx = document.getElementById("resultChart").getContext("2d");

    chart = new Chart(ctx, {
        type: "bar",
        data: {
            labels: ["Eggs / Min"],
            datasets: [{
                label: "Profile",
                data: [0]
            }]
        },
        options: {
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Eggs per Minute"
                    }
                }
            }
        }
    });
}

function updateChart() {
    const items = getSelectedItems();
    const mods = combineMods(items);
    const eggsPerMin = computeMetrics(mods);

    chart.data.datasets[0].data = [eggsPerMin];
    chart.update();
}