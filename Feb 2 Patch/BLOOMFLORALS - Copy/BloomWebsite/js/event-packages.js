import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyChzNIbDfPcLfU6sAftpeGWQwIr1hgGsZ0",
  authDomain: "login-form-15572.firebaseapp.com",
  projectId: "login-form-15572",
  storageBucket: "login-form-15572.firebasestorage.app",
  messagingSenderId: "448567504514",
  appId: "1:448567504514:web:8d10554ea46aa091874e9b",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const packageGrid = document.getElementById("packageGrid");
const emptyState = document.getElementById("packageEmpty");

const formatCurrency = (value) => `PHP ${Number(value || 0).toLocaleString("en-US")}`;

const renderPackages = (packages) => {
  if (!packageGrid) return;
  packageGrid.innerHTML = "";

  if (!packages.length) {
    if (emptyState) emptyState.hidden = false;
    return;
  }

  if (emptyState) emptyState.hidden = true;

  packages.forEach((pkg) => {
    const card = document.createElement("article");
    card.className = "package-card";

    const header = document.createElement("div");
    header.className = "package-header";

    const title = document.createElement("h2");
    title.textContent = pkg.name || "Untitled Package";

    const tier = document.createElement("span");
    tier.className = "package-tier";
    tier.textContent = pkg.pax ? `${pkg.pax} pax` : "Custom";

    header.append(title, tier);

    const price = document.createElement("p");
    price.className = "package-price";
    price.textContent = formatCurrency(pkg.price);

    const detail = document.createElement("p");
    detail.className = "package-detail";
    const mainFlowers = Number(pkg.mainFlowers || 0);
    const fillers = Number(pkg.fillers || 0);
    detail.textContent =
      mainFlowers || fillers
        ? `${mainFlowers} main flowers + ${fillers} fillers`
        : "Inclusions available on request";

    const link = document.createElement("a");
    link.className = "package-btn";
    link.href = `event-booking.html?package=${pkg.id}`;
    link.textContent = "Select Package";

    card.append(header, price, detail, link);
    packageGrid.appendChild(card);
  });
};

const loadPackages = async () => {
  try {
    const snapshot = await getDocs(collection(db, "packages"));
    const packages = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));

    const activePackages = packages
      .filter((pkg) => pkg.active !== false)
      .sort((a, b) => {
        const priceA = Number(a.price ?? 0);
        const priceB = Number(b.price ?? 0);
        if (priceA !== priceB) return priceA - priceB;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });

    renderPackages(activePackages);
  } catch (error) {
    console.error("Failed to load packages:", error);
    if (emptyState) {
      emptyState.hidden = false;
      emptyState.textContent = "Unable to load packages right now.";
    }
  }
};

const container = document.querySelector(".fade-up");
if (container) container.classList.add("show");

loadPackages();
