let cards = [];
let darkMode = localStorage.getItem("darkMode") === "true";
const params = new URLSearchParams(location.search);
const shareCode = params.get("collection");

let sharedCards = null;
const readOnly = !!shareCode;
let displayGold = false;

let messageTimer;
function debug(value) {
    document.querySelectorAll(".message").forEach(el => el.textContent = value);
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => debug(""), 4000);
}

// Id utilisateur
let userId = localStorage.getItem("userId");

// Génération du code de partage
function generateCode(length = 6) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "";
    for (let i = 0; i < length; i++) {
        code += chars[crypto.getRandomValues(new Uint32Array(1))[0] % chars.length];
    }
    return code;
}

if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem("userId", userId);
}
localStorage.setItem("userId", userId);

// Appel à supabase
try {

    supabase = window.supabase.createClient(
        "https://qqxlonawpcahvztvsskd.supabase.co",
        "sb_publishable_ovMNqNx-sjcybaUKDCTdUg_HanedBW6"
    );
} catch (e) {
    debug("Erreur createClient");
    debug(e.message);
    debug(e.stack);
}

const extensionNames = {
    S1: "L'Aventure",
    S2: "Découvertes magiques",
    S3: "L'Éveil d'Emral",
    S4: "Déluge des marées",
    S5: "Terres brûlées",
    // S6: "???",
    // S7: "???",
    // MS1: "???",
}
const container = document.getElementById("cardsContainer");
const filter = document.getElementById("extensionFilter");
const statsContainer = document.getElementById("statsContainer");

async function loadSharedCollection(jsonCards) {
    if (!shareCode) return false;

    const { data, error } = await supabase.rpc("get_collection", {
        p_share_code: shareCode
    });

    if (error || !data || !data.length) {
        console.error("Collection introuvable");
        return false;
    }

    if (!confirm("Remplacer ta collection actuelle par celle de ce code ?")) return;

    const row = data[0];

    sharedCards = jsonCards.map(card => {
        const saved = row.cards.find(c =>
            c.extension === card.extension &&
            c.numero === card.numero
        );

        return {
            ...card,
            quantite: saved?.quantite ?? 0,
            gold: saved?.gold ?? 0,
            foil: saved?.foil ?? false
        };
    });

    loadExtensions();
    return true;
}

function loadExtensions() {

    filter.innerHTML = "";

    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = "Toutes les extensions";
    filter.appendChild(allOption);

    const source = getActiveCards();

    const extensions = [...new Set(source.map(c => c.extension))]
        .sort();

    extensions.forEach(extension => {

        const option = document.createElement("option");

        option.value = extension;

        option.textContent = extensionNames[extension]
            ? `${extension} - ${extensionNames[extension]}`
            : extension;

        filter.appendChild(option);
    });
}

function generateRecoveryCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";

    for (let i = 0; i < 12; i++) {

        if (i > 0 && i % 4 === 0)
            code += "-";

        code += chars[crypto.getRandomValues(new Uint32Array(1))[0] % chars.length];
    }

    return code;
}

function getQuantity(card) {
    return displayGold ? card.gold : card.quantite;
}

const normalize = s => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function matches(card) {
    const status = document.getElementById("statusFilter").value;
    const search = normalize(document.getElementById("search").value.trim());
    const n = getQuantity(card);
    if (status === "owned" && n === 0) return false;
    if (status === "missing" && n > 0) return false;
    if (status === "double" && n < 2) return false;
    return !search || normalize(card.nom).includes(search) || card.numero.includes(search);
}

async function copyList(doubles) {
    const source = getActiveCards();
    const lines = [...new Set(source.map(c => c.extension))].sort().map(ext => {
        const items = source
            .filter(c => c.extension === ext && (doubles ? getQuantity(c) > 1 : getQuantity(c) === 0))
            .map(c => doubles ? `${c.numero} (x${getQuantity(c) - 1})` : c.numero);
        return items.length ? `${ext} - ${extensionNames[ext] ?? ""} : ${items.join(", ")}` : "";
    }).filter(Boolean);
    if (!lines.length) return debug("Rien à copier.");
    if (displayGold) lines.unshift("Cartes dorées");
    try {
        await navigator.clipboard.writeText(lines.join("\n"));
        debug("Liste copiée !");
    } catch {
        debug("Copie impossible.");
    }
}

function renderCards() {
    const selectedExtension = filter.value;
    container.innerHTML = "";

    const source = getActiveCards();

    const extensions = [...new Set(source.map(c => c.extension))]
        .sort();

    extensions.forEach(extension => {

        if (
            selectedExtension !== "all" &&
            extension !== selectedExtension
        ) {
            return;
        }

        const extensionCards =
            source.filter(c => c.extension === extension);

        const obtained =
            extensionCards.filter(c => getQuantity(c) > 0).length;

        const total =
            extensionCards.length;

        const visibleCards = extensionCards.filter(matches);
        if (!visibleCards.length) return;

        const section = document.createElement("section");
        section.className = "extension-section";

        section.innerHTML = `
            <div class="extension-header">
                <h2>
                    ${extension}
                    ${extensionNames[extension]
                ? ` - ${extensionNames[extension]}`
                : ""
            }
                </h2>

                <div class="extension-progress">
                    ${obtained}/${total}
                    (${Math.round(obtained * 100 / total)}%)
                </div>
            </div>

            <div class="cards-grid"></div>
        `;

        const grid =
            section.querySelector(".cards-grid");

        visibleCards.forEach(card => {

            const cardElement =
                document.createElement("div");

            cardElement.className =
                getQuantity(card) === 0
                    ? "card grayscale " + card.extension
                    : "card " + card.extension;

            cardElement.innerHTML = `
                    ${displayGold ? `` : `<div class="foil-star ${card.gold > 0 ? 'active' : ''}"
                onclick="toggleFoil('${card.numero}','${card.extension}')">
                ★
            </div>`}

                <img src="${card.image}" alt="${card.nom}" title="${card.nom}" loading="lazy" width="600" height="960">

                <div class="card-info">

                    <div class="card-number">
                        N°${card.numero}
                    </div>

                    <div class="quantity-controls">
${readOnly
                    ? `<span class="quantity ${displayGold ? "gold" : ""}">Qté: ${displayGold ? card.gold : card.quantite}</span>`
                    : `<button class="minus-btn ${card.extension}button"
    ${getQuantity(card) === 0 ? "disabled" : ""}
    onclick="changeQuantity('${card.numero}','${card.extension}', -1)">
    -
</button>

                        <span class="quantity ${displayGold ? "gold" : ""}">
                            ${getQuantity(card)}
                        </span>

                        <button class="${card.extension}button" onclick="changeQuantity('${card.numero}','${card.extension}', 1)">
                        +
                    </button>`}
                        

                    </div>

                </div>
            `;

            grid.appendChild(cardElement);

        });

        container.appendChild(section);

    });
}

function renderStats() {

    const source = getActiveCards();

    const extensions = [...new Set(source.map(c => c.extension))]
        .sort();

    statsContainer.innerHTML = "";

    extensions.forEach(extension => {

        const extensionCards =
            source.filter(c => c.extension === extension);

        const total = extensionCards.length;

        const obtained =
            extensionCards.filter(c => getQuantity(c) > 0).length;

        const percent =
            Math.round((obtained / total) * 100);

        const stat = document.createElement("div");

        stat.className = "extension-stat";

        stat.textContent =
            `${extension} : ${obtained}/${total} (${percent}%)`;

        statsContainer.appendChild(stat);
    });
}

function toggleFoil(numero, extension) {
    if (readOnly) return;
    const card = cards.find(
        c => c.numero === numero && c.extension === extension
    );

    if (!card) return;

    card.foil = !card.foil;

    saveLocalData();
    renderCards();
}

function changeQuantity(numero, extension, delta) {
    if (readOnly) return;
    const card = cards.find(c => c.numero === numero && c.extension === extension);
    if (!card) return;

    displayGold ? card.gold += delta : card.quantite += delta;

    if (card.quantite < 0) {
        card.quantite = 0;
    }
    if (card.gold < 0) {
        card.gold = 0;
    }

    saveLocalData();
    renderStats();
    renderCards();
}

function saveLocalData() {
    localStorage.setItem(
        "collection",
        JSON.stringify(cards)
    );
}

function loadLocalData(jsonCards) {

    const saved = localStorage.getItem("collection");

    if (!saved) {
        cards = jsonCards.map(c => ({
            ...c,
            quantite: 0,
            gold: 0,
            foil: false
        }));

        saveLocalData();
        return false;
    }

    const savedCards = JSON.parse(saved);

    const map = Object.fromEntries(
        [...savedCards].reverse().map(c => [`${c.extension}-${c.numero}`, c])
    );

    let modified = false;

    cards = jsonCards.map(card => {

        const key = `${card.extension}-${card.numero}`;
        const saved = map[key];

        const merged = {
            ...card,
            quantite: saved?.quantite ?? 0,
            gold: saved?.gold ?? 0,
            foil: saved?.foil ?? false
        };

        // 🔥 migration automatique si champ manquant
        if (!saved) modified = true;
        if (saved && saved.gold === undefined) modified = true;

        return merged;
    });

    if (modified) {
        saveLocalData();
    }

    return true;
}

function getActiveCards() {
    if (readOnly && sharedCards) return sharedCards;
    return cards;
}

filter.addEventListener("change", renderCards);

// Publication de la collection
async function publishCollection() {
    if (readOnly)
        return;

    //console.log("Publication...");

    const owner_id = localStorage.getItem("userId");
    if (!owner_id) {
        debug("No owner_id");
        return;
    }

    const payload = Object.values(cards);
    //debug(payload);
    // 1. Vérifier si déjà existant
    const { data: existing, error: readError } = await supabase
        .from("collections")
        .select("*")
        .eq("owner_id", owner_id)
        .maybeSingle();

    if (readError) {
        debug(readError.message);
        return;
    }

    let share_code;
    let recovery_code;
    //console.log("owner_id = " + owner_id);
    //console.log("payload size = " + payload.length);
    if (existing) {
        share_code = existing.share_code;
        recovery_code = existing.recovery_code;

        const { error } = await supabase
            .from("collections")
            .update({
                cards: payload,
                updated_at: new Date()
            })
            .eq("owner_id", owner_id);

        if (error) {
            debug(error.message);
            return;
        }

    } else {

        share_code = generateCode();
        recovery_code = generateRecoveryCode();

        const { error } = await supabase
            .from("collections")
            .insert({
                owner_id,
                share_code,
                recovery_code,
                cards: payload
            });
        //console.log(JSON.stringify({ error }));
        if (error) {
            debug(error.message);
            return;
        }
    }

    const link = `${location.origin}${location.pathname}?collection=${share_code}`;

    const box = document.getElementById("shareBox");
    const input = document.getElementById("shareLink");
    const recovery = document.getElementById("recovery");
    recovery.textContent = recovery_code;

    input.value = link;
    box.style.display = "block";

    debug("Collection publiée");
}

// Récupération de la collection
async function restoreCollection() {
    if (readOnly) return;

    const recoveryCode = document
        .getElementById("recoveryCode")
        .value
        .trim()
        .toUpperCase();

    if (!recoveryCode) {
        debug("Saisis ton code de récupération.");
        return;
    }

    const { data, error } = await supabase.rpc("restore_collection", {
        p_recovery_code: recoveryCode
    });

    if (error || !data || !data.length) {
        debug("Code de récupération invalide.");
        return;
    }

    const row = data[0];

    localStorage.setItem("userId", row.owner_id);
    localStorage.setItem("collection", JSON.stringify(row.cards));

    debug("Collection restaurée, rechargement…");
    setTimeout(() => location.href = location.pathname, 800);
}

(async () => {

    const response = await fetch("cards.json");
    const jsonCards = await response.json();

    cards = jsonCards; // base toujours disponible

    if (readOnly) {
        // Ne jamais afficher sa propre collection à la place d'un lien invalide
        const found = await loadSharedCollection(jsonCards).catch(() => false);
        if (!found) {
            container.textContent = "Collection partagée introuvable ou inaccessible.";
            return;
        }
        renderStats();
        renderCards();
        return;
    }

    loadLocalData(jsonCards);
    loadExtensions();
    renderStats();
    renderCards();

})();

window.addEventListener("DOMContentLoaded", () => {

    const darkModeBtn = document.getElementById("darkModeBtn");

    if (darkMode) {
        document.body.classList.add("dark-mode");
        darkModeBtn.textContent = "☀️ Mode clair";
    }
    darkModeBtn.addEventListener("click", () => {

    darkMode = !darkMode;

    document.body.classList.toggle("dark-mode", darkMode);

    localStorage.setItem("darkMode", darkMode);

    darkModeBtn.textContent = darkMode
        ? "☀️ Mode clair"
        : "🌙 Mode sombre";
});
    // Options
    const dialog = document.getElementById("optionsDialog");

    document.getElementById("optionsBtn").addEventListener("click", () => {
        dialog.showModal();
    });

    // Un clic sur le fond ferme la fenêtre
    dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
    });
    document.body.classList.toggle("readonly", readOnly);

    document.getElementById("closeOptionsBtn").addEventListener("click", () => {
        dialog.close();
    });

    const restoreBtn = document.getElementById("restoreBtn");

    restoreBtn.addEventListener("click", restoreCollection);

    // const filter = document.getElementById("extensionFilter");
    const publishButton = document.getElementById("publishBtn");
    const copyBtn = document.getElementById("copyLinkBtn");
    const copyRecoveryBtn = document.getElementById("copyRecoveryCode");
    const backBtn = document.getElementById("backBtn");
    const toggleGoldBtn = document.getElementById("toggleGoldBtn");

    toggleGoldBtn.addEventListener("click", () => {

        displayGold = !displayGold;

        document.body.classList.toggle("gold-mode", displayGold);
        displayGold ? toggleGoldBtn.classList.add('active') : toggleGoldBtn.classList.remove('active');
        renderStats();
        renderCards();

    });

    backBtn.addEventListener("click", () => {
        // enlève le paramètre URL
        const url = new URL(window.location.href);
        url.searchParams.delete("collection");

        window.location.href = url.toString();
    });

    // filter.addEventListener("change", renderCards);
    if (readOnly) {
        backBtn.style.display = "block";
        publishButton.style.display = "none";
        document.getElementsByTagName("h1")[0].textContent = `Collection partagée`;
    } else {
        publishButton.addEventListener("click", async () => {
            publishButton.disabled = true;
            publishButton.textContent = "Publication…";
            try {
                await publishCollection();
            } catch (e) {
                debug("Erreur : " + e.message);
            } finally {
                publishButton.disabled = false;
                publishButton.textContent = "🔗 Publier ma collection";
            }
        });
    }

    copyBtn.addEventListener("click", async () => {
        const input = document.getElementById("shareLink");

        try {
            await navigator.clipboard.writeText(input.value);
            debug("Lien copié !");
        } catch (e) {
            debug("Erreur copie : " + e.message);
        }
    });
    copyRecoveryBtn.addEventListener("click", async () => {
        const input = document.getElementById("recovery");

        try {
            await navigator.clipboard.writeText(input.textContent);
            debug("Code copié !");
        } catch (e) {
            debug("Erreur copie : " + e.message);
        }
    });

});
document.getElementById("search").addEventListener("input", renderCards);
document.getElementById("statusFilter").addEventListener("change", renderCards);
document.getElementById("copyMissing").addEventListener("click", () => copyList(false));
document.getElementById("copyDoubles").addEventListener("click", () => copyList(true));
const zoom = document.getElementById("zoom");
zoom.addEventListener("click", () => zoom.close());
container.addEventListener("click", event => {
    if (!event.target.matches(".card img")) return;
    zoom.firstElementChild.src = event.target.src;
    zoom.firstElementChild.alt = event.target.alt;
    zoom.showModal();
});
