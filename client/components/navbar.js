async function loadNavbar() {
  const navbarPlaceholder =
    document.getElementById("navbar-placeholder");

  if (!navbarPlaceholder) return;

  const res =
    await fetch("components/navbar.html");

  const html =
    await res.text();

  navbarPlaceholder.innerHTML = html;

  updateNavbarState();
  setActiveNavLink();
}

function updateNavbarState() {
  const user =
    JSON.parse(localStorage.getItem("user"));

  const authLinks =
    document.getElementById("auth-links");

  const userPanel =
    document.getElementById("user-panel");

  const ordersLink =
    document.getElementById("orders-link");

  if (!authLinks || !userPanel) return;

  if (user) {
    authLinks.style.display = "none";
    userPanel.style.display = "flex";

    if (ordersLink) {
      ordersLink.style.display = "inline-block";
    }

  } else {
    authLinks.style.display = "flex";
    userPanel.style.display = "none";

    if (ordersLink) {
      ordersLink.style.display = "none";
    }
  }
}

function setActiveNavLink() {
  const currentPage =
    window.location.pathname.split("/").pop() || "index.html";

  const links =
    document.querySelectorAll(".navbar a[data-page]");

  links.forEach((link) => {
    if (link.dataset.page === currentPage) {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  });
}

loadNavbar();