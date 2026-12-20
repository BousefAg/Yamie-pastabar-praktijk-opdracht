const menuStatus = document.getElementById("menu-status");
const menuManager = document.getElementById("menu-manager");
const itemForm = document.getElementById("menu-item-form");
const itemCategory = document.getElementById("item-category");
const itemName = document.getElementById("item-name");
const itemDescription = document.getElementById("item-description");
const itemPrice = document.getElementById("item-price");
const itemImage = document.getElementById("item-image");
const itemFormHeading = document.getElementById("item-form-heading");
const itemSubmit = document.getElementById("item-submit");
const itemCancel = document.getElementById("item-cancel");

let menuData;
let editingItem = null;
let saving = false;

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

async function requestJson(url, options) {
  const response = await fetch(url, {
    credentials: "include",
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Er is iets misgegaan");
  }
  return data;
}

function copyMenu() {
  return JSON.parse(JSON.stringify(menuData));
}

function formatPrice(price) {
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: menuData.currency || "EUR",
  }).format(price);
}

function categoryNameTaken(name, exceptIndex = -1) {
  const normalizedName = name.trim().toLocaleLowerCase("nl");
  return menuData.categories.some(
    (category, index) =>
      index !== exceptIndex &&
      category.name.trim().toLocaleLowerCase("nl") === normalizedName
  );
}

function updateCategoryOptions(selectedIndex = 0) {
  itemCategory.replaceChildren();
  menuData.categories.forEach((category, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = category.name;
    itemCategory.appendChild(option);
  });
  itemCategory.disabled = menuData.categories.length === 0;
  itemSubmit.disabled = menuData.categories.length === 0;
  if (menuData.categories.length > 0) {
    itemCategory.value = String(Math.min(selectedIndex, menuData.categories.length - 1));
  }
}

function resetItemForm() {
  editingItem = null;
  itemForm.reset();
  itemFormHeading.textContent = "Gerecht toevoegen";
  itemSubmit.textContent = "Gerecht toevoegen";
  itemCancel.hidden = true;
  updateCategoryOptions();
}

function startEditingItem(categoryIndex, itemIndex) {
  const item = menuData.categories[categoryIndex].items[itemIndex];
  editingItem = { categoryIndex, itemIndex };
  itemFormHeading.textContent = "Gerecht aanpassen";
  itemSubmit.textContent = "Wijzigingen opslaan";
  itemCancel.hidden = false;
  updateCategoryOptions(categoryIndex);
  itemName.value = item.name;
  itemDescription.value = item.description || "";
  itemPrice.value = String(item.price);
  itemImage.value = item.image_url || "";
  itemName.focus();
}

async function persistMenu(nextMenu, successMessage) {
  if (saving) return false;
  saving = true;
  setStatus(menuStatus, "Wijzigingen opslaan...");
  try {
    menuData = await requestJson("/api/menu", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nextMenu),
    });
    resetItemForm();
    renderMenu();
    setStatus(menuStatus, successMessage);
    return true;
  } catch (error) {
    setStatus(menuStatus, error.message, true);
    return false;
  } finally {
    saving = false;
  }
}

function renderMenu() {
  menuManager.replaceChildren();
  menuData.categories.forEach((category, categoryIndex) => {
    const section = document.createElement("section");
    section.className = "manager-category";

    const categoryForm = document.createElement("form");
    categoryForm.className = "manager-category-header";
    const categoryInput = document.createElement("input");
    categoryInput.type = "text";
    categoryInput.value = category.name;
    categoryInput.maxLength = 80;
    categoryInput.setAttribute("aria-label", `Naam van categorie ${category.name}`);
    categoryInput.required = true;

    const renameButton = document.createElement("button");
    renameButton.type = "submit";
    renameButton.textContent = "Naam opslaan";

    const deleteCategoryButton = document.createElement("button");
    deleteCategoryButton.type = "button";
    deleteCategoryButton.className = "secondary-button";
    deleteCategoryButton.textContent = "Categorie verwijderen";
    deleteCategoryButton.addEventListener("click", async () => {
      if (saving || !window.confirm(`Categorie '${category.name}' en alle gerechten verwijderen?`)) return;
      const nextMenu = copyMenu();
      nextMenu.categories.splice(categoryIndex, 1);
      await persistMenu(nextMenu, "Categorie verwijderd.");
    });

    categoryForm.append(categoryInput, renameButton, deleteCategoryButton);
    categoryForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (saving) return;
      const name = categoryInput.value.trim();
      if (categoryNameTaken(name, categoryIndex)) {
        setStatus(menuStatus, "Deze categorienaam bestaat al.", true);
        return;
      }
      const nextMenu = copyMenu();
      nextMenu.categories[categoryIndex].name = name;
      await persistMenu(nextMenu, "Categorienaam aangepast.");
    });
    section.appendChild(categoryForm);

    const addItemButton = document.createElement("button");
    addItemButton.type = "button";
    addItemButton.textContent = "Gerecht toevoegen";
    addItemButton.addEventListener("click", () => {
      if (saving) return;
      resetItemForm();
      itemCategory.value = String(categoryIndex);
      itemName.focus();
    });
    section.appendChild(addItemButton);

    if (category.items.length === 0) {
      const emptyMessage = document.createElement("p");
      emptyMessage.textContent = "Nog geen gerechten in deze categorie.";
      section.appendChild(emptyMessage);
    }

    category.items.forEach((item, itemIndex) => {
      const row = document.createElement("article");
      row.className = "manager-item";
      const details = document.createElement("div");
      details.className = "manager-item-details";
      const name = document.createElement("strong");
      name.textContent = item.name;
      const description = document.createElement("span");
      description.textContent = `${item.description || "Geen beschrijving"} · ${item.price_display || formatPrice(item.price)}`;
      details.append(name, description);

      const actions = document.createElement("div");
      actions.className = "manager-item-actions";
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Aanpassen";
      editButton.addEventListener("click", () => {
        if (!saving) startEditingItem(categoryIndex, itemIndex);
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "secondary-button";
      deleteButton.textContent = "Verwijderen";
      deleteButton.addEventListener("click", async () => {
        if (saving || !window.confirm(`Gerecht '${item.name}' verwijderen?`)) return;
        const nextMenu = copyMenu();
        nextMenu.categories[categoryIndex].items.splice(itemIndex, 1);
        await persistMenu(nextMenu, "Gerecht verwijderd.");
      });

      actions.append(editButton, deleteButton);
      row.append(details, actions);
      section.appendChild(row);
    });

    menuManager.appendChild(section);
  });
  updateCategoryOptions(editingItem?.categoryIndex || 0);
}

document.getElementById("category-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (saving) return;
  const input = document.getElementById("category-name");
  const name = input.value.trim();
  if (categoryNameTaken(name)) {
    setStatus(menuStatus, "Deze categorienaam bestaat al.", true);
    return;
  }

  const nextMenu = copyMenu();
  nextMenu.categories.push({ name, items: [] });
  if (await persistMenu(nextMenu, "Categorie toegevoegd.")) {
    input.value = "";
  }
});

itemForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (saving) return;

  const nextMenu = copyMenu();
  const targetCategoryIndex = Number(itemCategory.value);
  const item = {
    name: itemName.value.trim(),
    price: Number(itemPrice.value),
    price_display: formatPrice(Number(itemPrice.value)),
    description: itemDescription.value.trim(),
    image_url: itemImage.value.trim(),
  };
  if (!item.description) delete item.description;
  if (!item.image_url) delete item.image_url;

  if (editingItem) {
    const { categoryIndex, itemIndex } = editingItem;
    const existingItem = nextMenu.categories[categoryIndex].items[itemIndex];
    if (categoryIndex === targetCategoryIndex) {
      nextMenu.categories[categoryIndex].items[itemIndex] = { ...existingItem, ...item };
    } else {
      nextMenu.categories[categoryIndex].items.splice(itemIndex, 1);
      nextMenu.categories[targetCategoryIndex].items.push({ ...existingItem, ...item });
    }
  } else {
    nextMenu.categories[targetCategoryIndex].items.push(item);
  }

  await persistMenu(nextMenu, editingItem ? "Gerecht aangepast." : "Gerecht toegevoegd.");
});

itemCancel.addEventListener("click", resetItemForm);

document.getElementById("staff-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = document.getElementById("staff-status");
  setStatus(status, "Account aanmaken...");
  try {
    const data = await requestJson("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: document.getElementById("staff-email").value,
        password: document.getElementById("staff-password").value,
        role: document.getElementById("staff-role").value,
      }),
    });
    setStatus(status, `Aangemaakt: ${data.email} (${data.role})`);
    event.currentTarget.reset();
  } catch (error) {
    setStatus(status, error.message, true);
  }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  try {
    await requestJson("/api/auth/logout", { method: "POST" });
    window.location.href = "/index.html";
  } catch (error) {
    window.alert(`Uitloggen is niet gelukt: ${error.message}`);
  }
});

async function initializeOwnerPage() {
  try {
    const userResponse = await fetch("/api/auth/me", { credentials: "include" });
    if (!userResponse.ok) {
      window.location.href = "/login.html";
      return;
    }
    const user = await userResponse.json();
    if (user.role !== "owner") {
      window.location.href = "/login.html";
      return;
    }

    menuData = await requestJson("/api/menu", { cache: "no-store" });
    if (!Array.isArray(menuData.categories)) {
      throw new Error("De menudata heeft een ongeldig formaat");
    }
    renderMenu();
  } catch (error) {
    setStatus(menuStatus, error.message, true);
  }
}

initializeOwnerPage();
