    const formatPrice = (item) => {
      if (item.price_display) return item.price_display;
      if (typeof item.price === "number") {
        return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(item.price);
      }
      return "";
    };

    async function loadMenu() {
      const response = await fetch("/api/menu", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Kon JSON niet laden (HTTP ${response.status})`);
      }

      const data = await response.json();
      const { restaurant, categories = [] } = data;

      // Restaurantgegevens
      const header = document.getElementById("restaurant-header");
      const addr = restaurant?.adres;
      header.innerHTML = `
        <h1>${restaurant?.naam ?? "Menu"}</h1>
        ${addr ? `<p>${addr.straatnaam}, ${addr.post_code} ${addr.stad}</p>` : ""}
      `;

      // Categorieën en gerechten
      const menuEl = document.getElementById("menu");
      menuEl.innerHTML = "";

      for (const category of categories) {
        const section = document.createElement("section");
        section.className = "category";

        const heading = document.createElement("h2");
        heading.textContent = category.name;
        section.appendChild(heading);

        const items = category.items ?? [];
        if (items.length === 0) {
          const status = document.createElement("p");
          status.className = "status";
          status.textContent = category.status ?? "Geen items beschikbaar.";
          section.appendChild(status);
        } else {
          for (const item of items) {
            const row = document.createElement("article");
            row.className = "item";

            const left = document.createElement("div");
            const title = document.createElement("strong");
            title.textContent = item.name;
            left.appendChild(title);

            if (item.description) {
              const desc = document.createElement("div");
              desc.className = "desc";
              desc.textContent = item.description;
              left.appendChild(desc);
            }

            if (item.image_url) {
            const img = document.createElement("img");
            img.src = item.image_url;
            img.alt = item.name;
            row.prepend(img);
            }
            
            const price = document.createElement("div");
            price.className = "price";
            price.textContent = formatPrice(item);

            row.append(left, price);
            section.appendChild(row);
          }
        }

        menuEl.appendChild(section);
      }
    }

    loadMenu().catch((err) => {
      document.getElementById("menu").innerHTML = `<p>Fout: ${err.message}</p>`;
    });