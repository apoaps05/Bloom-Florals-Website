import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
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

if (bookingTypeDisplay) {
  bookingTypeDisplay.textContent = "Pop-up Booking";
}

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

  const bookingData = {
    userId: user.uid,
    userEmail: user.email,
    bookingType: "popup",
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
    alert("Success! Your popup request has been sent.");
    window.location.href = "homepage.html";
  } catch (error) {
    console.error("Error saving booking:", error);
    alert("Failed to save booking. Please try again.");
  }
});
