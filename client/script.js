const API = "http://localhost:3000";



// ================= USER / TOKEN =================

function getUser() {
  return JSON.parse(localStorage.getItem("user"));
}

function getToken() {
  return localStorage.getItem("token");
}

function getAuthHeaders() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`
  };
}

function logout() {
  localStorage.removeItem("user");
  localStorage.removeItem("token");
  localStorage.removeItem("cartOpen");

  window.location.href = "index.html";
}



// ================= SIMPLE UI MESSAGE =================

function showPageMessage(text, type = "success") {
  const messageBox = document.getElementById("page-message");

  if (!messageBox) {
    console.log(text);
    return;
  }

  messageBox.innerText = text;
  messageBox.className = `message ${type}`;
  messageBox.style.display = "block";

  setTimeout(() => {
    messageBox.style.display = "none";
  }, 3000);
}



// ================= ADMIN PANEL =================

function checkAdmin() {
  const user = getUser();

  const adminPanel =
    document.getElementById("admin-panel");

  if (!adminPanel) return;

  if (user && user.role === "admin") {
    adminPanel.style.display = "block";
  } else {
    adminPanel.style.display = "none";
  }
}

checkAdmin();



// ================= LOAD PRODUCTS =================

async function loadProducts() {
  const container =
    document.getElementById("product-list");

  if (!container) return;

  try {
    const res =
      await fetch(`${API}/products`);

    const products =
      await res.json();

    container.innerHTML = "";

    products.forEach((p) => {
      const div =
        document.createElement("div");

      div.classList.add("card");

      div.innerHTML = `
        <h3 class="title">${p.name}</h3>

        <div class="card-box">

          <div class="card-content">
            <p>${p.description}</p>
          </div>

          <div class="price">
            <h3 class="title">${Number(p.price).toFixed(2)}€</h3>
          </div>

          <div class="btn-box">
            <button
              type="button"
              class="btn add-to-cart"
              data-id="${p.id}"
            >
              Add to cart
            </button>
          </div>

        </div>
      `;

      container.appendChild(div);
    });

  } catch (err) {
    console.log("Load products error:", err);
  }
}

loadProducts();



// ================= ADD PRODUCT ADMIN =================

async function addProduct() {
  const user = getUser();

  if (!user || user.role !== "admin") {
    showPageMessage("Not authorized", "error");
    return;
  }

  const name =
    document.getElementById("name")?.value;

  const description =
    document.getElementById("desc")?.value;

  const price =
    document.getElementById("price")?.value;

  if (!name || !description || !price) {
    showPageMessage("Fill all product fields", "error");
    return;
  }

  try {
    const res = await fetch(`${API}/products`, {
      method: "POST",

      headers: getAuthHeaders(),

      body: JSON.stringify({
        name,
        description,
        price
      })
    });

    const data = await res.json();

    if (!res.ok) {
      showPageMessage(data.error || "Product add failed", "error");
      return;
    }

    showPageMessage("Product added", "success");

    document.getElementById("name").value = "";
    document.getElementById("desc").value = "";
    document.getElementById("price").value = "";

    loadProducts();

  } catch (err) {
    console.log("Add product error:", err);
    showPageMessage("Server error", "error");
  }
}



// ================= DELETE PRODUCT ADMIN =================

async function deleteProduct() {
  const user = getUser();

  if (!user || user.role !== "admin") {
    showPageMessage("Not authorized", "error");
    return;
  }

  const id =
    document.getElementById("deleteId")?.value;

  if (!id) {
    showPageMessage("Enter product ID", "error");
    return;
  }

  try {
    const res = await fetch(`${API}/products/${id}`, {
      method: "DELETE",

      headers: {
        Authorization: `Bearer ${getToken()}`
      }
    });

    const data = await res.json();

    if (!res.ok) {
      showPageMessage(data.error || "Delete failed", "error");
      return;
    }

    showPageMessage("Product deleted", "success");

    document.getElementById("deleteId").value = "";

    loadProducts();

  } catch (err) {
    console.log("Delete product error:", err);
    showPageMessage("Server error", "error");
  }
}



// ================= CART PANEL =================

function openCart() {
  const panel = document.getElementById("cart-panel");

  if (!panel) return;

  panel.classList.add("active");
}

function closeCart() {
  const panel = document.getElementById("cart-panel");

  if (!panel) return;

  panel.classList.remove("active");
}

function toggleCart() {
  const panel = document.getElementById("cart-panel");

  if (!panel) return;

  panel.classList.toggle("active");
}


// ================= CART TOGGLE BUTTON =================

document.addEventListener("click", (e) => {
  const cartToggle =
    e.target.closest("#cart-toggle");

  if (!cartToggle) return;

  e.preventDefault();
  e.stopPropagation();

  toggleCart();
});



// ================= PREVENT CLOSING WHEN CLICKING INSIDE CART =================

document.addEventListener("click", (e) => {
  const cartPanel =
    e.target.closest("#cart-panel");

  if (!cartPanel) return;

  e.stopPropagation();
});



// ================= LOAD CART =================

async function loadCart(keepOpen = false) {
  const container =
    document.getElementById("cart-items");

  const totalEl =
    document.getElementById("cart-total");

  if (!container || !totalEl) return;

  const user = getUser();

  if (!user) {
    container.innerHTML = "";
    totalEl.innerText = "Total: 0€";
    return;
  }

  try {
    const res =
      await fetch(`${API}/cart/${user.id}`);

    const items =
      await res.json();

    container.innerHTML = "";

    let total = 0;

    items.forEach((item) => {
      total += item.price * item.quantity;

      container.innerHTML += `
        <div class="cart-item">

          <p>
            <strong>${item.name}</strong>
          </p>

          <p>${Number(item.price).toFixed(2)}€</p>

          <div class="qty">

            <button
              type="button"
              class="cart-qty-btn minus"
              data-id="${item.product_id}"
            >
              -
            </button>

            <span>${item.quantity}</span>

            <button
              type="button"
              class="cart-qty-btn plus"
              data-id="${item.product_id}"
            >
              +
            </button>

          </div>

        </div>
      `;
    });

    totalEl.innerText =
      `Total: ${total.toFixed(2)}€`;

    

  } catch (err) {
    console.log("Load cart error:", err);
  }
}

loadCart();



// ================= CART ACTIONS =================

document.addEventListener("click", async (e) => {
  const addBtn = e.target.closest(".add-to-cart");
  const plusBtn = e.target.closest(".plus");
  const minusBtn = e.target.closest(".minus");

  if (!addBtn && !plusBtn && !minusBtn) {
    return;
  }

  e.preventDefault();
  e.stopPropagation();

  const user = getUser();

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  let productId = null;
  let url = null;

  if (addBtn) {
    productId = addBtn.dataset.id;
    url = `${API}/cart`;
    
  }

  if (plusBtn) {
    productId = plusBtn.dataset.id;
    url = `${API}/cart`;
    
  }

  if (minusBtn) {
    productId = minusBtn.dataset.id;
    url = `${API}/cart/remove`;
    
  }

try {
    await fetch(url, {
        method: "POST",

    headers: {
        "Content-Type": "application/json"
    },

    body: JSON.stringify({
        user_id: user.id,
        product_id: productId
    })

  });

    await loadCart();

    // Samo Add to cart smije otvoriti košaricu
    if (addBtn) {

        openCart();
    }

    // Plus i minus NE smiju otvarati/zatvarati košaricu
    // Oni samo ažuriraju sadržaj.

  } catch (err) {
    console.log("Cart action error:", err);
  }
});



// ================= CLOSE CART BUTTON =================

document.addEventListener("click", (e) => {
  const closeBtn =
    e.target.closest("#close-cart");

  if (!closeBtn) return;

  e.preventDefault();
  e.stopPropagation();

  closeCart();
});






// ================= CHECKOUT =================

async function loadCheckoutTotal() {
  const checkoutTotal =
    document.getElementById("checkout-total");

  if (!checkoutTotal) return;

  const user = getUser();

  if (!user) {
    checkoutTotal.innerText = "Total: 0€";
    return;
  }

  try {
    const res =
      await fetch(`${API}/cart/${user.id}`);

    const items =
      await res.json();

    let total = 0;

    items.forEach((item) => {
      total += item.price * item.quantity;
    });

    checkoutTotal.innerText =
      `Total: ${total.toFixed(2)}€`;

  } catch (err) {
    console.log("Checkout total error:", err);
  }
}

loadCheckoutTotal();



const placeOrderBtn =
  document.getElementById("place-order");

if (placeOrderBtn) {
  placeOrderBtn.addEventListener("click", async (e) => {
    e.preventDefault();

    const user = getUser();

    if (!user) {
      window.location.href = "login.html";
      return;
    }

    const paymentInput =
      document.querySelector('input[name="payment"]:checked');

    if (!paymentInput) {
      showPageMessage("Select payment method", "error");
      return;
    }

    const totalText =
      document.getElementById("checkout-total")?.innerText || "0";

    const total =
      parseFloat(totalText.replace(/[^\d.]/g, ""));

    try {
      const res = await fetch(`${API}/checkout`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          user_id: user.id,
          total,
          payment_method: paymentInput.value
        })
      });

      const data = await res.json();

      if (!res.ok) {
        showPageMessage(data.error || "Checkout failed", "error");
        return;
      }

      localStorage.setItem("cartOpen", "false");

      window.location.href = "orders.html";

    } catch (err) {
      console.log("Checkout error:", err);
      showPageMessage("Server error", "error");
    }
  });
}



// ================= ORDERS =================

async function loadOrders() {
  const container =
    document.getElementById("orders-container");

  if (!container) return;

  const user = getUser();

  if (!user) {
    container.innerHTML =
      "<p>Please login to view your orders.</p>";
    return;
  }

  try {
    const res =
      await fetch(`${API}/orders/${user.id}`);

    const orders =
      await res.json();

    container.innerHTML = "";

    if (!orders.length) {
      container.innerHTML =
        "<p>You have no orders yet.</p>";
      return;
    }

    orders.forEach((order) => {
      let itemsHTML = "";

      order.items.forEach((item) => {
        itemsHTML += `
          <div class="ordered-product">

            <p>${item.product_name}</p>

            <p>${item.quantity}x</p>

            <p>${Number(item.price).toFixed(2)}€</p>

          </div>
        `;
      });

      container.innerHTML += `
        <div class="order-card">

          <div class="order-header">

            <h3>Order #${order.id}</h3>

            <p>${order.created_at}</p>

          </div>

          <p>
            Payment:
            ${order.payment_method}
          </p>

          ${itemsHTML}

          <div class="order-total">
            Total: ${Number(order.total).toFixed(2)}€
          </div>

        </div>
      `;
    });

  } catch (err) {
    console.log("Load orders error:", err);
  }
}

loadOrders();



// ================= PROFILE =================

async function loadProfile() {
  const usernameInput =
    document.getElementById("profile-username");

  const emailInput =
    document.getElementById("profile-email");

  const avatarInput =
    document.getElementById("profile-avatar");

  const avatarPreview =
    document.getElementById("avatar-preview");

  if (!usernameInput || !emailInput || !avatarInput) return;

  const user = getUser();

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  try {
    const res =
      await fetch(`${API}/profile/${user.id}`, {
        headers: {
          Authorization: `Bearer ${getToken()}`
        }
      });

    const data =
      await res.json();

    usernameInput.value =
      data.username || "";

    emailInput.value =
      data.email || "";

    avatarInput.value =
      data.avatar || "";

    if (avatarPreview) {
      avatarPreview.src =
        data.avatar ||
        "https://i.imgur.com/HeIi0wU.png";
    }

  } catch (err) {
    console.log("Load profile error:", err);
  }
}

loadProfile();



async function saveProfile() {
  const user = getUser();

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  const username =
    document.getElementById("profile-username")?.value;

  const avatar =
    document.getElementById("profile-avatar")?.value;

  try {
    const res =
      await fetch(`${API}/profile/${user.id}`, {
        method: "PUT",

        headers: getAuthHeaders(),

        body: JSON.stringify({
          username,
          avatar
        })
      });

    const data =
      await res.json();

    if (!res.ok) {
      showPageMessage(data.error || "Profile update failed", "error");
      return;
    }

    const updatedUser = {
      ...user,
      username,
      avatar
    };

    localStorage.setItem(
      "user",
      JSON.stringify(updatedUser)
    );

    showPageMessage("Profile updated", "success");

    loadProfile();

  } catch (err) {
    console.log("Save profile error:", err);
    showPageMessage("Server error", "error");
  }
}



// ================= CHANGE PASSWORD =================

async function changePassword() {
  const user = getUser();

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  const oldPassword =
    document.getElementById("old-password")?.value;

  const newPassword =
    document.getElementById("new-password")?.value;

  if (!oldPassword || !newPassword) {
    showPageMessage("Fill both password fields", "error");
    return;
  }

  try {
    const res =
      await fetch(`${API}/change-password/${user.id}`, {
        method: "PUT",

        headers: getAuthHeaders(),

        body: JSON.stringify({
          oldPassword,
          newPassword
        })
      });

    const data =
      await res.json();

    if (!res.ok) {
      showPageMessage(data.error || "Password change failed", "error");
      return;
    }

    showPageMessage("Password updated", "success");

    document.getElementById("old-password").value = "";
    document.getElementById("new-password").value = "";

  } catch (err) {
    console.log("Change password error:", err);
    showPageMessage("Server error", "error");
  }
}