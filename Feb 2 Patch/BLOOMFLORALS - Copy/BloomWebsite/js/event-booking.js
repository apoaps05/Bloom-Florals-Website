import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-firestore.js";
import {
  getAuth,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.11.1/firebase-auth.js";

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
const auth = getAuth(app);

let currentUser = null;
let currentUserProfile = null;
let selectedPackage = null;

const showForm = () => {
  const container = document.querySelector(".fade-up");
  if (container) container.classList.add("show");
};

onAuthStateChanged(auth, async (user) => {
  showForm();

  if (user) {
    currentUser = user;
    const nameSpan = document.getElementById("display-name");
    const emailSpan = document.getElementById("display-email");
    const uidSpan = document.getElementById("display-uid");

    if (emailSpan) emailSpan.textContent = user.email;
    if (uidSpan) uidSpan.textContent = `#${user.uid.substring(0, 6).toUpperCase()}`;

    try {
      const userDocRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userDocRef);

      if (userSnap.exists() && nameSpan) {
        const userData = userSnap.data();
        const firstName = (userData.firstName || "").trim();
        const lastName = (userData.lastName || "").trim();
        const fullName = `${firstName} ${lastName}`.trim();
        if (fullName) {
          nameSpan.textContent = fullName;
          currentUserProfile = { name: fullName };
        }
      }
    } catch (err) {
      console.error("Error fetching user profile:", err);
      if (nameSpan) nameSpan.textContent = "Error loading name";
    }
  } else {
    window.location.href = "Login_Register.html";
  }
});

const submitBtn = document.getElementById("submitBtn");
const dateInput = document.getElementById("bookingDate");
const houseProvinceSelect = document.getElementById("province");
const houseCitySelect = document.getElementById("city");
const houseBarangayInput = document.getElementById("houseBarangay");
const houseStreetInput = document.getElementById("houseStreet");
const houseUnitInput = document.getElementById("houseUnit");
const houseLandmarkInput = document.getElementById("houseLandmark");
const housePostalCodeInput = document.getElementById("housePostalCode");
const venueProvinceSelect = document.getElementById("venueProvince");
const venueCitySelect = document.getElementById("venueCity");
const venueNameInput = document.getElementById("venueName");
const venueBarangayInput = document.getElementById("venueBarangay");
const venueNotesInput = document.getElementById("venueNotes");
const bookingTypeDisplay = document.getElementById("display-booking-type");
const startTimeInput = document.getElementById("startTime");
const endTimeInput = document.getElementById("endTime");
const specialRequestsInput = document.getElementById("specialRequests");
const eventPackageCard = document.getElementById("eventPackageCard");
const packageNameDisplay = document.getElementById("display-package-name");
const packagePriceDisplay = document.getElementById("display-package-price");
const packagePaxDisplay = document.getElementById("display-package-pax");
const packageFlowersDisplay = document.getElementById("display-package-flowers");
const eventFlowersCard = document.getElementById("eventFlowersCard");
const eventMainFlowerOptions = document.getElementById("eventMainFlowerOptions");
const eventFillerFlowerOptions = document.getElementById("eventFillerFlowerOptions");
const eventMainFlowerEmpty = document.getElementById("eventMainFlowerEmpty");
const eventFillerFlowerEmpty = document.getElementById("eventFillerFlowerEmpty");
const flowerLimitText = document.getElementById("flowerLimitText");
const packageError = document.getElementById("packageError");

if (bookingTypeDisplay) bookingTypeDisplay.textContent = "Event Booking";

const formatCurrency = (value) => `PHP ${value.toLocaleString("en-US")}`;
const formatInclusions = (mainFlowers, fillers) => {
  const mainCount = Number(mainFlowers || 0);
  const fillersCount = Number(fillers || 0);
  if (!mainCount && !fillersCount) return "Inclusions available on request";
  return `${mainCount} main flowers + ${fillersCount} fillers`;
};

const renderFlowerOptions = (flowers, targetEl, emptyEl) => {
  if (!targetEl) return;
  targetEl.innerHTML = "";

  if (!flowers.length) {
    if (emptyEl) emptyEl.hidden = false;
    return;
  }

  if (emptyEl) emptyEl.hidden = true;

  flowers.forEach((flower) => {
    const label = document.createElement("label");
    label.className = "flower-option";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = flower.id;
    checkbox.dataset.name = flower.name || "";
    checkbox.dataset.type = flower.type || "main";

    const text = document.createElement("span");
    text.textContent = flower.name || "Unnamed flower";

    label.append(checkbox, text);
    targetEl.appendChild(label);
  });
};

const enforceExactSelection = (targetEl, maxAllowed) => {
  if (!targetEl) return;
  const boxes = Array.from(targetEl.querySelectorAll("input[type=\"checkbox\"]"));
  if (maxAllowed === 0) {
    boxes.forEach((box) => {
      box.checked = false;
      box.disabled = true;
    });
    return;
  }

  boxes.forEach((box) => {
    box.disabled = false;
  });

  boxes.forEach((box) => {
    box.addEventListener("change", () => {
      const checked = boxes.filter((item) => item.checked);
      if (checked.length > maxAllowed) {
        box.checked = false;
        alert(`Please select exactly ${maxAllowed} option(s).`);
      }
    });
  });
};

const setFlowerLimitText = (mainCount, fillerCount) => {
  if (!flowerLimitText) return;
  flowerLimitText.textContent = `Choose exactly ${mainCount} main flower(s) and ${fillerCount} filler(s).`;
};

const loadFlowersForPackage = async (allowedIds) => {
  if (!eventFlowersCard) return;
  eventFlowersCard.style.display = "block";

  try {
    const snapshot = await getDocs(collection(db, "flowers"));
    const flowers = snapshot.docs
      .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
      .filter((flower) => flower.active !== false);

    if (!allowedIds || !allowedIds.length) {
      renderFlowerOptions([], eventMainFlowerOptions, eventMainFlowerEmpty);
      renderFlowerOptions([], eventFillerFlowerOptions, eventFillerFlowerEmpty);
      return;
    }

    const allowedSet = new Set(allowedIds);
    const filtered = flowers.filter((flower) => allowedSet.has(flower.id));
    const mainFlowers = filtered.filter((flower) => (flower.type || "main") === "main");
    const fillerFlowers = filtered.filter((flower) => (flower.type || "main") === "filler");

    renderFlowerOptions(mainFlowers, eventMainFlowerOptions, eventMainFlowerEmpty);
    renderFlowerOptions(fillerFlowers, eventFillerFlowerOptions, eventFillerFlowerEmpty);

    if (selectedPackage) {
      const mainCount = Number(selectedPackage.mainFlowers || 0);
      const fillerCount = Number(selectedPackage.fillers || 0);
      setFlowerLimitText(mainCount, fillerCount);
      enforceExactSelection(eventMainFlowerOptions, mainCount);
      enforceExactSelection(eventFillerFlowerOptions, fillerCount);
    }
  } catch (error) {
    console.error("Failed to load flowers:", error);
    renderFlowerOptions([], eventMainFlowerOptions, eventMainFlowerEmpty);
    renderFlowerOptions([], eventFillerFlowerOptions, eventFillerFlowerEmpty);
  }
};

const queryParams = new URLSearchParams(window.location.search);
const packageId = queryParams.get("package") || "";

const showPackageError = (message) => {
  if (packageError) {
    packageError.textContent = message;
    packageError.hidden = false;
  }
  if (eventPackageCard) eventPackageCard.style.display = "none";
  if (eventFlowersCard) eventFlowersCard.style.display = "none";
  if (submitBtn) submitBtn.disabled = true;
};

const applyPackageSelection = (pkg) => {
  selectedPackage = pkg;

  if (!selectedPackage) {
    showPackageError("Package not found. Please return to the package list.");
    return;
  }

  if (packageError) packageError.hidden = true;
  if (submitBtn) submitBtn.disabled = false;

  if (eventPackageCard) eventPackageCard.style.display = "block";
  if (packageNameDisplay) packageNameDisplay.textContent = selectedPackage.name;
  if (packagePriceDisplay) packagePriceDisplay.textContent = formatCurrency(selectedPackage.price);
  if (packagePaxDisplay) packagePaxDisplay.textContent = `${selectedPackage.pax} pax`;
  if (packageFlowersDisplay) {
    packageFlowersDisplay.textContent = formatInclusions(
      selectedPackage.mainFlowers,
      selectedPackage.fillers
    );
  }
  loadFlowersForPackage(selectedPackage.allowedFlowerIds || []);
};

const loadSelectedPackage = async () => {
  if (!packageId) {
    showPackageError("No package selected. Please return to the package list.");
    return;
  }

  if (eventPackageCard) eventPackageCard.style.display = "block";
  if (packageNameDisplay) packageNameDisplay.textContent = "Loading...";
  if (packagePriceDisplay) packagePriceDisplay.textContent = "Loading...";
  if (packagePaxDisplay) packagePaxDisplay.textContent = "Loading...";
  if (packageFlowersDisplay) packageFlowersDisplay.textContent = "Loading...";

  try {
    const packageRef = doc(db, "packages", packageId);
    const packageSnap = await getDoc(packageRef);
    if (!packageSnap.exists()) {
      showPackageError("Package not found. Please return to the package list.");
      return;
    }

    const data = packageSnap.data();
    if (data.active === false) {
      showPackageError("This package is currently inactive.");
      return;
    }

    applyPackageSelection({
      id: packageSnap.id,
      name: data.name || "Event Package",
      price: Number(data.price || 0),
      pax: Number(data.pax || 0),
      mainFlowers: Number(data.mainFlowers || 0),
      fillers: Number(data.fillers || 0),
      allowedFlowerIds: Array.isArray(data.allowedFlowerIds) ? data.allowedFlowerIds : [],
    });
  } catch (error) {
    console.error("Failed to load package:", error);
    showPackageError("Unable to load package right now.");
  }
};

loadSelectedPackage();

// ==============================
// LOCATION LOGIC
// ==============================
const locationButtons = document.querySelectorAll("[data-location]");
const houseLocation = document.getElementById("houseLocation");
const venueLocation = document.getElementById("venueLocation");

let locationType = "house";

locationButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    locationButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    locationType = btn.dataset.location;

    if (locationType === "house") {
      houseLocation.style.display = "block";
      venueLocation.style.display = "none";
    } else {
      houseLocation.style.display = "none";
      venueLocation.style.display = "block";
    }
  });
});

const luzonData = {
  "Metro Manila": ["Quezon City", "Manila", "Makati", "Taguig", "Pasig"],
  "Cavite": ["Bacoor", "Imus", "Dasmariñas", "Tagaytay"],
  "Laguna": ["Calamba", "Biñan", "Santa Rosa", "Los Baños"],
  "Bulacan": ["Malolos", "Meycauayan", "San Jose del Monte"],
};

const populateProvinceSelect = (selectEl) => {
  if (!selectEl) return;
  Object.keys(luzonData).forEach((province) => {
    const option = document.createElement("option");
    option.value = province;
    option.textContent = province;
    selectEl.appendChild(option);
  });
};

const bindCitySelect = (provinceEl, cityEl) => {
  if (!provinceEl || !cityEl) return;
  provinceEl.addEventListener("change", () => {
    cityEl.innerHTML = "<option value=\"\">Select City</option>";
    const cities = luzonData[provinceEl.value];
    if (!cities) return;
    cities.forEach((city) => {
      const option = document.createElement("option");
      option.value = city;
      option.textContent = city;
      cityEl.appendChild(option);
    });
  });
};

populateProvinceSelect(houseProvinceSelect);
populateProvinceSelect(venueProvinceSelect);
bindCitySelect(houseProvinceSelect, houseCitySelect);
bindCitySelect(venueProvinceSelect, venueCitySelect);

// ==============================
// FIREBASE SUBMISSION
// ==============================
submitBtn.addEventListener("click", async (e) => {
  e.preventDefault();

  const user = currentUser || auth.currentUser;

  if (!user) {
    alert("Please log in again.");
    window.location.href = "Login_Register.html";
    return;
  }

  if (!selectedPackage) {
    alert("Please select a valid package.");
    return;
  }

  const houseLocationData = {
    locationType: "house",
    locationName: "Private Residence",
    locationProvince: houseProvinceSelect?.value || "",
    locationCity: houseCitySelect?.value || "",
    locationBarangay: houseBarangayInput?.value || "",
    locationStreet: houseStreetInput?.value || "",
    locationUnit: houseUnitInput?.value || "",
    locationLandmark: houseLandmarkInput?.value || "",
    locationPostalCode: housePostalCodeInput?.value || "",
    locationNotes: "",
  };

  const venueLocationData = {
    locationType: "venue",
    locationName: venueNameInput?.value || "Event Venue",
    locationProvince: venueProvinceSelect?.value || "",
    locationCity: venueCitySelect?.value || "",
    locationBarangay: venueBarangayInput?.value || "",
    locationStreet: "",
    locationUnit: "",
    locationLandmark: "",
    locationPostalCode: "",
    locationNotes: venueNotesInput?.value || "",
  };

  const activeLocation = locationType === "venue" ? venueLocationData : houseLocationData;

  const mainSelected = Array.from(
    eventMainFlowerOptions?.querySelectorAll("input[type=\"checkbox\"]:checked") || []
  ).length;
  const fillerSelected = Array.from(
    eventFillerFlowerOptions?.querySelectorAll("input[type=\"checkbox\"]:checked") || []
  ).length;
  const requiredMain = Number(selectedPackage.mainFlowers || 0);
  const requiredFillers = Number(selectedPackage.fillers || 0);

  if (mainSelected !== requiredMain || fillerSelected !== requiredFillers) {
    alert(`Please select exactly ${requiredMain} main flower(s) and ${requiredFillers} filler(s).`);
    return;
  }

  const bookingData = {
    userId: user.uid,
    userEmail: user.email,
    bookingType: "event",
    packageId: selectedPackage.id || "",
    packageName: selectedPackage.name || "",
    packagePrice: selectedPackage.price || 0,
    packagePax: selectedPackage.pax || 0,
    packageMainFlowers: selectedPackage.mainFlowers || 0,
    packageFillers: selectedPackage.fillers || 0,
    packageInclusions: formatInclusions(selectedPackage.mainFlowers, selectedPackage.fillers),
    selectedFlowerIds: [
      ...Array.from(eventMainFlowerOptions?.querySelectorAll("input[type=\"checkbox\"]:checked") || []),
      ...Array.from(eventFillerFlowerOptions?.querySelectorAll("input[type=\"checkbox\"]:checked") || []),
    ].map((input) => input.value),
    selectedFlowerNames: [
      ...Array.from(eventMainFlowerOptions?.querySelectorAll("input[type=\"checkbox\"]:checked") || []),
      ...Array.from(eventFillerFlowerOptions?.querySelectorAll("input[type=\"checkbox\"]:checked") || []),
    ]
      .map((input) => input.dataset.name || "")
      .filter(Boolean),
    userName: currentUserProfile?.name || "",
    locationType: activeLocation.locationType,
    locationName: activeLocation.locationName,
    locationProvince: activeLocation.locationProvince,
    locationCity: activeLocation.locationCity,
    locationBarangay: activeLocation.locationBarangay,
    locationStreet: activeLocation.locationStreet,
    locationUnit: activeLocation.locationUnit,
    locationLandmark: activeLocation.locationLandmark,
    locationPostalCode: activeLocation.locationPostalCode,
    locationNotes: activeLocation.locationNotes,
    date: dateInput.value,
    timeRange:
      startTimeInput?.value && endTimeInput?.value
        ? `${startTimeInput.value} - ${endTimeInput.value}`
        : "",
    province: activeLocation.locationProvince,
    city: activeLocation.locationCity,
    notes: specialRequestsInput?.value || "",
    status: "pending",
    timestamp: serverTimestamp(),
  };

  try {
    await addDoc(collection(db, "bookings"), bookingData);
    alert("Success! Your booking request has been sent.");
    window.location.href = "homepage.html";
  } catch (error) {
    console.error("Error saving booking:", error);
    alert("Failed to save booking. Please try again.");
  }
});
